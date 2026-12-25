/**
 * `/feed.json` — JSON Feed 1.1 cùng dữ liệu với `/rss.xml` (P2-10, docs/04 §2.3).
 * ISR 300s, tag `feed`/`posts`.
 */
import { buildSiteJsonFeed } from "@/features/seo/feed-model";
import { getFeedPosts } from "@/features/seo/queries";
import { getClientEnv } from "@/lib/env";
import { SEO_CONTENT_TYPES, seoResponse } from "@/lib/seo/response";

export const revalidate = 300;

export async function GET(): Promise<Response> {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  const posts = await getFeedPosts();
  const feed = buildSiteJsonFeed(NEXT_PUBLIC_SITE_URL, posts);
  return seoResponse(`${JSON.stringify(feed, null, 2)}\n`, SEO_CONTENT_TYPES.jsonFeed);
}
