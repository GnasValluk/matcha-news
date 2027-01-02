/**
 * Mô hình thuần cho cổng cộng tác viên, duyệt đơn và đổi vai trò thành viên (P3-08).
 *
 * - Tập trung nhãn/kiểm tra mode + trạng thái đơn + parse URL state của Studio.
 * - Quyết định nút duyệt/đổi vai trò dùng chung `can()` với server action,
 *   để UI và mutation không bao giờ lệch ma trận phân quyền.
 * - Không import DB/Drizzle/session/DOM/next để dùng được ở server, client, test.
 */
import { can, type AuthActor } from "@/features/auth/permissions";
import { ROLE_LABELS, USER_ROLES, type UserRole, isUserRole } from "@/features/auth/roles";
import { parsePositiveInt } from "@/lib/pagination";
import {
  APPLICATION_FILTER_STATUSES,
  APPLICATION_FILTER_LABELS,
  APPLICATION_SAMPLE_URLS_MAX,
  APPLICATION_SAMPLE_URL_MAX,
  APPLICATION_STATUS_VALUES,
  CONTRIBUTIONS_MODE_VALUES,
  CONTRIBUTOR_PUBLIC_PATH,
  STUDIO_APPLICATIONS_PATH,
  STUDIO_CONTRIBUTOR_MAX_QUERY,
  STUDIO_MEMBERS_PATH,
  type ContributorApplicationFilterStatus,
  type ContributorApplicationStatus,
  type ContributionsMode,
  type PublicContributorPageData,
  type StudioApplicationsFilters,
  type StudioApplicationsParams,
  type StudioMemberRoleOption,
  type StudioMembersFilters,
  type StudioMembersParams,
} from "./types";

/* -------------------------------------------------------------------------- */
/* Kiểm tra dữ liệu mode / trạng thái                                         */
/* -------------------------------------------------------------------------- */

export function isContributionsMode(value: unknown): value is ContributionsMode {
  return (
    typeof value === "string" &&
    (CONTRIBUTIONS_MODE_VALUES as readonly string[]).includes(value)
  );
}

export function isContributorApplicationStatus(
  value: unknown,
): value is ContributorApplicationStatus {
  return (
    typeof value === "string" &&
    (APPLICATION_STATUS_VALUES as readonly string[]).includes(value)
  );
}

export function isApplicationFilterStatus(
  value: unknown,
): value is ContributorApplicationFilterStatus {
  return (
    typeof value === "string" &&
    (APPLICATION_FILTER_STATUSES as readonly string[]).includes(value)
  );
}

/** Mode an toàn khi dữ liệu thiếu/sai: mặc định `apply` như schema. */
export function normalizeContributionsMode(value: unknown): ContributionsMode {
  return isContributionsMode(value) ? value : "apply";
}

/* -------------------------------------------------------------------------- */
/* URL state của Studio                                                       */
/* -------------------------------------------------------------------------- */

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : "";
  return typeof value === "string" ? value : "";
}

function normalizeQueryText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, STUDIO_CONTRIBUTOR_MAX_QUERY);
}

function parseFilterStatus(value: unknown): ContributorApplicationFilterStatus {
  const raw = typeof value === "string" ? value.trim() : "";
  if (raw === "all") return "all";
  return isContributorApplicationStatus(raw) ? raw : "pending";
}

export function parseStudioApplicationsParams(
  raw: Record<string, string | string[] | undefined> | null | undefined,
): StudioApplicationsParams {
  const source = raw ?? {};
  return {
    status: parseFilterStatus(firstString(source.status)),
    q: normalizeQueryText(firstString(source.q)),
    page: parsePositiveInt(firstString(source.page)) ?? 1,
  };
}

function appendQuery(params: URLSearchParams, key: string, value: string): void {
  if (value !== "") params.set(key, value);
}

