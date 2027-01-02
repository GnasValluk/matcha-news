/**
 * Kiểu dữ liệu thuần cho Studio shell + dashboard (P3-02) và danh sách /
 * tạo bài viết (P3-03). Không import DB/Drizzle để dùng được ở cả server
 * component, client leaf và test.
 */
import type { ArticleType } from "@/features/article/types";
import type { AuthActor, PostStatus } from "@/features/auth/permissions";
import type { UserRole } from "@/features/auth/roles";
import type { TiptapDoc } from "@/lib/editor/types";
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
  /** Link vào trình soạn thảo Studio khi vai trò hiện tại được sửa bài (P3-04). */
  editHref?: string | null;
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

/* -------------------------------------------------------------------------- */
/* P3-04 — Trình soạn thảo Tiptap: autosave, media chọn, preview              */
/* -------------------------------------------------------------------------- */

export const STUDIO_EDITOR_AUTOSAVE_DELAY_MS = 2500;
export const STUDIO_EDITOR_MEDIA_LIMIT = 60;
export const STUDIO_POST_EDIT_TITLE_MAX = STUDIO_NEW_POST_TITLE_MAX;
export const STUDIO_POST_EDIT_DEK_MAX = STUDIO_NEW_POST_DEK_MAX;
export const STUDIO_PREVIEW_PATH_SUFFIX = "/xem-truoc";

export interface StudioEditorMediaItem {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  altText: string;
  caption: string;
  credit: string;
  mimeType: string;
}

/** Danh sách media chọn chèn ảnh; `ok: false` khi DB lỗi (không bịa ảnh mẫu). */
export interface StudioEditorMediaList {
  ok: boolean;
  items: readonly StudioEditorMediaItem[];
}

/** Ảnh đang gắn với bài (bìa/OG) trong phạm vi media đang hoạt động. */
export interface StudioSeoMedia {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  altText: string;
  caption: string;
  credit: string;
}

/** Nguồn ngoài dạng phẳng để đưa vào form; `accessedAt` là `YYYY-MM-DD` hoặc rỗng. */
export interface StudioSeoSource {
  title: string;
  url: string;
  publisher: string;
  accessedAt: string;
}

export interface StudioSeoFaq {
  question: string;
  answer: string;
}

/** Bài viết ở dạng trình soạn thảo cần (chỉ trả khi người xem có quyền sửa). */
export interface StudioEditablePost {
  id: string;
  slug: string;
  title: string;
  dek: string;
  excerpt: string;
  status: PostStatus;
  visibility: StudioPostVisibility;
  articleType: ArticleType;
  contentJson: TiptapDoc;
  contentVersion: number;
  categoryId: string;
  categorySlug: string;
  categoryName: string | null;
  authorId: string;
  authorName: string | null;
  authorBio: string;
  updatedAtLabel: string;
  updatedAtIso: string;
  publishedAtIso: string;
  scheduledForIso: string;
  scheduledForLocal: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  secondaryKeywords: readonly string[];
  canonicalUrl: string;
  noindex: boolean;
  keyTakeaways: readonly string[];
  sources: readonly StudioSeoSource[];
  faq: readonly StudioSeoFaq[];
  coverMediaId: string;
  ogMediaId: string;
  cover: StudioSeoMedia | null;
  og: StudioSeoMedia | null;
  editHref: string;
  previewHref: string;
}

export interface StudioAutosaveRequest {
  postId: string;
  expectedVersion: number;
  title?: string;
  dek?: string;
  contentJson: unknown;
}

export type StudioAutosaveError =
  | "invalid_input"
  | "forbidden"
  | "not_found"
  | "invalid_content"
  | "conflict"
  | "db_error";

export type StudioAutosaveResult =
  | {
      ok: true;
      version: number;
      savedAt: string;
      readingMinutes: number;
      wordCount: number;
    }
  | {
      ok: false;
      error: StudioAutosaveError;
      message?: string;
      currentVersion?: number;
    };

/** Dữ liệu trang xem trước — HTML đã compile từ Tiptap JSON ở server. */
export interface StudioPreviewData {
  post: StudioEditablePost;
  html: string;
  toc: readonly { id: string; text: string; level: number }[];
  readingMinutes: number;
  wordCount: number;
}

