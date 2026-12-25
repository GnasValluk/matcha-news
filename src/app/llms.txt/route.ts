/**
 * `/llms.txt` — tóm tắt site + link trụ cột/bài tiêu biểu cho công cụ AI đọc
 * đúng ngữ cảnh (P2-10, docs/04 §2.3; không phải yếu tố xếp hạng).
 * ISR 3600s, tag `llms`/`posts`/`pages`.
 */
import { buildLlmsTxt } from "@/features/seo/llms-model";
import { getLlmsData } from "@/features/seo/queries";
import { getClientEnv } from "@/lib/env";
import { SEO_CONTENT_TYPES, seoResponse } from "@/lib/seo/response";

export const revalidate = 3600;

export async function GET(): Promise<Response> {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  const data = await getLlmsData();
  return seoResponse(buildLlmsTxt(NEXT_PUBLIC_SITE_URL, data), SEO_CONTENT_TYPES.text);
}
