/**
 * Node JSON-LD cấp site (docs/04-SEO-TRENDING.md §3.2): Organization + WebSite
 * kèm `SearchAction` trỏ `/tim-kiem?q={search_term_string}`. Dùng chung cho các
 * trang có `@graph` riêng (taxonomy, trending) để `@id` ổn định và khớp trang
 * chủ / bài viết / trang tĩnh: `{origin}/#organization`, `{origin}/#website`.
 */
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { absoluteSeoUrl, normalizeSiteOrigin } from "@/lib/seo/url";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export interface SiteGraphNodes {
  organization: Record<string, unknown>;
  website: Record<string, unknown>;
}

export function buildSiteEntityNodes(
  siteUrl: string,
  options: { description?: string } = {},
): SiteGraphNodes {
  const origin = normalizeSiteOrigin(siteUrl);
  const homeUrl = `${origin}/`;
  const organizationId = `${origin}/#organization`;
  const websiteId = `${origin}/#website`;
  const description = options.description?.trim() || SITE_DESCRIPTION;
  const logo = BRAND_DIMENSIONS.socialAvatar512;

  return {
    organization: {
      "@type": "Organization",
      "@id": organizationId,
      name: SITE_NAME,
      url: homeUrl,
      logo: {
        "@type": "ImageObject",
        url: absoluteSeoUrl(origin, BRAND_ASSETS.socialAvatar512),
        width: logo.width,
        height: logo.height,
      },
    },
    website: {
      "@type": "WebSite",
      "@id": websiteId,
      url: homeUrl,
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
  };
}
