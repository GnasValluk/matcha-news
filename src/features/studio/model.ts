/**
 * Mô hình thuần cho Studio dashboard + thông báo (P3-02).
 *
 * - Mọi số liệu/thông báo suy ra từ dữ liệu thật (`posts` trong phạm vi quyền +
 *   `site_settings.announcement`); khi nguồn lỗi (`summary.ok = false`) thẻ số
 *   hiển thị `null` ("—") thay vì đoán số, thông báo việc cần xử lý tạm ẩn.
 * - Không import DB/Drizzle hay session để dùng được ở server view + unit test.
 */
import { can, type AuthActor, type PostStatus } from "@/features/auth/permissions";
import { ROLE_LABELS, type UserRole } from "@/features/auth/roles";
import { formatDateTime, parseDateOrNull, toSiteIsoString } from "@/lib/date";
import { buildStudioPostEditHref } from "./editor-model";
import { canAccessStudioSection, getAllowedStudioSections } from "./sections";
import type {
  StudioAnnouncement,
  StudioDashboardData,
  StudioNavItem,
  StudioNotification,
  StudioPostSummary,
  StudioRecentPost,
  StudioRecentPostRow,
  StudioSectionKey,
  StudioStat,
  StudioStatTone,
  StudioViewer,
} from "./types";

export const ROLE_DASHBOARD_DESCRIPTIONS: Readonly<Record<UserRole, string>> = {
  reader: "Tài khoản độc giả chưa có quyền vào Studio.",
  contributor:
    "Bạn đang ở vai trò Cộng tác viên: viết bản nháp, gửi biên tập duyệt và theo dõi yêu cầu chỉnh sửa. Bạn chỉ thấy bài viết và media của chính mình.",
  author:
    "Bạn đang ở vai trò Tác giả: viết bản nháp, gửi biên tập duyệt hoặc tự xuất bản bài của mình, và xem phân tích trong phạm vi bài của bạn.",
  editor:
    "Bạn đang ở vai trò Biên tập viên: duyệt bài, quản lý chuyên mục, thẻ, đơn cộng tác và bản tin; xem toàn bộ bài viết trong tòa soạn.",
  admin:
    "Bạn đang ở vai trò Quản trị viên: toàn bộ công cụ biên tập của tòa soạn cùng cấu hình site.",
};

const INTERNAL_HREF_MAX_LENGTH = 512;
const POST_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SHORTCUT_ORDER: readonly StudioSectionKey[] = [
  "posts",
  "review",
  "media",
  "analytics",
  "categories",
  "applications",
  "newsletter",
  "members",
  "settings",
];
const SHORTCUT_LIMIT = 4;

export interface StudioViewerSource {
  email: string | null;
  profile: { displayName: string; role: UserRole };
}

/** Rút gọn phiên đã xác thực thành dữ liệu hiển thị (không mang token/secret). */
export function buildStudioViewer(user: StudioViewerSource): StudioViewer {
  return {
    displayName: user.profile.displayName,
    email: user.email,
    role: user.profile.role,
    roleLabel: ROLE_LABELS[user.profile.role],
  };
}

/** Chỉ nhận đường dẫn nội bộ an toàn; chặn `javascript:`, `//host`, backslash, control. */
export function sanitizeStudioHref(input: unknown): string | undefined {
  if (typeof input !== "string") return undefined;
  const value = input.trim();
  if (!value || value.length > INTERNAL_HREF_MAX_LENGTH) return undefined;
  if (!value.startsWith("/") || value.startsWith("//")) return undefined;
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return undefined;
  try {
    const base = "https://matchanews.invalid";
    const url = new URL(value, base);
    if (url.origin !== base) return undefined;
    if (!url.pathname.startsWith("/") || url.pathname.startsWith("//")) return undefined;
    if (/%2f|%5c/i.test(url.pathname)) return undefined;
    return `${url.pathname}${url.search}`;
  } catch {
    return undefined;
  }
}

/** Chuẩn hoá `site_settings.announcement`; tắt (`active: false`), rỗng hoặc sai kiểu → `null`. */
export function normalizeStudioAnnouncement(raw: unknown): StudioAnnouncement | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as { text?: unknown; href?: unknown; active?: unknown };
  if (record.active === false) return null;
  if (typeof record.text !== "string") return null;
  const text = record.text.trim();
  if (!text) return null;
  const href = sanitizeStudioHref(record.href);
  return href ? { text, href } : { text };
}