/* -------------------------------------------------------------------------- */
/* P3-05 — Thư viện media: upload, tối ưu, metadata, lưu trữ (xoá mềm)        */
/* -------------------------------------------------------------------------- */

export const STUDIO_MEDIA_PATH = "/studio/media";
export const STUDIO_MEDIA_UPLOAD_PATH = "/api/studio/media/upload";
export const STUDIO_MEDIA_PAGE_SIZE = 12;
export const STUDIO_MEDIA_MAX_QUERY = 100;
export const STUDIO_MEDIA_MAX_BYTES = 8 * 1024 * 1024;
export const STUDIO_MEDIA_MAX_DIMENSION = 6000;
export const STUDIO_MEDIA_OUTPUT_MAX_DIMENSION = 2400;
export const STUDIO_MEDIA_WEBP_QUALITY = 82;
export const STUDIO_MEDIA_BLUR_WIDTH = 16;
export const STUDIO_MEDIA_ALT_MAX = 300;
export const STUDIO_MEDIA_CAPTION_MAX = 500;
export const STUDIO_MEDIA_CREDIT_MAX = 500;
export const STUDIO_MEDIA_BUCKET = "media";
export const STUDIO_MEDIA_ARCHIVE_GRACE_DAYS = 30;
/** Query param sau khi lưu trữ ảnh — mở tab Đã lưu trữ kèm thông báo tham chiếu. */
export const STUDIO_MEDIA_ARCHIVED_PARAM = "luu-tru";

/** Ảnh nguồn được chấp nhận (kiểm tra lại bằng magic bytes ở server; SVG bị chặn). */
export const STUDIO_MEDIA_ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/avif",
  "image/gif",
] as const;

export const STUDIO_MEDIA_ALLOWED_ACCEPT = "image/png,image/jpeg,image/webp,image/avif,image/gif";

export type StudioMediaStatus = "active" | "archived";

export interface StudioMediaItem {
  id: string;
  url: string;
  storagePath: string;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
  altText: string;
  caption: string;
  credit: string;
  blurDataUrl: string | null;
  status: StudioMediaStatus;
  createdAtLabel: string;
  createdAtIso: string;
  uploaderId: string;
  uploaderName: string | null;
  /** Người tải lên hoặc biên tập viên trở lên (`media:manage_any`). */
  canManage: boolean;
}

export interface StudioMediaListFilters {
  status: StudioMediaStatus;
  q: string;
}

export interface StudioMediaListParams extends StudioMediaListFilters {
  page: number;
}

export interface StudioMediaListData {
  /** `false` khi truy vấn lỗi: UI nói rõ chưa tải được thay vì thư viện rỗng giả. */
  ok: boolean;
  items: readonly StudioMediaItem[];
  meta: PaginationMeta;
  filters: StudioMediaListFilters;
  canViewAll: boolean;
  canUpload: boolean;
}

export type StudioMediaField = "altText" | "caption" | "credit";

export interface StudioMediaReference {
  kind: "post" | "revision" | "avatar" | "category";
  label: string;
}

/** Thông báo sau khi lưu trữ ảnh: ảnh còn được tham chiếu hay sẽ được dọn sau 30 ngày. */
export interface StudioMediaArchiveNotice {
  mediaId: string;
  inUse: boolean;
  references: readonly StudioMediaReference[];
}

/** Trạng thái trả về từ Server Action sửa metadata / lưu trữ media cho `useActionState`. */
export type StudioMediaActionState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors?: Partial<Record<StudioMediaField, string>> }
  | {
      status: "success";
      message: string;
      archived?: { inUse: boolean; references: readonly StudioMediaReference[] };
    };

export const STUDIO_MEDIA_ACTION_INITIAL_STATE: StudioMediaActionState = { status: "idle" };

/* -------------------------------------------------------------------------- */
/* P3-06 — SEO panel: metadata, checklist, slug/redirect, lịch xuất bản       */
/* -------------------------------------------------------------------------- */

