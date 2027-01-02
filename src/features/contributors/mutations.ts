/**
 * Ghi dữ liệu cho cổng cộng tác viên + Studio duyệt đơn / thành viên (P3-08, server-only).
 *
 * - Mọi thao tác kiểm tra lại quyền ở server bằng `can()`; không nhận role/status từ client.
 * - Gửi đơn: chỉ reader, chỉ khi `contributions.mode = apply`; DB có partial unique
 *   index chặn 2 đơn `pending` cùng lúc (`23505` → `already_pending`).
 * - Duyệt đơn: editor+; nâng `reader → contributor` đúng ma trận `role:change`;
 *   audit `application.approve`/`application.reject` (+ `member.role_change` khi đổi vai trò).
 * - Đổi vai trò thành viên: admin đổi mọi vai trò trừ chính mình; editor chỉ
 *   `reader → contributor`; chặn hạ quản trị viên cuối cùng; audit `member.role_change`.
 * - Đổi cờ `contributions.mode`: chỉ admin (`site:configure`), có hiệu lực ngay
 *   vì trang công khai đọc DB theo từng request; audit `site.contributions_mode`.
 * - Email thông báo (Resend) gửi sau khi đã ghi DB, lỗi gửi không phá kết quả.
 * - Lỗi DB chỉ log tên lỗi → trả mã thân thiện, không lộ DSN/stack.
 */
import { and, count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, contributorApplications, profiles, siteSettings } from "@/db/schema";
import { can, type AuthActor } from "@/features/auth/permissions";
import { ROLE_LABELS, isUserRole, type UserRole } from "@/features/auth/roles";
import { getCurrentDate } from "@/lib/date";
import {
  isContributorEmailConfigured,
  lookupAuthUserEmail,
  sendContributorApplicationDecisionEmail,
  sendContributorApplicationReceivedEmail,
} from "./email";
import {
  canApproveApplication,
  getApproveBlockedReason,
  isContributorApplicationStatus,
  type ApplicationPermissionTarget,
} from "./model";
import { loadContributionsMode } from "./queries";
import type {
  ContributorApplicationStatus,
  ContributorError,
  ContributionsMode,
  ContributionsModeUpdateResult,
  StudioApplicationReviewRequest,
  StudioApplicationReviewResult,
  StudioMemberRoleRequest,
  StudioMemberRoleResult,
  SubmitContributorApplicationResult,
  ContributorWithdrawResult,
} from "./types";
import { APPLICATION_REVIEW_NOTE_MAX } from "./types";

class ContributorStateConflictError extends Error {
  constructor() {
    super("contributor_state_changed");
    this.name = "ContributorStateConflictError";
  }
}

function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current && typeof current === "object"; depth += 1) {
    const record = current as { code?: unknown; cause?: unknown };
    if (record.code === "23505") return true;
    current = record.cause;
  }
  return false;
}