/** Chỉ bài đã xuất bản, công khai và slug hợp lệ mới có link xem trên site. */
export function buildRecentPostHref(
  row: Pick<StudioRecentPostRow, "slug" | "status" | "visibility">,
): string | null {
  if (row.status !== "published" || row.visibility !== "public") return null;
  if (!POST_SLUG_PATTERN.test(row.slug)) return null;
  return `/bai-viet/${row.slug}`;
}

export function buildStudioRecentPost(
  row: StudioRecentPostRow,
  actor?: AuthActor,
): StudioRecentPost {
  const date = parseDateOrNull(row.updatedAt);
  // Chỉ gắn link sửa khi biết người xem và người đó thực sự có quyền `post:edit`.
  const editHref = actor
    ? can(actor, "post:edit", { ownerId: row.authorId, status: row.status })
      ? buildStudioPostEditHref(row.id)
      : null
    : undefined;
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    categoryName: row.categoryName?.trim() || null,
    authorName: row.authorName?.trim() || null,
    updatedAtLabel: date ? formatDateTime(date) : "—",
    updatedAtIso: date ? toSiteIsoString(date) : "",
    href: buildRecentPostHref(row),
    ...(editHref !== undefined ? { editHref } : {}),
  };
}

export function createFailedStudioPostSummary(): StudioPostSummary {
  return { ok: false, counts: {}, recent: [], totalPosts: 0 };
}

function attentionTone(value: number | null): StudioStatTone {
  return value !== null && value > 0 ? "attention" : "neutral";
}

function positiveTone(value: number | null): StudioStatTone {
  return value !== null && value > 0 ? "positive" : "neutral";
}

/** Thẻ số liệu theo vai trò; `ok = false` → mọi giá trị `null` (UI hiện "—"). */
export function buildStudioStats(
  actor: AuthActor,
  summary: Pick<StudioPostSummary, "ok" | "counts">,
): StudioStat[] {
  const ok = summary.ok;
  const countOf = (status: PostStatus): number | null => (ok ? (summary.counts[status] ?? 0) : null);
  const hint = (text: string): string => (ok ? text : "Chưa tải được số liệu.");

  if (can(actor, "post:edit_any")) {
    const inReview = countOf("in_review");
    const changes = countOf("changes_requested");
    const draft = countOf("draft");
    const published = countOf("published");
    return [
      {
        id: "in_review",
        label: "Chờ duyệt",
        value: inReview,
        hint: hint("Bài đang chờ biên tập duyệt."),
        icon: "bell",
        tone: attentionTone(inReview),
      },
      {
        id: "changes_requested",
        label: "Cần chỉnh sửa",
        value: changes,
        hint: hint("Bài đã gửi trả tác giả, chờ chỉnh sửa."),
        icon: "alert",
        tone: attentionTone(changes),
      },
      {
        id: "draft",
        label: "Bản nháp",
        value: draft,
        hint: hint("Bản nháp đang được viết trong tòa soạn."),
        icon: "file",
        tone: "neutral",
      },
      {
        id: "published",
        label: "Đã xuất bản",
        value: published,
        hint: hint("Bài đã lên trang công khai."),
        icon: "check",
        tone: positiveTone(published),
      },
    ];
  }

  const canPublishOwn = can(actor, "post:publish", { ownerId: actor.id });
  const draft = countOf("draft");
  const inReview = countOf("in_review");
  const changes = countOf("changes_requested");
  const published = countOf("published");
  const lastStat: StudioStat = canPublishOwn
    ? {
        id: "published",
        label: "Đã xuất bản",
        value: published,
        hint: hint("Bài của bạn đã lên trang công khai."),
        icon: "check",
        tone: positiveTone(published),
      }
    : {
        id: "total",
        label: "Tổng bài viết",
        value: ok
          ? Object.keys(summary.counts).reduce((sum, key) => {
              const value = summary.counts[key as PostStatus];
              return sum + (typeof value === "number" ? value : 0);
            }, 0)
          : null,
        hint: hint("Mọi bài viết của bạn trong Studio."),
        icon: "grid",
        tone: "neutral",
      };

  return [
    {
      id: "draft",
      label: "Bản nháp",
      value: draft,
      hint: hint("Bản nháp của bạn, chưa gửi duyệt."),
      icon: "file",
      tone: "neutral",
    },
    {
      id: "in_review",
      label: "Chờ duyệt",
      value: inReview,
      hint: hint("Đã gửi biên tập và đang chờ phản hồi."),
      icon: "bell",
      tone: "neutral",
    },
    {
      id: "changes_requested",
      label: "Cần chỉnh sửa",
      value: changes,
      hint: hint("Biên tập viên đã yêu cầu chỉnh sửa."),
      icon: "alert",
      tone: attentionTone(changes),
    },
    lastStat,
  ];
}