export const STUDIO_SEO_TITLE_MAX = 120;
export const STUDIO_SEO_DESCRIPTION_MAX = 400;
export const STUDIO_SEO_KEYWORD_MAX = 120;
export const STUDIO_SEO_KEYWORDS_RAW_MAX = 1000;
export const STUDIO_SEO_TAKEAWAY_MAX = 300;
export const STUDIO_SEO_TAKEAWAYS_RAW_MAX = 2000;
export const STUDIO_SEO_SOURCE_TITLE_MAX = 300;
export const STUDIO_SEO_SOURCE_URL_MAX = 2048;
export const STUDIO_SEO_SOURCE_PUBLISHER_MAX = 200;
export const STUDIO_SEO_FAQ_QUESTION_MAX = 300;
export const STUDIO_SEO_FAQ_ANSWER_MAX = 2000;
export const STUDIO_SEO_CANONICAL_MAX = 500;
export const STUDIO_SEO_SCHEDULE_MAX_DAYS = 730;

export type StudioSeoField =
  | "slug"
  | "seoTitle"
  | "seoDescription"
  | "focusKeyword"
  | "secondaryKeywords"
  | "articleType"
  | "keyTakeaways"
  | "sources"
  | "faq"
  | "canonicalUrl"
  | "noindex"
  | "coverMediaId"
  | "ogMediaId"
  | "scheduledFor";

export type StudioSeoError =
  | "invalid_input"
  | "forbidden"
  | "not_found"
  | "slug_taken"
  | "invalid_media"
  | "invalid_schedule"
  | "schedule_forbidden"
  | "not_ready"
  | "db_error";

/** Payload đã validate gửi từ panel SEO tới Server Action. */
export interface StudioSeoSaveRequest {
  postId: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  secondaryKeywords: string[];
  articleType: ArticleType;
  keyTakeaways: string[];
  sources: StudioSeoSource[];
  faq: StudioSeoFaq[];
  canonicalUrl: string;
  noindex: boolean;
  coverMediaId: string;
  ogMediaId: string;
  /** `YYYY-MM-DDTHH:mm` theo giờ Việt Nam hoặc rỗng (không lên lịch). */
  scheduledForLocal: string;
}

/** Giá trị đã chuẩn hoá server trả lại để form/preview khớp dữ liệu thật đã lưu. */
export interface StudioSeoNormalizedValues {
  slug: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  secondaryKeywords: string[];
  articleType: ArticleType;
  keyTakeaways: string[];
  sources: StudioSeoSource[];
  faq: StudioSeoFaq[];
  canonicalUrl: string;
  noindex: boolean;
  coverMediaId: string;
  ogMediaId: string;
  scheduledForLocal: string;
}

export type StudioSeoSaveResult =
  | {
      ok: true;
      slug: string;
      previousSlug: string;
      slugChanged: boolean;
      redirectCreated: boolean;
      scheduledForLocal: string;
      canonicalUrl: string;
      normalized: StudioSeoNormalizedValues;
    }
  | {
      ok: false;
      error: StudioSeoError;
      message?: string;
      fieldErrors?: Partial<Record<StudioSeoField, string>>;
      blocking?: readonly string[];
    };

/* -------------------------------------------------------------------------- */
/* P3-07 — Workflow duyệt, revision, phản hồi biên tập, audit log            */
/* -------------------------------------------------------------------------- */

export const STUDIO_WORKFLOW_ACTIONS = [
  "submit_review",
  "schedule",
  "publish",
  "request_changes",
  "archive",
  "unpublish",
  "save_revision",
  "restore_revision",
] as const;

export type StudioWorkflowAction = (typeof STUDIO_WORKFLOW_ACTIONS)[number];

/** Thao tác chuyển trạng thái (không gồm lưu/khôi phục phiên bản). */
export type StudioWorkflowTransitionAction = Exclude<
  StudioWorkflowAction,
  "save_revision" | "restore_revision"
>;

export const STUDIO_WORKFLOW_NOTE_MAX = 2000;
export const STUDIO_WORKFLOW_REVISION_NOTE_MAX = 300;
export const STUDIO_WORKFLOW_REVISIONS_LIMIT = 30;
/** Query param của `/studio/bai-viet` báo thao tác workflow vừa thành công. */
export const STUDIO_POSTS_WORKFLOW_NOTICE_PARAM = "cap-nhat";
export const STUDIO_REVIEW_PATH = "/studio/duyet-bai";
/** Query param của hàng đợi duyệt báo thao tác vừa thành công (không phải bộ lọc). */
export const STUDIO_REVIEW_NOTICE_PARAM = "cap-nhat";
export const STUDIO_REVIEW_PAGE_SIZE = 10;
export const STUDIO_REVIEW_MAX_QUERY = 100;
export const STUDIO_REVIEW_QUEUE_STATUSES = [
  "in_review",
  "changes_requested",
  "scheduled",
  "draft",
] as const;

