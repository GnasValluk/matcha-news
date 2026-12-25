/**
 * JSON-LD cho 4 trang tĩnh biên tập (P2-09, docs/04 §3.2 & §4.5):
 * - `/gioi-thieu`: AboutPage; `/lien-he`: ContactPage; còn lại: WebPage.
 * - Kèm Organization + WebSite (nhất quán với trang chủ) + BreadcrumbList.
 * - Không đánh dấu Article; chỉ xuất field có dữ liệu thật (email liên hệ chỉ
 *   thêm khi đã xác thực qua `normalizeContactEmail`), URL tuyệt đối.
 */
import { buildBreadcrumbJsonLd } from "@/components/editorial/breadcrumb";
import { getStaticPageContent, type StaticPageId } from "@/content/pages";
import { normalizeContactEmail } from "@/features/static-pages/model";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { SITE_NAME } from "@/lib/site";

export type StaticPageSchemaType = "AboutPage" | "WebPage" | "ContactPage";

export const STATIC_PAGE_SCHEMA_TYPES: Readonly<Record<StaticPageId, StaticPageSchemaType>> = {
  "gioi-thieu": "AboutPage",
  "nguyen-tac-bien-tap": "WebPage",
  "lien-he": "ContactPage",
  "ban-tin": "WebPage",
};

export interface StaticPageJsonLdGraph {
  "@context": "https://schema.org";
  "@graph": Record<string, unknown>[];
}

export interface StaticPageJsonLdInput {
  pageId: StaticPageId;
  siteUrl: string;
  contactEmail?: string | null;
}

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

function absoluteUrl(siteUrl: string, href: string): string {
  if (/^https?:\/\//i.test(href)) return href;
  const base = trimTrailingSlash(siteUrl);
  return `${base}${href.startsWith("/") ? href : `/${href}`}`;
}

export function buildStaticPageJsonLd({
  pageId,
  siteUrl,
  contactEmail,
}: StaticPageJsonLdInput): StaticPageJsonLdGraph {
  const page = getStaticPageContent(pageId);
  const origin = trimTrailingSlash(siteUrl);
  const homeUrl = `${origin}/`;
  const pageUrl = absoluteUrl(origin, page.path);
  const organizationId = `${origin}/#organization`;
  const websiteId = `${origin}/#website`;
  const webpageId = `${pageUrl}#webpage`;
  const breadcrumbId = `${pageUrl}#breadcrumb`;
  const pageType = STATIC_PAGE_SCHEMA_TYPES[pageId];
  const email = normalizeContactEmail(contactEmail);
  const logoUrl = absoluteUrl(origin, BRAND_ASSETS.socialAvatar512);
  const pageName = `${page.metaTitle} | ${SITE_NAME}`;

  const organization: Record<string, unknown> = {
    "@type": "Organization",
    "@id": organizationId,
    name: SITE_NAME,
    url: homeUrl,
    logo: {
      "@type": "ImageObject",
      url: logoUrl,
      width: BRAND_DIMENSIONS.socialAvatar512.width,
      height: BRAND_DIMENSIONS.socialAvatar512.height,
    },
    ...(email
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "editorial",
            email,
            availableLanguage: ["vi"],
          },
        }
      : {}),
  };

  const website: Record<string, unknown> = {
    "@type": "WebSite",
    "@id": websiteId,
    url: homeUrl,
    name: SITE_NAME,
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
  };

  const webpage: Record<string, unknown> = {
    "@type": pageType,
    "@id": webpageId,
    url: pageUrl,
    name: pageName,
    description: page.description,
    inLanguage: "vi-VN",
    isPartOf: { "@id": websiteId },
    about: { "@id": organizationId },
    publisher: { "@id": organizationId },
    dateModified: page.updatedAt,
    breadcrumb: { "@id": breadcrumbId },
    ...(pageType === "AboutPage" || pageType === "ContactPage"
      ? { mainEntity: { "@id": organizationId } }
      : {}),
  };

  const breadcrumb = buildBreadcrumbJsonLd(
    [{ label: "Trang chủ", href: "/" }, { label: page.breadcrumbLabel }],
    siteUrl,
  );

  const graph: Record<string, unknown>[] = [
    organization,
    website,
    webpage,
    {
      "@type": breadcrumb["@type"],
      "@id": breadcrumbId,
      itemListElement: breadcrumb.itemListElement,
    },
  ];

  return { "@context": "https://schema.org", "@graph": graph };
}