/** Thông báo suy ra từ dữ liệu thật: announcement + việc cần xử lý theo quyền. */
export function buildStudioNotifications(
  actor: AuthActor,
  summary: Pick<StudioPostSummary, "ok" | "counts">,
  announcement: StudioAnnouncement | null,
): StudioNotification[] {
  const items: StudioNotification[] = [];
  if (announcement) {
    items.push({
      id: "announcement",
      tone: "announcement",
      title: "Thông báo từ tòa soạn",
      description: announcement.text,
      ...(announcement.href ? { href: announcement.href, linkLabel: "Xem chi tiết" } : {}),
    });
  }
  if (!summary.ok) return items;

  const countOf = (status: PostStatus): number => summary.counts[status] ?? 0;
  const postsHref = canAccessStudioSection(actor, "posts") ? "/studio/bai-viet" : undefined;

  if (can(actor, "post:edit_any")) {
    const pending = countOf("in_review");
    if (pending > 0) {
      const reviewHref = canAccessStudioSection(actor, "review") ? "/studio/duyet-bai" : undefined;
      items.push({
        id: "review-queue",
        tone: "action",
        title: `${pending} bài đang chờ duyệt`,
        description:
          "Hàng đợi biên tập có bài mới gửi. Duyệt hoặc gửi trả kèm phản hồi để tác giả tiếp tục.",
        ...(reviewHref ? { href: reviewHref, linkLabel: "Mở hàng đợi duyệt" } : {}),
      });
    }
    return items;
  }

  const changes = countOf("changes_requested");
  if (changes > 0) {
    items.push({
      id: "changes-requested",
      tone: "action",
      title: `${changes} bài cần chỉnh sửa`,
      description:
        "Biên tập viên đã gửi trả bài của bạn. Xem yêu cầu chỉnh sửa trước khi gửi duyệt lại.",
      ...(postsHref ? { href: postsHref, linkLabel: "Xem bài viết của tôi" } : {}),
    });
  }
  const drafts = countOf("draft");
  if (drafts > 0) {
    items.push({
      id: "drafts",
      tone: "info",
      title: `${drafts} bản nháp chưa gửi duyệt`,
      description: "Tiếp tục hoàn thiện rồi gửi biên tập khi bài đã sẵn sàng.",
      ...(postsHref ? { href: postsHref, linkLabel: "Mở bài viết" } : {}),
    });
  }
  return items;
}

/** Lối tắt tối đa 4 mục đã được phép (không gồm Tổng quan / Viết bài mới). */
export function buildStudioShortcuts(actor: AuthActor): StudioNavItem[] {
  const allowed = new Map(getAllowedStudioSections(actor).map((section) => [section.key, section]));
  const items: StudioNavItem[] = [];
  for (const key of SHORTCUT_ORDER) {
    const section = allowed.get(key);
    if (!section) continue;
    items.push({
      key: section.key,
      href: section.href,
      label: section.label,
      shortLabel: section.shortLabel,
      description: section.description,
      icon: section.icon,
    });
    if (items.length >= SHORTCUT_LIMIT) break;
  }
  return items;
}

export interface BuildStudioDashboardInput {
  actor: AuthActor;
  summary: StudioPostSummary;
  announcement: StudioAnnouncement | null;
}

export function buildStudioDashboardData({
  actor,
  summary,
  announcement,
}: BuildStudioDashboardInput): StudioDashboardData {
  return {
    ok: summary.ok,
    role: actor.role,
    canCreatePost: can(actor, "post:create"),
    showAuthor: can(actor, "post:edit_any"),
    totalPosts: summary.ok ? summary.totalPosts : 0,
    stats: buildStudioStats(actor, summary),
    recentPosts: summary.recent.map((row) => buildStudioRecentPost(row, actor)),
    notifications: buildStudioNotifications(actor, summary, announcement),
    shortcuts: buildStudioShortcuts(actor),
  };
}
