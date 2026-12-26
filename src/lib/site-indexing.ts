import { getClientEnv } from "@/lib/env";
import { getSiteRobots, isIndexable, type RobotsDirectives } from "@/lib/site";

export type { RobotsDirectives };

/**
 * Chỉ index khi vừa là production theo cấu hình site, vừa không phải
 * Vercel Preview/Development (kể cả khi env bị đặt nhầm).
 */
export function siteIsIndexable(): boolean {
  return isIndexable(getClientEnv().NEXT_PUBLIC_SITE_ENV, process.env.VERCEL_ENV);
}

/** Preview / non-production: noindex, nofollow cho mọi trang trừ khi trang tự khai báo chặt hơn. */
export function siteRobots(): RobotsDirectives {
  return getSiteRobots(siteIsIndexable());
}