export function buildStudioApplicationsHref(
  filters: Pick<StudioApplicationsFilters, "status" | "q">,
  page = 1,
): string {
  const params = new URLSearchParams();
  if (filters.status !== "pending") params.set("status", filters.status);
  appendQuery(params, "q", normalizeQueryText(filters.q));
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${STUDIO_APPLICATIONS_PATH}?${query}` : STUDIO_APPLICATIONS_PATH;
}

export function hasActiveStudioApplicationFilters(
  filters: Pick<StudioApplicationsFilters, "status" | "q">,
): boolean {
  return filters.status !== "pending" || filters.q !== "";
}

export function parseStudioMembersParams(
  raw: Record<string, string | string[] | undefined> | null | undefined,
): StudioMembersParams {
  const source = raw ?? {};
  const rawRole = firstString(source.role).trim();
  return {
    role: isUserRole(rawRole) ? rawRole : null,
    q: normalizeQueryText(firstString(source.q)),
    page: parsePositiveInt(firstString(source.page)) ?? 1,
  };
}

export function buildStudioMembersHref(
  filters: Pick<StudioMembersFilters, "role" | "q">,
  page = 1,
): string {
  const params = new URLSearchParams();
  if (filters.role) params.set("role", filters.role);
  appendQuery(params, "q", normalizeQueryText(filters.q));
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${STUDIO_MEMBERS_PATH}?${query}` : STUDIO_MEMBERS_PATH;
}

export function hasActiveStudioMemberFilters(
  filters: Pick<StudioMembersFilters, "role" | "q">,
): boolean {
  return filters.role !== null || filters.q !== "";
}

/* -------------------------------------------------------------------------- */
/* Liên kết bài mẫu                                                           */
/* -------------------------------------------------------------------------- */

export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > APPLICATION_SAMPLE_URL_MAX) return null;
  if (/[\u0000-\u001f\u007f\s]/.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return trimmed;
  } catch {
    return null;
  }
}

export type ParseSampleUrlsResult =
  | { ok: true; urls: string[] }
  | { ok: false; message: string };

/** Đọc textarea mỗi dòng một URL thành danh sách http(s) hợp lệ, tối đa 5 liên kết. */
export function parseSampleUrlsInput(raw: string): ParseSampleUrlsResult {
  if (typeof raw !== "string") return { ok: true, urls: [] };
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length > APPLICATION_SAMPLE_URLS_MAX) {
    return {
      ok: false,
      message: `Chỉ nhập tối đa ${APPLICATION_SAMPLE_URLS_MAX} liên kết bài mẫu.`,
    };
  }
  const urls: string[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const safe = safeHttpUrl(line);
    if (!safe) {
      return {
        ok: false,
        message:
          "Mỗi dòng cần một liên kết http(s) hợp lệ (ví dụ https://vidu.vn/bai-viet), tối đa 500 ký tự.",
      };
    }
    if (seen.has(safe)) continue;
    seen.add(safe);
    urls.push(safe);
  }
  return { ok: true, urls };
}

/** Lọc lại URL an toàn khi đọc từ DB trước khi render link/đưa vào email. */
export function normalizeStoredSampleUrls(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const result: string[] = [];
  for (const item of raw) {
    const safe = safeHttpUrl(item);
    if (!safe || result.includes(safe)) continue;
    result.push(safe);
    if (result.length >= APPLICATION_SAMPLE_URLS_MAX) break;
  }
  return result;
}

/* -------------------------------------------------------------------------- */
/* Quyền trên đơn cộng tác                                                    */
/* -------------------------------------------------------------------------- */

export interface ApplicationPermissionTarget {
  applicantId: string;
  applicantRole: UserRole;
}

export function canApproveApplication(
  actor: AuthActor,
  target: ApplicationPermissionTarget,
): boolean {
  if (!can(actor, "application:review")) return false;
  if (target.applicantRole !== "reader") return true;
  return can(actor, "role:change", {
    targetUserId: target.applicantId,
    targetRole: "contributor",
    targetCurrentRole: "reader",
  });
}

