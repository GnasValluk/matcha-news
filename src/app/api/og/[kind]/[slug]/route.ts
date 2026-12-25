import { handleOgRequest } from "@/features/og/handler";

/**
 * GET `/api/og/:kind/:slug?v=version` — ảnh OG động 1200×630 (P2-11).
 * - `kind`: `bai-viet` | `chu-de` | `tac-gia`.
 * - `v`: `content_version` bài viết hoặc hash nội dung category/author.
 * - Node runtime vì đọc font TTF + asset tĩnh trong repo; cache immutable khi version khớp.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OgRouteContext {
  params: Promise<{ kind: string; slug: string }>;
}

export async function GET(request: Request, context: OgRouteContext): Promise<Response> {
  const { kind, slug } = await context.params;
  const version = new URL(request.url).searchParams.get("v");
  return handleOgRequest({ kind, slug, version });
}
