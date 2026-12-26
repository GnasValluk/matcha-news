import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildLoginHref, STUDIO_HOME_PATH } from "./paths";
import { canAccessStudio, type AuthActor } from "./permissions";
import { isUserRole } from "./roles";
import type { AuthProfile } from "./types";

/**
 * Phiên + hồ sơ đã xác thực (P3-01): chỉ dựng ở server từ `auth.getUser()`
 * (Supabase xác thực token) rồi đọc `profiles.role` từ DB. Không bao giờ đọc
 * role từ cookie/header/form client.
 */
export interface AuthenticatedUser {
  id: string;
  email: string | null;
  profile: AuthProfile;
}

export interface ProfileRowInput {
  id: string;
  role: unknown;
  username: string;
  displayName: string;
  slug: string;
}

export function buildAuthProfile(row: ProfileRowInput): AuthProfile | null {
  if (!isUserRole(row.role)) return null;
  return {
    id: row.id,
    role: row.role,
    username: row.username,
    displayName: row.displayName,
    slug: row.slug,
  };
}

export function toAuthActor(user: Pick<AuthenticatedUser, "id" | "profile">): AuthActor {
  return { id: user.id, role: user.profile.role };
}

/** Trả `null` (fail closed) khi thiếu env, chưa đăng nhập, thiếu hồ sơ hoặc lỗi DB. */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;

    const rows = await getDb()
      .select({
        id: profiles.id,
        role: profiles.role,
        username: profiles.username,
        displayName: profiles.displayName,
        slug: profiles.slug,
      })
      .from(profiles)
      .where(eq(profiles.id, data.user.id))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    const profile = buildAuthProfile(row);
    if (!profile) return null;

    return { id: data.user.id, email: data.user.email ?? null, profile };
  } catch (error) {
    console.error("auth.session_error", error instanceof Error ? error.name : "unknown");
    return null;
  }
}

/** Dùng ở Server Action / Route Handler: chưa đăng nhập → redirect trang đăng nhập. */
export async function requireUser(nextPath: string = STUDIO_HOME_PATH): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser();
  if (!user) redirect(buildLoginHref(nextPath));
  return user;
}

/** Guard layout Studio: cần phiên hợp lệ và role từ contributor trở lên. */
export async function requireStudioUser(
  nextPath: string = STUDIO_HOME_PATH,
): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser();
  if (!user) redirect(buildLoginHref(nextPath));
  if (!canAccessStudio(toAuthActor(user))) {
    redirect(buildLoginHref(undefined, "khong-du-quyen"));
  }
  return user;
}
