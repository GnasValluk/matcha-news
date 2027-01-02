/**
 * Kiểu dữ liệu thuần cho cổng cộng tác viên + Studio duyệt đơn / thành viên (P3-08).
 *
 * Không import DB/Drizzle hay session để dùng được ở server component, client
 * leaf và unit test. Mọi nhãn tiếng Việt có dấu nằm ở đây hoặc `model.ts`.
 */
import type { UserRole } from "@/features/auth/roles";
import type { PaginationMeta } from "@/lib/pagination";

/* -------------------------------------------------------------------------- */
/* Feature flag & trạng thái đơn                                              */
/* -------------------------------------------------------------------------- */

/** Cùng thứ tự với enum `contributions_mode` trong `src/db/schema.ts`. */
export const CONTRIBUTIONS_MODE_VALUES = ["off", "invite_only", "apply"] as const;
export type ContributionsMode = (typeof CONTRIBUTIONS_MODE_VALUES)[number];

export const CONTRIBUTIONS_MODE_LABELS: Readonly<Record<ContributionsMode, string>> = {
  off: "Tạm đóng",
  invite_only: "Chỉ theo lời mời",
  apply: "Nhận đơn tự do",
};

export const CONTRIBUTIONS_MODE_DESCRIPTIONS: Readonly<Record<ContributionsMode, string>> = {
  off: "Tạm dừng nhận đơn cộng tác. Trang gửi bài chỉ hiển thị thông báo đóng.",
  invite_only: "Chỉ mời tài khoản do tòa soạn chủ động chọn; không nhận đơn công khai.",
  apply: "Độc giả đã đăng nhập có thể gửi đơn xin cộng tác để biên tập duyệt.",
};

/** Cùng thứ tự với enum `application_status` trong `src/db/schema.ts`. */
export const APPLICATION_STATUS_VALUES = [
  "pending",
  "approved",
  "rejected",
  "withdrawn",
] as const;
export type ContributorApplicationStatus = (typeof APPLICATION_STATUS_VALUES)[number];

export const APPLICATION_STATUS_LABELS: Readonly<Record<ContributorApplicationStatus, string>> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Từ chối",
  withdrawn: "Đã rút",
};

export const APPLICATION_FILTER_STATUSES = ["all", ...APPLICATION_STATUS_VALUES] as const;
export type ContributorApplicationFilterStatus = (typeof APPLICATION_FILTER_STATUSES)[number];

export const APPLICATION_FILTER_LABELS: Readonly<
  Record<ContributorApplicationFilterStatus, string>
> = {
  all: "Tất cả",
  ...APPLICATION_STATUS_LABELS,
};

export const APPLICATION_STATUS_TONES: Readonly<
  Record<ContributorApplicationStatus, "pending" | "positive" | "attention" | "muted">
> = {
  pending: "pending",
  approved: "positive",
  rejected: "attention",
  withdrawn: "muted",
};

/* -------------------------------------------------------------------------- */
/* Đường dẫn + giới hạn                                                       */
/* -------------------------------------------------------------------------- */

export const CONTRIBUTOR_PUBLIC_PATH = "/cong-tac";
export const STUDIO_APPLICATIONS_PATH = "/studio/don-cong-tac";
export const STUDIO_MEMBERS_PATH = "/studio/thanh-vien";

export const STUDIO_APPLICATIONS_PAGE_SIZE = 10;
export const STUDIO_MEMBERS_PAGE_SIZE = 10;
export const STUDIO_CONTRIBUTOR_MAX_QUERY = 100;

export const APPLICATION_MESSAGE_MIN = 30;
export const APPLICATION_MESSAGE_MAX = 2000;
export const APPLICATION_SAMPLE_URLS_MAX = 5;
export const APPLICATION_SAMPLE_URL_MAX = 500;
export const APPLICATION_SAMPLE_URLS_INPUT_MAX = 2500;
export const APPLICATION_REVIEW_NOTE_MAX = 500;

/* -------------------------------------------------------------------------- */
/* Cổng công khai `/cong-tac`                                                 */
/* -------------------------------------------------------------------------- */

export interface PublicContributorApplicationSummary {
  id: string;
  status: ContributorApplicationStatus;
  createdAtLabel: string;
  createdAtIso: string;
  reviewedAtLabel: string | null;
  reviewedAtIso: string | null;
  reviewNote: string | null;
}

export interface PublicContributorPageData {
  mode: ContributionsMode;
  /** `false` khi không đọc được `site_settings` — UI báo lỗi tạm thời, không cho gửi. */
  modeOk: boolean;
  isAuthenticated: boolean;
  viewerName: string | null;
  viewerRole: UserRole | null;
  application: PublicContributorApplicationSummary | null;
  /** Chỉ `true` khi mode = apply, role = reader và không còn đơn đang chờ. */
  canApply: boolean;
}

export type ContributorApplicationFormField = "message" | "sampleUrls";

