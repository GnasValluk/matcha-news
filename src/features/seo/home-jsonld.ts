/**
 * JSON-LD trang chủ (docs/04-SEO-TRENDING.md §3.2):
 * CollectionPage (+ WebPage) + ItemList bài nổi bật + Organization + WebSite.
 * Không đánh dấu toàn bộ bài như Article; chỉ xuất node có dữ liệu thật.
 */
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export interface HomeJsonLdInput {
  /** Gốc tuyệt đối, ví dụ https://matchanews.example (có/không dấu / cuối đều được). */
  siteUrl: string;
  featured: readonly { title: string; href: string }[];
  description?: string;
}

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

function absoluteUrl(siteUrl: string, href: string): string {
  if (/^https?:\/\//i.test(href)) return href;
  const base = trimTrailingSlash(siteUrl);
  return `${base}${href.startsWith("/") ? href : `/${href}`}`;
}

export function buildHomeJsonLd(input: HomeJsonLdInput): {
  "@context": "https://schema.org";
  "@graph": Record<string, unknown>[];
} {
  const origin = trimTrailingSlash(input.siteUrl);
  const pageUrl = `${origin}/`;
  const description = input.description?.trim() || SITE_DESCRIPTION;
  const organizationId = `${origin}/#organization`;
  const websiteId = `${origin}/#website`;
  const webpageId = `${origin}/#webpage`;
  const listId = `${origin}/#featured`;

  const featured = input.featured.filter(
    (item) => item.title.trim().length > 0 && item.href.trim().length > 0,
  );
  const logoUrl = absoluteUrl(origin, BRAND_ASSETS.socialAvatar512);

  const graph: Record<string, unknown>[] = [
    {
      "@type": "Organization",
      "@id": organizationId,
      name: SITE_NAME,
      url: pageUrl,
      logo: {
        "@type": "ImageObject",
        url: logoUrl,
        width: BRAND_DIMENSIONS.socialAvatar512.width,
        height: BRAND_DIMENSIONS.socialAvatar512.height,
      },
    },
    {
      "@type": "WebSite",
      "@id": websiteId,
      url: pageUrl,
      name: SITE_NAME,
      description,
      inLanguage: "vi-VN",
      publisher: { "@id": organizationId },
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${origin}/tim-kiem?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": ["WebPage", "CollectionPage"],
      "@id": webpageId,
      url: pageUrl,
      name: `${SITE_NAME} — ${SITE_TAGLINE}`,
      description,
      inLanguage: "vi-VN",
      isPartOf: { "@id": websiteId },
      about: { "@id": organizationId },
      ...(featured.length > 0 ? { mainEntity: { "@id": listId } } : {}),
    },
  ];

  if (featured.length > 0) {
    graph.push({
      "@type": "ItemList",
      "@id": listId,
      name: "Bài nổi bật trên trang chủ",
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      numberOfItems: featured.length,
      itemListElement: featured.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(origin, item.href),
        name: item.title,
      })),
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}