function logMutationError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[contributors] ${scope} failed (${name}); returning safe error.`);
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/* -------------------------------------------------------------------------- */
/* Gửi đơn công khai                                                          */
/* -------------------------------------------------------------------------- */

export interface SubmitContributorApplicationInput {
  message: string;
  sampleUrls: readonly string[];
  applicantName: string;
  applicantEmail: string | null;
}

export async function submitContributorApplication(
  actor: AuthActor,
  input: SubmitContributorApplicationInput,
): Promise<SubmitContributorApplicationResult> {
  if (!can(actor, "contributor:apply")) return { ok: false, error: "forbidden" };

  const message = text(input.message);
  if (!message) return { ok: false, error: "invalid_input" };

  try {
    const mode = await loadContributionsMode();
    if (!mode.ok) return { ok: false, error: "db_error" };
    if (mode.mode !== "apply") return { ok: false, error: "mode_closed" };

    const db = getDb();
    const existing = await db
      .select({ id: contributorApplications.id })
      .from(contributorApplications)
      .where(
        and(
          eq(contributorApplications.userId, actor.id),
          eq(contributorApplications.status, "pending"),
        ),
      )
      .limit(1);
    if (existing.length > 0) return { ok: false, error: "already_pending" };

    const now = getCurrentDate();
    const sampleUrls = [...input.sampleUrls];
    let applicationId = "";
    await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(contributorApplications)
        .values({
          userId: actor.id,
          message,
          sampleUrls,
          status: "pending",
          createdAt: now,
        })
        .returning({ id: contributorApplications.id });
      applicationId = inserted[0]?.id ?? "";
      if (!applicationId) throw new ContributorStateConflictError();
      await tx.insert(auditLogs).values({
        actorId: actor.id,
        action: "application.submit",
        entityType: "contributor_application",
        entityId: applicationId,
        meta: { mode: mode.mode, sampleCount: sampleUrls.length },
      });
    });

    await sendContributorApplicationReceivedEmail({
      applicantName: text(input.applicantName) || "Bạn đọc",
      applicantEmail: input.applicantEmail,
      message,
      sampleUrls,
    });

    return { ok: true, applicationId };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, error: "already_pending" };
    if (error instanceof ContributorStateConflictError) return { ok: false, error: "db_error" };
    logMutationError("application submit", error);
    return { ok: false, error: "db_error" };
  }
}

/* -------------------------------------------------------------------------- */
/* Rút đơn đang chờ                                                           */
/* -------------------------------------------------------------------------- */

export async function withdrawContributorApplication(
  actor: AuthActor,
): Promise<ContributorWithdrawResult> {
  try {
    const db = getDb();
    const now = getCurrentDate();
    const updated = await db
      .update(contributorApplications)
      .set({
        status: "withdrawn",
        reviewedBy: null,
        reviewNote: null,
        reviewedAt: now,
      })
      .where(
        and(
          eq(contributorApplications.userId, actor.id),
          eq(contributorApplications.status, "pending"),
        ),
      )
      .returning({ id: contributorApplications.id });
    const applicationId = updated[0]?.id;
    if (!applicationId) {
      return {
        ok: false,
        error: "not_found",
        message: "Bạn không còn đơn cộng tác nào đang chờ duyệt để rút.",
      };
    }
    await db.insert(auditLogs).values({
      actorId: actor.id,
      action: "application.withdraw",
      entityType: "contributor_application",
      entityId: applicationId,
      meta: {},
    });
    return { ok: true };
  } catch (error) {
    logMutationError("application withdraw", error);
    return {
      ok: false,
      error: "db_error",
      message: "Chưa rút được đơn lúc này. Bạn thử lại sau ít phút nhé.",
    };
  }
}

/* -------------------------------------------------------------------------- */
/* Duyệt / từ chối đơn                                                        */
/* -------------------------------------------------------------------------- */

function reviewFailure(
  error: ContributorError,
  extra: {
    message?: string;
    fieldErrors?: Partial<Record<"applicationId" | "action" | "note", string>>;
  } = {},
): StudioApplicationReviewResult {
  return {
    ok: false,
    error,
    ...(extra.message ? { message: extra.message } : {}),
    ...(extra.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}),
  };
}

export async function reviewContributorApplication(
  actor: AuthActor,
  input: StudioApplicationReviewRequest,
): Promise<StudioApplicationReviewResult> {
  if (!can(actor, "application:review")) return reviewFailure("forbidden");

  const note = text(input.note);
  if (note.length > APPLICATION_REVIEW_NOTE_MAX) {
    return reviewFailure("invalid_input", {
      message: `Ghi chú phản hồi tối đa ${APPLICATION_REVIEW_NOTE_MAX} ký tự.`,
      fieldErrors: { note: `Ghi chú phản hồi tối đa ${APPLICATION_REVIEW_NOTE_MAX} ký tự.` },
    });
  }
  if (input.action === "reject" && note.length < 3) {
    return reviewFailure("invalid_input", {
      message: "Vui lòng ghi rõ lý do từ chối để ứng viên biết cần cải thiện gì.",
      fieldErrors: { note: "Vui lòng ghi rõ lý do từ chối (ít nhất 3 ký tự)." },
    });
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: contributorApplications.id,
        userId: contributorApplications.userId,
        status: contributorApplications.status,
        applicantName: profiles.displayName,
        applicantRole: profiles.role,
      })
      .from(contributorApplications)
      .innerJoin(profiles, eq(contributorApplications.userId, profiles.id))
      .where(eq(contributorApplications.id, input.applicationId))
      .limit(1);
    const row = rows[0];
    if (!row || !isContributorApplicationStatus(row.status) || !isUserRole(row.applicantRole)) {
      return reviewFailure("not_found");
    }
    if (row.status !== "pending") {
      return reviewFailure("already_reviewed", {
        message: "Đơn cộng tác này đã được xử lý trước đó.",
      });
    }

    const applicantRole: UserRole = row.applicantRole;
    const target: ApplicationPermissionTarget = {
      applicantId: row.userId,
      applicantRole,
    };
    const now = getCurrentDate();
    const reviewNote = note ? note : null;
    const nextStatus: ContributorApplicationStatus =
      input.action === "approve" ? "approved" : "rejected";

    if (input.action === "approve" && !canApproveApplication(actor, target)) {
      return reviewFailure("forbidden", {
        message: getApproveBlockedReason(actor, target) ?? undefined,
      });
    }

    let newRole: UserRole | null = null;
    await db.transaction(async (tx) => {
      const updated = await tx
        .update(contributorApplications)
        .set({
          status: nextStatus,
          reviewedBy: actor.id,
          reviewedAt: now,
          reviewNote,
        })
        .where(
          and(
            eq(contributorApplications.id, row.id),
            eq(contributorApplications.status, "pending"),
          ),
        )
        .returning({ id: contributorApplications.id });
      if (updated.length === 0) throw new ContributorStateConflictError();

      if (input.action === "approve") {
        if (applicantRole === "reader") {
          const promoted = await tx
            .update(profiles)
            .set({ role: "contributor" })
            .where(and(eq(profiles.id, row.userId), eq(profiles.role, "reader")))
            .returning({ id: profiles.id });
          if (promoted.length > 0) newRole = "contributor";
        }
      }

      await tx.insert(auditLogs).values({
        actorId: actor.id,
        action: input.action === "approve" ? "application.approve" : "application.reject",
        entityType: "contributor_application",
        entityId: row.id,
        meta: {
          applicantId: row.userId,
          applicantRole,
          previousStatus: "pending",
          nextStatus,
          newRole,
          ...(reviewNote ? { reviewNote } : {}),
        },
      });

      if (newRole === "contributor") {
        await tx.insert(auditLogs).values({
          actorId: actor.id,
          action: "member.role_change",
          entityType: "profile",
          entityId: row.userId,
          meta: {
            targetUserId: row.userId,
            fromRole: "reader",
            toRole: "contributor",
            via: "contributor_application",
            applicationId: row.id,
          },
        });
      }
    });

    if (isContributorEmailConfigured()) {
      const applicantEmail = await lookupAuthUserEmail(row.userId);
      if (applicantEmail) {
        await sendContributorApplicationDecisionEmail({
          to: applicantEmail,
          applicantName: row.applicantName,
          status: input.action === "approve" ? "approved" : "rejected",
          reviewNote,
        });
      }
    }

    return {
      ok: true,
      applicationId: row.id,
      action: input.action,
      status: input.action === "approve" ? "approved" : "rejected",
      applicantId: row.userId,
      applicantName: row.applicantName,
      applicantRole,
      newRole,
    };
  } catch (error) {
    if (error instanceof ContributorStateConflictError) {
      return reviewFailure("already_reviewed", {
        message: "Đơn cộng tác này vừa được xử lý bởi người khác. Bạn tải lại trang nhé.",
      });
    }
    logMutationError("application review", error);
    return reviewFailure("db_error");
  }
}

/* -------------------------------------------------------------------------- */
/* Feature flag contributions.mode                                            */
/* -------------------------------------------------------------------------- */

export async function updateContributionsMode(
  actor: AuthActor,
  mode: ContributionsMode,
): Promise<ContributionsModeUpdateResult> {
  if (!can(actor, "site:configure")) {
    return { ok: false, error: "forbidden", message: "Chỉ quản trị viên mới đổi được chế độ nhận cộng tác." };
  }
  try {
    const db = getDb();
    const existing = await db
      .select({ contributionsMode: siteSettings.contributionsMode })
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .limit(1);
    const previousMode = existing[0]?.contributionsMode ?? null;

    await db
      .insert(siteSettings)
      .values({ id: 1, contributionsMode: mode })
      .onConflictDoUpdate({
        target: siteSettings.id,
        set: { contributionsMode: mode },
      });

    await db.insert(auditLogs).values({
      actorId: actor.id,
      action: "site.contributions_mode",
      entityType: "site_settings",
      entityId: "1",
      meta: { fromMode: previousMode, toMode: mode },
    });

    return { ok: true, mode };
  } catch (error) {
    logMutationError("contributions mode update", error);
    return { ok: false, error: "db_error" };
  }
}

/* -------------------------------------------------------------------------- */
/* Đổi vai trò thành viên                                                     */
/* -------------------------------------------------------------------------- */

function memberFailure(
  error: ContributorError,
  extra: {
    message?: string;
    fieldErrors?: Partial<Record<"userId" | "role", string>>;
  } = {},
): StudioMemberRoleResult {
  return {
    ok: false,
    error,
    ...(extra.message ? { message: extra.message } : {}),
    ...(extra.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}),
  };
}

export async function changeStudioMemberRole(
  actor: AuthActor,
  input: StudioMemberRoleRequest,
): Promise<StudioMemberRoleResult> {
  if (!isUserRole(input.role)) return memberFailure("invalid_input");

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: profiles.id,
        role: profiles.role,
        displayName: profiles.displayName,
        username: profiles.username,
      })
      .from(profiles)
      .where(eq(profiles.id, input.userId))
      .limit(1);
    const target = rows[0];
    if (!target || !isUserRole(target.role)) return memberFailure("not_found");

    if (target.id === actor.id) {
      return memberFailure("role_forbidden", {
        message: "Bạn không thể tự đổi vai trò của chính mình.",
      });
    }
    const currentRole: UserRole = target.role;
    if (currentRole === input.role) {
      return memberFailure("no_change", {
        message: `${target.displayName} đang có vai trò ${ROLE_LABELS[input.role]}.`,
      });
    }
    if (
      !can(actor, "role:change", {
        targetUserId: target.id,
        targetRole: input.role,
        targetCurrentRole: currentRole,
      })
    ) {
      const message =
        actor.role === "editor"
          ? "Biên tập viên chỉ được duyệt Độc giả thành Cộng tác viên."
          : "Bạn không có quyền đổi vai trò của thành viên này.";
      return memberFailure("forbidden", { message });
    }

    if (currentRole === "admin" && input.role !== "admin") {
      const adminRows = await db
        .select({ total: count() })
        .from(profiles)
        .where(eq(profiles.role, "admin"));
      const adminCount = Number(adminRows[0]?.total ?? 0);
      if (adminCount <= 1) {
        return memberFailure("last_admin", {
          message: "Không thể hạ quản trị viên cuối cùng của tòa soạn.",
        });
      }
    }

    await db.transaction(async (tx) => {
      const updated = await tx
        .update(profiles)
        .set({ role: input.role })
        .where(and(eq(profiles.id, target.id), eq(profiles.role, currentRole)))
        .returning({ id: profiles.id });
      if (updated.length === 0) throw new ContributorStateConflictError();

      await tx.insert(auditLogs).values({
        actorId: actor.id,
        action: "member.role_change",
        entityType: "profile",
        entityId: target.id,
        meta: {
          targetUserId: target.id,
          targetName: target.displayName,
          fromRole: currentRole,
          toRole: input.role,
        },
      });
    });

    return {
      ok: true,
      userId: target.id,
      role: input.role,
      previousRole: currentRole,
    };
  } catch (error) {
    if (error instanceof ContributorStateConflictError) {
      return memberFailure("no_change", {
        message: "Vai trò của thành viên vừa thay đổi bởi người khác. Bạn tải lại trang nhé.",
      });
    }
    logMutationError("member role change", error);
    return memberFailure("db_error");
  }
}