export function getApproveBlockedReason(
  actor: AuthActor,
  target: ApplicationPermissionTarget,
): string | null {
  if (canApproveApplication(actor, target)) return null;
  if (!can(actor, "application:review")) {
    return "Chỉ biên tập viên trở lên mới được duyệt đơn cộng tác.";
  }
  return "Bạn không có quyền nâng tài khoản này lên Cộng tác viên.";
}

export function canRejectApplication(actor: AuthActor): boolean {
  return can(actor, "application:review");
}

/* -------------------------------------------------------------------------- */
/* Quyền trên thành viên                                                      */
/* -------------------------------------------------------------------------- */

export function canManageMembers(actor: AuthActor): boolean {
  for (const role of USER_ROLES) {
    if (
      can(actor, "role:change", {
        targetUserId: "__studio-members-probe__",
        targetRole: role,
        targetCurrentRole: "reader",
      })
    ) {
      return true;
    }
  }
  return false;
}

export interface MemberRoleTarget {
  id: string;
  role: UserRole;
}

export function getAllowedMemberRoleOptions(
  actor: AuthActor,
  target: MemberRoleTarget,
): { options: StudioMemberRoleOption[]; blockedReason: string | null } {
  if (target.id === actor.id) {
    return {
      options: [],
      blockedReason: "Bạn không thể tự đổi vai trò của chính mình.",
    };
  }
  const options: StudioMemberRoleOption[] = [];
  for (const role of USER_ROLES) {
    if (role === target.role) continue;
    if (
      can(actor, "role:change", {
        targetUserId: target.id,
        targetRole: role,
        targetCurrentRole: target.role,
      })
    ) {
      options.push({ value: role, label: ROLE_LABELS[role] });
    }
  }
  if (options.length > 0) return { options, blockedReason: null };
  if (actor.role === "editor") {
    return {
      options: [],
      blockedReason: "Biên tập viên chỉ được duyệt Độc giả thành Cộng tác viên.",
    };
  }
  return {
    options: [],
    blockedReason: "Bạn không có quyền đổi vai trò của thành viên này.",
  };
}

export function isMemberRoleChangeAllowed(
  actor: AuthActor,
  target: MemberRoleTarget,
  nextRole: UserRole,
): boolean {
  if (target.id === actor.id) return false;
  if (target.role === nextRole) return false;
  return can(actor, "role:change", {
    targetUserId: target.id,
    targetRole: nextRole,
    targetCurrentRole: target.role,
  });
}

/* -------------------------------------------------------------------------- */
/* Trạng thái cổng công khai                                                  */
/* -------------------------------------------------------------------------- */

export function canReaderReapply(application: { status: ContributorApplicationStatus } | null): boolean {
  if (!application) return true;
  return application.status === "rejected" || application.status === "withdrawn";
}

export function resolvePublicCanApply(data: {
  mode: ContributionsMode;
  modeOk: boolean;
  viewerRole: UserRole | null;
  application: { status: ContributorApplicationStatus } | null;
}): boolean {
  return (
    data.modeOk &&
    data.mode === "apply" &&
    data.viewerRole === "reader" &&
    canReaderReapply(data.application)
  );
}

export function shouldShowApplicationForm(
  data: Pick<
    PublicContributorPageData,
    "mode" | "modeOk" | "isAuthenticated" | "viewerRole" | "application" | "canApply"
  >,
): boolean {
  return (
    data.isAuthenticated &&
    data.viewerRole === "reader" &&
    data.modeOk &&
    data.mode === "apply" &&
    data.canApply
  );
}

export const PUBLIC_CONTRIBUTOR_COPY = {
  eyebrow: "Cộng tác với Matcha @ News",
  title: "Gửi bài cho Matcha @ News",
  intro:
    "Matcha @ News mở cửa cho những cây bút ngoài tòa soạn: bạn gửi đơn ngắn giới thiệu mình và vài bài mẫu, biên tập viên xem xét rồi phản hồi qua email. Mọi bài đăng đều qua biên tập, không có chuyện tự động xuất bản.",
  path: CONTRIBUTOR_PUBLIC_PATH,
} as const;

export { APPLICATION_FILTER_LABELS };
