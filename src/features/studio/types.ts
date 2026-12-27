/**
 * Kiểu dữ liệu thuần cho Studio shell + dashboard (P3-02).
 * Không import DB/Drizzle để dùng được ở cả server component, client leaf và test.
 */
import type { AuthActor, PostStatus } from "@/features/auth/permissions";
import type { UserRole } from "@/features/auth/roles";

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
