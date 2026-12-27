/**
 * Danh mục mục Studio + kiểm tra quyền hiển thị (P3-02).
 *
 * Mọi điều kiện hiển thị đều đi qua `can()` trong `src/features/auth/permissions.ts`
 * — cùng ma trận với guard server của từng route. Filter chỉ để ẩn/hiện UI;
 * quyền thật vẫn được kiểm tra lại ở server (`guardStudioSection`) và ở query.
 */
import { can, type AuthActor } from "@/features/auth/permissions";
import type {
  StudioNavGroup,
  StudioNavGroupId,
  StudioNavItem,
  StudioSectionDefinition,
  StudioSectionKey,
} from "./types";

export const STUDIO_FORBIDDEN_PATH = "/studio?loi=khong-du-quyen";

const GROUP_LABELS: Readonly<Record<StudioNavGroupId, string>> = {
  workspace: "Không gian làm việc",
  editorial: "Biên tập & nội dung",
  operations: "Tăng trưởng & vận hành",
};

function canViewAnalytics(actor: AuthActor): boolean {
  // Tác giả xem số liệu bài của mình (scope "own"); biên tập viên trở lên xem toàn tòa soạn.
  return (
    can(actor, "analytics:view") ||
    can(actor, "analytics:view", { scope: "own", ownerId: actor.id })
  );
}

function canManageMembers(actor: AuthActor): boolean {
  // Không truyền targetUserId của chính actor: admin đổi được mọi vai trò khác,
  // editor chỉ duyệt được reader → contributor. Đây là phép thử khả năng cho mục nav.
  return can(actor, "role:change", {
    targetUserId: "__studio-nav-probe__",
    targetRole: "contributor",
    targetCurrentRole: "reader",
  });
}

const SECTION_LIST: readonly StudioSectionDefinition[] = [
  {
    key: "overview",
    href: "/studio",
    label: "Tổng quan",
    shortLabel: "Tổng quan",
    description: "Tổng quan theo vai trò, bài gần đây và thông báo.",
    icon: "grid",
    group: "workspace",
    groupLabel: GROUP_LABELS.workspace,
    plannedPhase: "",
    placeholderNote: "",
    canAccess: (actor) => can(actor, "studio:access"),
  },
  {
    key: "posts",
    href: "/studio/bai-viet",
    label: "Bài viết",
    shortLabel: "Bài viết",
    description: "Danh sách bài viết theo phạm vi quyền của bạn.",
    icon: "file",
    group: "workspace",
    groupLabel: GROUP_LABELS.workspace,
    plannedPhase: "P3-03",
    placeholderNote:
      "Bộ lọc theo trạng thái, chuyên mục, tác giả, tìm kiếm và phân trang sẽ được dựng ở P3-03. Trong lúc chờ, bảng bài gần đây ở trang Tổng quan đã dùng dữ liệu thật từ các bài bạn được xem.",
    canAccess: (actor) => can(actor, "post:create"),
  },
  {
    key: "new-post",
    href: "/studio/bai-viet/moi",
    label: "Viết bài mới",
    shortLabel: "Viết bài",
    description: "Bắt đầu một bản nháp mới.",
    icon: "plus",
    group: "workspace",
    groupLabel: GROUP_LABELS.workspace,
    plannedPhase: "P3-03–P3-04",
    placeholderNote:
      "Biểu mẫu tạo bài và trình soạn thảo Tiptap (tự lưu, xem trước) sẽ được dựng ở P3-03 và P3-04. Mọi bài mới đều bắt đầu ở trạng thái bản nháp và phải qua biên tập trước khi xuất bản.",
    canAccess: (actor) => can(actor, "post:create"),
  },
  {
    key: "media",
    href: "/studio/media",
    label: "Media",
    shortLabel: "Media",
    description: "Thư viện ảnh và tệp của bạn.",
    icon: "image",
    group: "workspace",
    groupLabel: GROUP_LABELS.workspace,
    plannedPhase: "P3-05",
    placeholderNote:
      "Tải ảnh có giới hạn MIME/dung lượng, re-encode và thư viện chọn ảnh sẽ được dựng ở P3-05. Cộng tác viên chỉ thấy media do chính mình tải lên; biên tập viên trở lên thấy toàn bộ thư viện.",
    canAccess: (actor) => can(actor, "media:upload"),
  },
  {
    key: "review",
    href: "/studio/duyet-bai",
    label: "Duyệt bài",
    shortLabel: "Duyệt bài",
    description: "Hàng đợi bài chờ biên tập.",
    icon: "check",
    group: "editorial",
    groupLabel: GROUP_LABELS.editorial,
    plannedPhase: "P3-07",
    placeholderNote:
      "Hàng đợi duyệt, phản hồi biên tập và lịch sử phiên bản sẽ được dựng ở P3-07. Mọi thay đổi trạng thái bài đều đi qua server và được ghi audit log.",
    canAccess: (actor) => can(actor, "post:edit_any"),
  },
  {
    key: "categories",
    href: "/studio/chuyen-muc",
    label: "Chuyên mục & thẻ",
    shortLabel: "Chuyên mục",
    description: "Quản lý chuyên mục và thẻ.",
    icon: "folder",
    group: "editorial",
    groupLabel: GROUP_LABELS.editorial,
    plannedPhase: "P3-06–P3-07",
    placeholderNote:
      "Quản lý chuyên mục, thẻ và tiêu chí index sẽ được dựng cùng cụm biên tập ở P3-06–P3-07.",
    canAccess: (actor) => can(actor, "taxonomy:manage"),
  },
  {
    key: "applications",
    href: "/studio/don-cong-tac",
    label: "Đơn cộng tác",
    shortLabel: "Đơn cộng tác",
    description: "Duyệt đơn xin cộng tác.",
    icon: "users",
    group: "editorial",
    groupLabel: GROUP_LABELS.editorial,
    plannedPhase: "P3-08",
    placeholderNote:
      "Hàng chờ đơn cộng tác, chống spam và cấp vai trò Cộng tác viên sẽ được dựng ở P3-08, theo cờ contributions.mode trong site settings.",
    canAccess: (actor) => can(actor, "application:review"),
  },
  {
    key: "analytics",
    href: "/studio/phan-tich",
    label: "Phân tích",
    shortLabel: "Phân tích",
    description: "Số liệu đọc bài trong phạm vi quyền.",
    icon: "chart",
    group: "operations",
    groupLabel: GROUP_LABELS.operations,
    plannedPhase: "P4-01–P4-07",
    placeholderNote:
      "Số liệu đọc bài và Trend Radar sẽ có ở Phase 4. Tác giả thấy số liệu bài của mình; biên tập viên trở lên thấy toàn tòa soạn.",
    canAccess: canViewAnalytics,
  },
  {
    key: "newsletter",
    href: "/studio/ban-tin",
    label: "Bản tin",
    shortLabel: "Bản tin",
    description: "Danh sách và chiến dịch bản tin.",
    icon: "mail",
    group: "operations",
    groupLabel: GROUP_LABELS.operations,
    plannedPhase: "P3-10",
    placeholderNote:
      "Quản lý subscriber, double opt-in và gửi bản tin qua Resend sẽ được dựng ở P3-10.",
    canAccess: (actor) => can(actor, "newsletter:manage"),
  },
  {
    key: "members",
    href: "/studio/thanh-vien",
    label: "Thành viên",
    shortLabel: "Thành viên",
    description: "Vai trò và quyền truy cập Studio.",
    icon: "user",
    group: "operations",
    groupLabel: GROUP_LABELS.operations,
    plannedPhase: "P3-08",
    placeholderNote:
      "Danh sách thành viên và cấp vai trò sẽ được dựng ở P3-08. Biên tập viên chỉ có thể duyệt Độc giả thành Cộng tác viên; Quản trị viên quản lý các vai trò còn lại. Không ai tự đổi vai trò của chính mình.",
    canAccess: canManageMembers,
  },
  {
    key: "settings",
    href: "/studio/cai-dat",
    label: "Cài đặt",
    shortLabel: "Cài đặt",
    description: "Cấu hình site dành cho quản trị viên.",
    icon: "settings",
    group: "operations",
    groupLabel: GROUP_LABELS.operations,
    plannedPhase: "sau P3-08",
    placeholderNote:
      "Cấu hình site (tiêu đề, mô tả SEO mặc định, thông báo, liên hệ) dành riêng cho Quản trị viên và sẽ được dựng sau P3-08.",
    canAccess: (actor) => can(actor, "site:configure"),
  },
];

