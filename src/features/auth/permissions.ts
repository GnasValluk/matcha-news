import { isUserRole, roleAtLeast, type UserRole } from "./roles";

/**
 * Ma trận phân quyền thuần TypeScript (P3-01, docs/03-ARCHITECTURE.md §7.2).
 *
 * Dùng chung cho UI ẩn/hiện và kiểm tra server-side (`require`/Server Action/
 * Route Handler). Không tin bất kỳ role nào do client gửi lên: `AuthActor`
 * phải được dựng từ phiên đã xác thực + `profiles.role` đọc ở server.
 */
export type PostStatus =
  | "draft"
  | "in_review"
  | "changes_requested"
  | "scheduled"
  | "published"
  | "archived";

export type PermissionScope = "own" | "any";

export interface AuthActor {
  id: string;
  role: UserRole;
}

export type PermissionAction =
  | "public:read"
  | "contributor:apply"
  | "studio:access"
  | "post:create"
  | "post:edit"
  | "post:submit_review"
  | "post:publish"
  | "post:edit_any"
  | "media:view"
  | "media:upload"
  | "media:manage_any"
  | "taxonomy:manage"
  | "application:review"
  | "role:change"
  | "analytics:view"
  | "newsletter:manage"
  | "site:configure"
  | "data:delete";

export interface PermissionResource {
  /** `profiles.id` của chủ bài / chủ media. */
  ownerId?: string | null;
  /** Trạng thái bài viết khi xét quyền sửa/gửi duyệt/publish. */
  status?: PostStatus;
  /** `own` = chỉ số liệu của mình; mặc định `any` cho analytics. */
  scope?: PermissionScope;
  /** Người bị đổi vai trò (chặn tự nâng quyền). */
  targetUserId?: string | null;
  /** Vai trò đích của thao tác đổi vai trò. */
  targetRole?: UserRole;
  /** Vai trò hiện tại của người bị đổi (editor chỉ được duyệt reader → contributor). */
  targetCurrentRole?: UserRole;
}

const OWN_EDITABLE_STATUSES: ReadonlySet<PostStatus> = new Set(["draft", "changes_requested"]);

/**
 * Trả `true` nếu `user` được phép thực hiện `action` trên `resource`.
 * `user = null` (khách chưa đăng nhập) chỉ được đọc nội dung công khai.
 */
export function can(
  user: AuthActor | null,
  action: PermissionAction,
  resource: PermissionResource = {},
): boolean {
  if (action === "public:read") return true;
  if (!user || !isUserRole(user.role)) return false;

  const role = user.role;
  const owns = (ownerId?: string | null): boolean =>
    typeof ownerId === "string" && ownerId.length > 0 && ownerId === user.id;

  switch (action) {
    case "contributor:apply":
      return role === "reader";
    case "studio:access":
      return roleAtLeast(role, "contributor");
    case "post:create":
      return roleAtLeast(role, "contributor");
    case "post:edit":
      if (roleAtLeast(role, "editor")) return resource.status !== "archived";
      if (!roleAtLeast(role, "contributor")) return false;
      return (
        owns(resource.ownerId) &&
        resource.status !== undefined &&
        OWN_EDITABLE_STATUSES.has(resource.status)
      );
    case "post:submit_review":
      if (roleAtLeast(role, "editor")) return resource.status !== "archived";
      return (
        roleAtLeast(role, "contributor") &&
        owns(resource.ownerId) &&
        resource.status !== undefined &&
        OWN_EDITABLE_STATUSES.has(resource.status)
      );
    case "post:publish":
      if (roleAtLeast(role, "editor")) return resource.status !== "archived";
      if (role === "author") return owns(resource.ownerId) && resource.status !== "archived";
      return false;
    case "post:edit_any":
      return roleAtLeast(role, "editor");
    case "media:view":
      if (roleAtLeast(role, "author")) return true;
      if (role === "contributor") return owns(resource.ownerId);
      return false;
    case "media:upload":
      return roleAtLeast(role, "contributor");
    case "media:manage_any":
      return roleAtLeast(role, "editor");
    case "taxonomy:manage":
      return roleAtLeast(role, "editor");
    case "application:review":
      return roleAtLeast(role, "editor");
    case "role:change": {
      const targetRole = resource.targetRole;
      if (!targetRole || !isUserRole(targetRole)) return false;
      // Không ai được tự đổi vai trò của chính mình (kể cả admin).
      if (typeof resource.targetUserId === "string" && resource.targetUserId === user.id) {
        return false;
      }
      if (role === "admin") return true;
      if (role === "editor") {
        return targetRole === "contributor" && resource.targetCurrentRole === "reader";
      }
      return false;
    }
    case "analytics:view":
      if (resource.scope === "own") {
        return (
          roleAtLeast(role, "author") &&
          (resource.ownerId === undefined || owns(resource.ownerId))
        );
      }
      return roleAtLeast(role, "editor");
    case "newsletter:manage":
      return roleAtLeast(role, "editor");
    case "site:configure":
    case "data:delete":
      return role === "admin";
    default: {
      const exhaustiveCheck: never = action;
      void exhaustiveCheck;
      return false;
    }
  }
}

/** Studio chỉ mở cho contributor trở lên (reader bị chặn tại layout). */
export function canAccessStudio(user: AuthActor | null): boolean {
  return can(user, "studio:access");
}