export type StudioReviewQueueStatus = (typeof STUDIO_REVIEW_QUEUE_STATUSES)[number];

export type StudioWorkflowField = "postId" | "action" | "note" | "scheduledForLocal" | "revisionId";

/** Payload đã validate gửi từ UI tới Server Action workflow. */
export interface StudioWorkflowRequest {
  postId: string;
  action: StudioWorkflowAction;
  note?: string;
  /** `YYYY-MM-DDTHH:mm` theo giờ Việt Nam (chỉ dùng cho `schedule`). */
  scheduledForLocal?: string;
  revisionId?: string;
}

export type StudioWorkflowError =
  | "invalid_input"
  | "forbidden"
  | "not_found"
  | "invalid_transition"
  | "not_ready"
  | "invalid_schedule"
  | "revision_not_found"
  | "invalid_content"
  | "db_error";

export type StudioWorkflowResult =
  | {
      ok: true;
      action: StudioWorkflowAction;
      status: PostStatus;
      statusLabel: string;
      scheduledForLocal?: string;
      publishedAtIso?: string;
      revisionId?: string;
      /** Đích chuyển trang khi người thao tác không còn quyền sửa bài sau bước này. */
      redirectTo?: string;
    }
  | {
      ok: false;
      error: StudioWorkflowError;
      message?: string;
      fieldErrors?: Partial<Record<StudioWorkflowField, string>>;
      blocking?: readonly string[];
    };

export type StudioWorkflowActionTone = "primary" | "secondary" | "danger";

/** Một thao tác chuyển trạng thái khả dụng (hoặc bị khoá kèm lý do) trên UI. */
export interface StudioWorkflowActionOption {
  action: StudioWorkflowTransitionAction;
  label: string;
  description: string;
  tone: StudioWorkflowActionTone;
  requiresNote: boolean;
  requiresSchedule: boolean;
  confirm: boolean;
  disabled: boolean;
  disabledReason: string;
}

export interface StudioPostRevisionItem {
  id: string;
  title: string;
  changeNote: string;
  editorName: string | null;
  createdAtLabel: string;
  createdAtIso: string;
  wordCount: number;
  isAuto?: boolean;
}

export interface StudioEditorialFeedback {
  note: string;
  actorName: string | null;
  createdAtLabel: string;
  createdAtIso: string;
}

export interface StudioPostWorkflowData {
  ok: boolean;
  actions: readonly StudioWorkflowActionOption[];
  revisions: readonly StudioPostRevisionItem[];
  revisionsOk: boolean;
  feedback: StudioEditorialFeedback | null;
  feedbackOk: boolean;
  publishReady: boolean;
  blockingLabels: readonly string[];
  canSaveRevision: boolean;
  canRestoreRevision: boolean;
  scheduledForLocal: string;
}

export interface StudioReviewQueueFilters {
  status: StudioReviewQueueStatus;
  q: string;
}

export interface StudioReviewQueueParams extends StudioReviewQueueFilters {
  page: number;
}

export interface StudioReviewQueueItem {
  id: string;
  slug: string;
  title: string;
  dek: string;
  status: PostStatus;
  authorName: string | null;
  categoryName: string | null;
  updatedAtLabel: string;
  updatedAtIso: string;
  scheduledForLabel: string;
  scheduledForIso: string;
  scheduledForLocal: string;
  editHref: string;
  publishReady: boolean;
  blockingCount: number;
  blockingLabels: readonly string[];
  actions: readonly StudioWorkflowActionOption[];
}

export interface StudioReviewQueueData {
  ok: boolean;
  forbidden: boolean;
  items: readonly StudioReviewQueueItem[];
  meta: PaginationMeta;
  filters: StudioReviewQueueFilters;
  counts: Partial<Record<StudioReviewQueueStatus, number>>;
}
