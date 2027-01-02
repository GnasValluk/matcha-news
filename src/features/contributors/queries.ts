/**
 * Truy vấn cổng cộng tác viên + Studio duyệt đơn / thành viên (P3-08, server-only).
 *
 * - `loadContributionsMode`: đọc cờ `site_settings.contributions_mode` theo thời
 *   gian thực (đổi ở Studio có hiệu lực ngay, không cần deploy).
 * - `getPublicContributorPageData`: dữ liệu cho `/cong-tac` theo phiên hiện tại.
 * - `listStudioApplications`: chỉ editor+ (`application:review`); lọc trạng thái
 *   + tìm không dấu, phân trang 10, đếm theo tab; tối đa 4 truy vấn tuần tự.
 * - `listStudioMembers`: chỉ editor/admin (`role:change`); lọc vai trò + tìm
 *   không dấu, phân trang 10; quyền đổi vai trò từng dòng do `model` tính sẵn.
 * - Lỗi DB chỉ log tên lỗi → fallback an toàn `{ ok: false }`, không lộ chi tiết.
 */
import { and, asc, count, desc, eq, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { contributorApplications, profiles, siteSettings } from "@/db/schema";
import type { AuthenticatedUser } from "@/features/auth/session";
import { can, type AuthActor } from "@/features/auth/permissions";
import { ROLE_LABELS, isUserRole, type UserRole } from "@/features/auth/roles";
import { formatDateTime, parseDateOrNull, toSiteIsoString } from "@/lib/date";
import { buildPagination } from "@/lib/pagination";
import { normalizeSearchText } from "@/lib/search/normalize";
import {
  canApproveApplication,
  canManageMembers,
  canReaderReapply,
  canRejectApplication,
  getAllowedMemberRoleOptions,
  getApproveBlockedReason,
  isContributorApplicationStatus,
  normalizeContributionsMode,
  normalizeStoredSampleUrls,
  resolvePublicCanApply,
  type ApplicationPermissionTarget,
} from "./model";
import {
  STUDIO_APPLICATIONS_PAGE_SIZE,
  STUDIO_MEMBERS_PAGE_SIZE,
  type ContributorApplicationFilterStatus,
  type ContributionsMode,
  type PublicContributorApplicationSummary,
  type PublicContributorPageData,
  type StudioApplicationItem,
  type StudioApplicationsData,
  type StudioApplicationsParams,
  type StudioMemberItem,
  type StudioMembersData,
  type StudioMembersParams,
} from "./types";

const applicantProfile = alias(profiles, "application_applicant");
const reviewerProfile = alias(profiles, "application_reviewer");

function logContributorError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[contributors] ${scope} unavailable (${name}); using safe fallback.`);
}

function normalizedSql(column: SQLWrapper): SQL {
  return sql`btrim(regexp_replace(translate(regexp_replace(normalize(lower(coalesce(${column}, '')), NFD), '[\\u0300-\\u036f]', '', 'g'), 'đĐ', 'dd'), '[^a-z0-9]+', ' ', 'g'))`;
}

function searchTokens(q: string): string[] {
  return normalizeSearchText(q).split(/\s+/).filter(Boolean).slice(0, 5);
}

function formatDateParts(value: unknown): { label: string; iso: string } {
  const date = value instanceof Date ? value : typeof value === "string" ? parseDateOrNull(value) : null;
  if (!date) return { label: "—", iso: "" };
  return { label: formatDateTime(date), iso: toSiteIsoString(date) };
}

function toNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : 0;
}

/* -------------------------------------------------------------------------- */
/* Feature flag                                                               */
/* -------------------------------------------------------------------------- */

export interface ContributionsModeResult {
  ok: boolean;
  mode: ContributionsMode;
}

export async function loadContributionsMode(): Promise<ContributionsModeResult> {
  try {
    const rows = await getDb()
      .select({ contributionsMode: siteSettings.contributionsMode })
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .limit(1);
    const row = rows[0];
    if (!row) return { ok: true, mode: "apply" };
    return { ok: true, mode: normalizeContributionsMode(row.contributionsMode) };
  } catch (error) {
    logContributorError("contributions mode", error);
    return { ok: false, mode: "off" };
  }
}

/* -------------------------------------------------------------------------- */
/* Cổng công khai `/cong-tac`                                                 */
/* -------------------------------------------------------------------------- */

export async function getPublicContributorPageData(
  user: AuthenticatedUser | null,
): Promise<PublicContributorPageData> {
  const modeResult = await loadContributionsMode();
  if (!user) {
    return {
      mode: modeResult.mode,
      modeOk: modeResult.ok,
      isAuthenticated: false,
      viewerName: null,
      viewerRole: null,
      application: null,
      canApply: false,
    };
  }

  const role = user.profile.role;
  if (role !== "reader") {
    return {
      mode: modeResult.mode,
      modeOk: modeResult.ok,
      isAuthenticated: true,
      viewerName: user.profile.displayName,
      viewerRole: role,
      application: null,
      canApply: false,
    };
  }

  let application: PublicContributorApplicationSummary | null = null;
  try {
    const rows = await getDb()
      .select({
        id: contributorApplications.id,
        status: contributorApplications.status,
        createdAt: contributorApplications.createdAt,
        reviewedAt: contributorApplications.reviewedAt,
        reviewNote: contributorApplications.reviewNote,
      })
      .from(contributorApplications)
      .where(eq(contributorApplications.userId, user.id))
      .orderBy(desc(contributorApplications.createdAt), desc(contributorApplications.id))
      .limit(1);
    const row = rows[0];
    if (row && isContributorApplicationStatus(row.status)) {
      const created = formatDateParts(row.createdAt);
      const reviewed = row.reviewedAt ? formatDateParts(row.reviewedAt) : null;
      application = {
        id: row.id,
        status: row.status,
        createdAtLabel: created.label,
        createdAtIso: created.iso,
        reviewedAtLabel: reviewed?.label ?? null,
        reviewedAtIso: reviewed?.iso ?? null,
        reviewNote: typeof row.reviewNote === "string" && row.reviewNote.trim() ? row.reviewNote.trim() : null,
      };
    }
  } catch (error) {
    logContributorError("public application lookup", error);
    // Lỗi đọc đơn: vẫn để form hiển thị (DB có unique index chặn trùng pending),
    // nhưng không tự nói đã có đơn hay chưa.
  }

  const canApply =
    modeResult.ok &&
    canReaderReapply(application) &&
    resolvePublicCanApply({
      mode: modeResult.mode,
      modeOk: modeResult.ok,
      viewerRole: role,
      application,
    });

  return {
    mode: modeResult.mode,
    modeOk: modeResult.ok,
    isAuthenticated: true,
    viewerName: user.profile.displayName,
    viewerRole: role,
    application,
    canApply,
  };
}

/* -------------------------------------------------------------------------- */
/* Studio — hàng chờ đơn cộng tác                                             */
/* -------------------------------------------------------------------------- */

function emptyApplicationCounts(): Record<ContributorApplicationFilterStatus, number> {
  return { all: 0, pending: 0, approved: 0, rejected: 0, withdrawn: 0 };
}

function baseApplicationsData(
  actor: AuthActor,
  params: StudioApplicationsParams,
): StudioApplicationsData {
  const page = Number.isInteger(params.page) && params.page > 0 ? params.page : 1;
  return {
    ok: false,
    forbidden: false,
    items: [],
    meta: buildPagination(0, { page, pageSize: STUDIO_APPLICATIONS_PAGE_SIZE }),
    filters: { status: params.status, q: params.q },
    counts: emptyApplicationCounts(),
    contributionsMode: "apply",
    modeOk: false,
    canConfigureSite: can(actor, "site:configure"),
  };
}

export async function listStudioApplications(
  actor: AuthActor,
  params: StudioApplicationsParams,
): Promise<StudioApplicationsData> {
  if (!can(actor, "application:review")) {
    return { ...baseApplicationsData(actor, params), forbidden: true };
  }

  try {
    const db = getDb();
    const modeResult = await loadContributionsMode();

    const countRows = await db
      .select({ status: contributorApplications.status, total: count() })
      .from(contributorApplications)
      .groupBy(contributorApplications.status);
    const counts = emptyApplicationCounts();
    for (const row of countRows) {
      if (!isContributorApplicationStatus(row.status)) continue;
      const value = toNumber(row.total);
      counts[row.status] = value;
      counts.all += value;
    }

    const conditions: SQL[] = [];
    if (params.status !== "all") {
      conditions.push(eq(contributorApplications.status, params.status));
    }
    const tokens = searchTokens(params.q);
    if (tokens.length > 0) {
      const haystack = sql`concat_ws(' ', ${normalizedSql(applicantProfile.displayName)}, ${normalizedSql(applicantProfile.username)}, ${normalizedSql(contributorApplications.message)})`;
      for (const token of tokens) {
        conditions.push(sql`${haystack} LIKE ${`%${token}%`}`);
      }
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const countBase = db
      .select({ total: count() })
      .from(contributorApplications)
      .innerJoin(applicantProfile, eq(contributorApplications.userId, applicantProfile.id));
    const countRowsFiltered = where ? await countBase.where(where) : await countBase;
    const total = toNumber(countRowsFiltered[0]?.total);
    const meta = buildPagination(total, {
      page: params.page,
      pageSize: STUDIO_APPLICATIONS_PAGE_SIZE,
    });

    const items: StudioApplicationItem[] = [];
    if (total > 0) {
      const rowsBase = db
        .select({
          id: contributorApplications.id,
          userId: contributorApplications.userId,
          message: contributorApplications.message,
          sampleUrls: contributorApplications.sampleUrls,
          status: contributorApplications.status,
          createdAt: contributorApplications.createdAt,
          reviewedAt: contributorApplications.reviewedAt,
          reviewNote: contributorApplications.reviewNote,
          applicantName: applicantProfile.displayName,
          applicantUsername: applicantProfile.username,
          applicantRole: applicantProfile.role,
          reviewerName: reviewerProfile.displayName,
        })
        .from(contributorApplications)
        .innerJoin(applicantProfile, eq(contributorApplications.userId, applicantProfile.id))
        .leftJoin(reviewerProfile, eq(contributorApplications.reviewedBy, reviewerProfile.id));
      const filteredRows = where ? rowsBase.where(where) : rowsBase;
      const rawRows = await filteredRows
        .orderBy(desc(contributorApplications.createdAt), desc(contributorApplications.id))
        .limit(meta.limit)
        .offset(meta.offset);

      for (const row of rawRows) {
        if (!isContributorApplicationStatus(row.status)) continue;
        if (!isUserRole(row.applicantRole)) continue;
        const applicantRole: UserRole = row.applicantRole;
        const target: ApplicationPermissionTarget = {
          applicantId: row.userId,
          applicantRole,
        };
        const created = formatDateParts(row.createdAt);
        const reviewed = row.reviewedAt ? formatDateParts(row.reviewedAt) : null;
        const canApprove = canApproveApplication(actor, target);
        items.push({
          id: row.id,
          userId: row.userId,
          applicantName: row.applicantName,
          applicantUsername: row.applicantUsername,
          applicantRole,
          message: row.message,
          sampleUrls: normalizeStoredSampleUrls(row.sampleUrls),
          status: row.status,
          createdAtLabel: created.label,
          createdAtIso: created.iso,
          reviewedAtLabel: reviewed?.label ?? null,
          reviewedAtIso: reviewed?.iso ?? null,
          reviewerName: typeof row.reviewerName === "string" ? row.reviewerName : null,
          reviewNote:
            typeof row.reviewNote === "string" && row.reviewNote.trim()
              ? row.reviewNote.trim()
              : null,
          canApprove,
          canReject: canRejectApplication(actor),
          approveBlockedReason: getApproveBlockedReason(actor, target),
        });
      }
    }

    return {
      ok: true,
      forbidden: false,
      items,
      meta,
      filters: { status: params.status, q: params.q },
      counts,
      contributionsMode: modeResult.mode,
      modeOk: modeResult.ok,
      canConfigureSite: can(actor, "site:configure"),
    };
  } catch (error) {
    logContributorError("applications list", error);
    return baseApplicationsData(actor, params);
  }
}

/* -------------------------------------------------------------------------- */
/* Studio — thành viên                                                        */
/* -------------------------------------------------------------------------- */

function baseMembersData(actor: AuthActor, params: StudioMembersParams): StudioMembersData {
  const page = Number.isInteger(params.page) && params.page > 0 ? params.page : 1;
  const counts: Partial<Record<UserRole, number>> = {};
  for (const role of Object.keys(ROLE_LABELS) as UserRole[]) counts[role] = 0;
  return {
    ok: false,
    forbidden: false,
    items: [],
    meta: buildPagination(0, { page, pageSize: STUDIO_MEMBERS_PAGE_SIZE }),
    filters: { role: params.role, q: params.q },
    counts,
    totalMembers: 0,
  };
}

export async function listStudioMembers(
  actor: AuthActor,
  params: StudioMembersParams,
): Promise<StudioMembersData> {
  if (!canManageMembers(actor)) {
    return { ...baseMembersData(actor, params), forbidden: true };
  }

  try {
    const db = getDb();
    const countRows = await db
      .select({ role: profiles.role, total: count() })
      .from(profiles)
      .groupBy(profiles.role);
    const counts: Partial<Record<UserRole, number>> = {};
    for (const role of Object.keys(ROLE_LABELS) as UserRole[]) counts[role] = 0;
    let totalMembers = 0;
    for (const row of countRows) {
      if (!isUserRole(row.role)) continue;
      const value = toNumber(row.total);
      counts[row.role] = value;
      totalMembers += value;
    }

    const conditions: SQL[] = [];
    if (params.role) conditions.push(eq(profiles.role, params.role));
    const tokens = searchTokens(params.q);
    if (tokens.length > 0) {
      const haystack = sql`concat_ws(' ', ${normalizedSql(profiles.displayName)}, ${normalizedSql(profiles.username)}, ${normalizedSql(profiles.slug)})`;
      for (const token of tokens) conditions.push(sql`${haystack} LIKE ${`%${token}%`}`);
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const countBase = db.select({ total: count() }).from(profiles);
    const countRowsFiltered = where ? await countBase.where(where) : await countBase;
    const total = toNumber(countRowsFiltered[0]?.total);
    const meta = buildPagination(total, {
      page: params.page,
      pageSize: STUDIO_MEMBERS_PAGE_SIZE,
    });

    const items: StudioMemberItem[] = [];
    if (total > 0) {
      const rowsBase = db
        .select({
          id: profiles.id,
          username: profiles.username,
          displayName: profiles.displayName,
          slug: profiles.slug,
          role: profiles.role,
          createdAt: profiles.createdAt,
        })
        .from(profiles);
      const filteredRows = where ? rowsBase.where(where) : rowsBase;
      const rawRows = await filteredRows
        .orderBy(desc(profiles.createdAt), asc(profiles.id))
        .limit(meta.limit)
        .offset(meta.offset);
      for (const row of rawRows) {
        if (!isUserRole(row.role)) continue;
        const role: UserRole = row.role;
        const { options, blockedReason } = getAllowedMemberRoleOptions(actor, {
          id: row.id,
          role,
        });
        const created = formatDateParts(row.createdAt);
        items.push({
          id: row.id,
          username: row.username,
          displayName: row.displayName,
          slug: row.slug,
          role,
          roleLabel: ROLE_LABELS[role],
          createdAtLabel: created.label,
          createdAtIso: created.iso,
          isSelf: row.id === actor.id,
          canChangeRole: options.length > 0,
          roleOptions: options,
          blockedReason,
        });
      }
    }

    return {
      ok: true,
      forbidden: false,
      items,
      meta,
      filters: { role: params.role, q: params.q },
      counts,
      totalMembers,
    };
  } catch (error) {
    logContributorError("members list", error);
    return baseMembersData(actor, params);
  }
}
