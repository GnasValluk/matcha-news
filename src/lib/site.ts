import { getClientEnv, type SiteEnv } from "@/lib/env";

export const SITE_NAME = "Matcha @ News";
export const SITE_TAGLINE = "Tin tức ủ chậm. Góc nhìn chín kỹ.";
export const SITE_DESCRIPTION =
  "Matcha @ News là tạp chí số về thời cuộc, văn hoá – nghệ thuật, công nghệ, đời sống và góc nhìn — ủ chậm để tử tế, viết kỹ để đáng tin.";

export interface RobotsDirectives {
  index: boolean;
  follow: boolean;
}

/**
 * Chỉ index khi vừa là production theo cấu hình site, vừa không phải
 * Vercel Preview/Development (kể cả khi env bị đặt nhầm).
 */
export function isIndexable(siteEnv: SiteEnv, vercelEnv?: string): boolean {
  if (siteEnv !== "production") return false;
  if (vercelEnv && vercelEnv !== "production") return false;
  return true;
}

export function siteIsIndexable(): boolean {
  return isIndexable(getClientEnv().NEXT_PUBLIC_SITE_ENV, process.env.VERCEL_ENV);
}

export function getSiteRobots(indexable: boolean): RobotsDirectives {
  return indexable ? { index: true, follow: true } : { index: false, follow: false };
}

/** Preview / non-production: noindex, nofollow cho mọi trang trừ khi trang tự khai báo chặt hơn. */
export function siteRobots(): RobotsDirectives {
  return getSiteRobots(siteIsIndexable());
}
