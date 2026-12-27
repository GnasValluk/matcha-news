/**
 * Kiểu dữ liệu thuần cho Studio shell + dashboard (P3-02) và danh sách /
 * tạo bài viết (P3-03). Không import DB/Drizzle để dùng được ở cả server
 * component, client leaf và test.
 */
import type { AuthActor, PostStatus } from "@/features/auth/permissions";
import type { UserRole } from "@/features/auth/roles";
import type { PaginationMeta } from "@/lib/pagination";

export type StudioSectionKey =
  | "overview"
  | "posts"
  | "new-post"
  | "media"
  | "review"
  | "categories"
  | "applications"
  | "analytics"
  | "newsletter"
  | "members"
  | "settings";

export type StudioNavGroupId = "workspace" | "editorial" | "operations";

export type StudioIconKey =
  | "grid"
  | "file"
  | "plus"
  | "image"
  | "check"
  | "folder"
  | "users"
  | "chart"
  | "mail"
  | "user"
  | "settings"
  | "bell"
  | "alert"
  | "info"
  | "logout"
  | "arrow";

export interface StudioNavItem {
  key: StudioSectionKey;
  href: string;
  label: string;
  shortLabel: string;
  description: string;
  icon: StudioIconKey;
}

export interface StudioNavGroup {
  id: StudioNavGroupId;
  label: string;
  items: StudioNavItem[];
}

export interface StudioSectionDefinition extends StudioNavItem {
  group: StudioNavGroupId;
  groupLabel: string;
  plannedPhase: string;
  placeholderNote: string;
  canAccess: (actor: AuthActor) => boolean;
}

/** Thông tin hiển thị của phiên Studio (không chứa token hay secret). */
export interface StudioViewer {
  displayName: string;
  email: string | null;
  role: UserRole;
  roleLabel: string;
}

export type StudioNotificationTone = "announcement" | "action" | "info";

export interface StudioNotification {
  id: string;
  tone: StudioNotificationTone;
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
}

export type StudioStatTone = "neutral" | "attention" | "positive";

export interface StudioStat {
  id: string;
  label: string;
  /** `null` khi chưa tải được dữ liệu — UI hiển thị "—", không đoán số. */
  value: number | null;
  hint: string;
  icon: StudioIconKey;
  tone: StudioStatTone;
}

export interface StudioRecentPost {
  id: string;
  title: string;
  status: PostStatus;
  categoryName: string | null;
  authorName: string | null;
  updatedAtLabel: string;
  /** Chuỗi ISO cho thuộc tính `dateTime` của `<time>`; rỗng nếu ngày không hợp lệ. */
  updatedAtIso: string;
  href: string | null;
}

export type StudioPostVisibility = "public" | "unlisted" | "private";

export interface StudioRecentPostRow {
  id: string;
  slug: string;
  title: string;
  status: PostStatus;
  visibility: StudioPostVisibility;
  noindex: boolean;
  authorId: string;
  authorName: string | null;
  categoryName: string | null;
  updatedAt: Date;
}

export interface StudioPostSummary {
  ok: boolean;
  counts: Partial<Record<PostStatus, number>>;
  recent: StudioRecentPostRow[];
  totalPosts: number;
}

export interface StudioAnnouncement {
  text: string;
  href?: string;
}

export interface StudioDashboardData {
  /** `false` khi truy vấn bài viết lỗi: số liệu để trống thay vì bịa. */
  ok: boolean;
  role: UserRole;
  canCreatePost: boolean;
  showAuthor: boolean;
  totalPosts: number;
  stats: readonly StudioStat[];
  recentPosts: readonly StudioRecentPost[];
  notifications: readonly StudioNotification[];
  shortcuts: readonly StudioNavItem[];
}

/* -------------------------------------------------------------------------- */
/* P3-03 — Danh sách bài viết, bộ lọc URL & tạo bản nháp                     */
/* -------------------------------------------------------------------------- */

export const STUDIO_POSTS_PATH = "/studio/bai-viet";
export const STUDIO_NEW_POST_PATH = "/studio/bai-viet/moi";
export const STUDIO_POSTS_PAGE_SIZE = 10;
export const STUDIO_POSTS_MAX_QUERY = 100;
export const STUDIO_POSTS_CREATED_PARAM = "tao";
export const STUDIO_POSTS_CREATED_VALUE = "thanh-cong";

export const STUDIO_NEW_POST_TITLE_MIN = 3;
export const STUDIO_NEW_POST_TITLE_MAX = 180;
export const STUDIO_NEW_POST_DEK_MAX = 300;
export const STUDIO_NEW_POST_SLUG_MAX = 70;

export interface StudioPostFilterOption {
  value: string;
  label: string;
}

/** Bộ lọc hiển thị trên URL `/studio/bai-viet` (rỗng/null = không lọc). */
export interface StudioPostListFilters {
  status: PostStatus | null;
  category: string | null;
  author: string | null;
  q: string;
}

export interface StudioPostListParams extends StudioPostListFilters {
  /** Trang người dùng yêu cầu từ URL (≥ 1); được kẹp lại sau khi đếm tổng. */
  page: number;
}

export interface StudioPostListData {
  /** `false` khi truy vấn lỗi: UI nói rõ chưa tải được thay vì bảng rỗng giả. */
  ok: boolean;
  items: readonly StudioRecentPost[];
  meta: PaginationMeta;
  filters: StudioPostListFilters;
  categories: readonly StudioPostFilterOption[];
  authors: readonly StudioPostFilterOption[];
  showAuthor: boolean;
  canFilterAuthor: boolean;
  canCreatePost: boolean;
}

export interface StudioCategoryOption {
  id: string;
  name: string;
  slug: string;
}

export interface StudioNewPostOptions {
  ok: boolean;
  categories: readonly StudioCategoryOption[];
}

export type StudioNewPostField = "title" | "slug" | "categoryId" | "dek";

/** Trạng thái trả về từ Server Action tạo bản nháp cho `useActionState`. */
export interface StudioNewPostActionState {
  status: "idle" | "error";
  message?: string;
  field?: StudioNewPostField | "form";
  fieldErrors?: Partial<Record<StudioNewPostField, string>>;
}

export const STUDIO_NEW_POST_INITIAL_STATE: StudioNewPostActionState = { status: "idle" };
