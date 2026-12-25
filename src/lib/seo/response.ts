/**
 * Hằng số Content-Type + helper dựng Response cho các SEO route (P2-10):
 * sitemap XML, RSS 2.0, JSON Feed 1.1, robots/llms.txt.
 */
export const SEO_CONTENT_TYPES = {
  xml: "application/xml; charset=utf-8",
  rss: "application/rss+xml; charset=utf-8",
  jsonFeed: "application/feed+json; charset=utf-8",
  text: "text/plain; charset=utf-8",
} as const;

export function seoResponse(
  body: string,
  contentType: string,
  status = 200,
): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": contentType },
  });
}

export function seoNotFoundResponse(): Response {
  return new Response("Not Found\n", {
    status: 404,
    headers: {
      "Content-Type": SEO_CONTENT_TYPES.text,
      "X-Robots-Tag": "noindex",
    },
  });
}