export interface ContributorApplicationFormState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<ContributorApplicationFormField, string>>;
}

export const CONTRIBUTOR_APPLICATION_INITIAL_STATE: ContributorApplicationFormState = {
  status: "idle",
};

export type ContributorWithdrawResult =
  | { ok: true }
  | { ok: false; error: ContributorError; message: string };

export type SubmitContributorApplicationResult =
  | { ok: true; applicationId: string }
  | { ok: false; error: ContributorError; message?: string };

/* -------------------------------------------------------------------------- */
/* Studio — hàng chờ đơn cộng tác                                             */
/* -------------------------------------------------------------------------- */

export interface StudioApplicationsFilters {
  status: ContributorApplicationFilterStatus;
  q: string;
}

export interface StudioApplicationsParams extends StudioApplicationsFilters {
  page: number;
}

export interface StudioApplicationItem {
  id: string;
  userId: string;
  applicantName: string;
  applicantUsername: string;
  applicantRole: UserRole;
  message: string;
  sampleUrls: readonly string[];
  status: ContributorApplicationStatus;
  createdAtLabel: string;
  createdAtIso: string;
  reviewedAtLabel: string | null;
  reviewedAtIso: string | null;
  reviewerName: string | null;
  reviewNote: string | null;
  canApprove: boolean;
  canReject: boolean;
  /** Lý do khoá nút duyệt (tiếng Việt) khi `canApprove = false`. */
  approveBlockedReason: string | null;
}

export interface StudioApplicationsData {
  ok: boolean;
  forbidden: boolean;
  items: readonly StudioApplicationItem[];
  meta: PaginationMeta;
  filters: StudioApplicationsFilters;
  counts: Partial<Record<ContributorApplicationFilterStatus, number>>;
  contributionsMode: ContributionsMode;
  modeOk: boolean;
  canConfigureSite: boolean;
}

export type StudioApplicationReviewAction = "approve" | "reject";

export interface StudioApplicationReviewRequest {
  applicationId: string;
  action: StudioApplicationReviewAction;
  note?: string;
}

export type ContributorError =
  | "invalid_input"
  | "forbidden"
  | "not_found"
  | "already_pending"
  | "mode_closed"
  | "already_reviewed"
  | "role_forbidden"
  | "no_change"
  | "last_admin"
  | "db_error";

export type StudioApplicationReviewField = "applicationId" | "action" | "note";

export type StudioApplicationReviewResult =
  | {
      ok: true;
      applicationId: string;
      action: StudioApplicationReviewAction;
      status: "approved" | "rejected";
      applicantId: string;
      applicantName: string;
      applicantRole: UserRole;
      /** Vai trò mới sau khi duyệt (null nếu từ chối hoặc không đổi vai trò). */
      newRole: UserRole | null;
    }
  | {
      ok: false;
      error: ContributorError;
      message?: string;
      fieldErrors?: Partial<Record<StudioApplicationReviewField, string>>;
    };

export type ContributionsModeField = "mode";

export type ContributionsModeUpdateResult =
  | { ok: true; mode: ContributionsMode }
  | {
      ok: false;
      error: ContributorError;
      message?: string;
      fieldErrors?: Partial<Record<ContributionsModeField, string>>;
    };

/* -------------------------------------------------------------------------- */
/* Studio — thành viên & vai trò                                              */
/* -------------------------------------------------------------------------- */

export interface StudioMembersFilters {
  role: UserRole | null;
  q: string;
}

export interface StudioMembersParams extends StudioMembersFilters {
  page: number;
}

export interface StudioMemberRoleOption {
  value: UserRole;
  label: string;
}

export interface StudioMemberItem {
  id: string;
  username: string;
  displayName: string;
  slug: string;
  role: UserRole;
  roleLabel: string;
  createdAtLabel: string;
  createdAtIso: string;
  isSelf: boolean;
  canChangeRole: boolean;
  /** Chỉ gồm vai trò actor hiện tại được phép gán cho thành viên này. */
  roleOptions: readonly StudioMemberRoleOption[];
  /** Lý do không đổi được vai trò (tiếng Việt) — hiện cạnh dòng thành viên. */
  blockedReason: string | null;
}

export interface StudioMembersData {
  ok: boolean;
  forbidden: boolean;
  items: readonly StudioMemberItem[];
  meta: PaginationMeta;
  filters: StudioMembersFilters;
  counts: Partial<Record<UserRole, number>>;
  totalMembers: number;
}

export interface StudioMemberRoleRequest {
  userId: string;
  role: UserRole;
}

export type StudioMemberRoleField = "userId" | "role";

export type StudioMemberRoleResult =
  | { ok: true; userId: string; role: UserRole; previousRole: UserRole }
  | {
      ok: false;
      error: ContributorError;
      message?: string;
      fieldErrors?: Partial<Record<StudioMemberRoleField, string>>;
    };
