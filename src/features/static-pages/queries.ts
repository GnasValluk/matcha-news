/**
 * Liên hệ cho trang tĩnh (server-only — P2-09).
 *
 * - Email ưu tiên `site_settings.contact_email` (id = 1), cache ISR 3600s tag
 *   `site-settings`, `pages`; fallback env `CONTACT_INBOX_EMAIL`.
 * - Không validate toàn bộ biến server để build staging/CI không cần secret DB vẫn chạy.
 * - Thiếu env DB hoặc DB lỗi → trả fallback an toàn (env hoặc `null`), chỉ log
 *   tên lỗi; tuyệt đối không bịa địa chỉ email.
 */
import { eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { getDb } from "@/db";
import { siteSettings } from "@/db/schema";
import { resolveContactEmail } from "./model";

export const STATIC_PAGES_REVALIDATE_SECONDS = 3600;
export const STATIC_PAGES_CACHE_TAGS = ["site-settings", "pages"] as const;

export interface SiteContactSettings {
  contactEmail: string | null;
}

async function querySiteContactSettings(): Promise<{ contactEmail: string }> {
  const db = getDb();
  const rows = await db
    .select({ contactEmail: siteSettings.contactEmail })
    .from(siteSettings)
    .where(eq(siteSettings.id, 1))
    .limit(1);
  return { contactEmail: rows[0]?.contactEmail ?? "" };
}

const getCachedSiteContactSettings = unstable_cache(
  querySiteContactSettings,
  ["static-pages-site-contact-v1"],
  {
    revalidate: STATIC_PAGES_REVALIDATE_SECONDS,
    tags: [...STATIC_PAGES_CACHE_TAGS],
  },
);

/** Chỉ đọc biến môi trường email liên hệ (không bắt buộc các secret DB/API khác). */
export function readEnvContactEmail(): string | null {
  return resolveContactEmail([process.env.CONTACT_INBOX_EMAIL]);
}

export function createFallbackContactSettings(): SiteContactSettings {
  return { contactEmail: readEnvContactEmail() };
}

export async function getSiteContactSettings(): Promise<SiteContactSettings> {
  try {
    const row = await getCachedSiteContactSettings();
    return { contactEmail: resolveContactEmail([row.contactEmail, readEnvContactEmail()]) };
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[static-pages] contact settings unavailable (${name}); using fallback.`);
    return createFallbackContactSettings();
  }
}