export function getStudioSection(key: StudioSectionKey): StudioSectionDefinition | undefined {
  return SECTION_LIST.find((section) => section.key === key);
}

/** Dùng cho route đã biết trước key — ném lỗi lập trình nếu danh mục thiếu mục. */
export function requireStudioSection(key: StudioSectionKey): StudioSectionDefinition {
  const section = getStudioSection(key);
  if (!section) throw new Error(`Unknown studio section: ${key}`);
  return section;
}

/** Người chưa có quyền vào Studio luôn bị chặn ở mọi mục. */
export function canAccessStudioSection(actor: AuthActor | null, key: StudioSectionKey): boolean {
  if (!actor || !can(actor, "studio:access")) return false;
  const section = getStudioSection(key);
  return section ? section.canAccess(actor) : false;
}

export function getAllowedStudioSections(actor: AuthActor | null): StudioSectionDefinition[] {
  if (!actor || !can(actor, "studio:access")) return [];
  return SECTION_LIST.filter((section) => section.canAccess(actor));
}

/** Nhóm nav đã lọc theo quyền, bỏ nhóm rỗng; chỉ chứa dữ liệu thuần để truyền sang client. */
export function buildStudioNav(actor: AuthActor | null): StudioNavGroup[] {
  const groups: StudioNavGroup[] = [];
  for (const section of getAllowedStudioSections(actor)) {
    let group = groups.find((item) => item.id === section.group);
    if (!group) {
      group = { id: section.group, label: section.groupLabel, items: [] };
      groups.push(group);
    }
    const navItem: StudioNavItem = {
      key: section.key,
      href: section.href,
      label: section.label,
      shortLabel: section.shortLabel,
      description: section.description,
      icon: section.icon,
    };
    group.items.push(navItem);
  }
  return groups;
}
