/**
 * `/rss.xml` — RSS 2.0, 50 bài published public mới nhất, full content đã render
 * an toàn từ Tiptap JSON + link canonical (P2-10, docs/04 §2.3).
 * ISR 300s, tag `feed`/`posts`.
 */
import { buildSiteRssXml } from "@/features/seo/feed-model";
import { getFeedPosts } from "@/features/seo/queries";
import { getClientEnv } from "@/lib/env";
import { SEO_CONTENT_TYPES, seoResponse } from "@/lib/seo/response";

export const revalidate = 300;

export async function GET(): Promise<Response> {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  const posts = await getFeedPosts();
  return seoResponse(buildSiteRssXml(NEXT_PUBLIC_SITE_URL, posts), SEO_CONTENT_TYPES.rss);
}
