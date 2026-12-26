/**
 * Vai trò người dùng (P3-01) — khớp enum `user_role` trong `src/db/schema.ts`.
 * File thuần, không import runtime DB để dùng được cả client lẫn server.
 */
export const USER_ROLES = ["reader", "contributor", "author", "editor", "admin"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_RANK: Readonly<Record<UserRole, number>> = {
  reader: 0,
  contributor: 1,
  author: 2,
  editor: 3,
  admin: 4,
};

export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  reader: "Độc giả",
  contributor: "Cộng tác viên",
  author: "Tác giả",
  editor: "Biên tập viên",
  admin: "Quản trị viên",
};

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

export function roleAtLeast(role: UserRole, minimum: UserRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}
