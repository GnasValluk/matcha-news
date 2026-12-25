/**
 * JSON-LD cho `/xu-huong` (P2-08, docs/04-SEO-TRENDING.md §3.2 & §7.5):
 * CollectionPage + ItemList (thứ hạng, có `position`, thứ tự giảm dần) +
 * BreadcrumbList. Không đánh dấu `Article` cho danh sách; không có ItemList
 * rỗng nên trả `null` khi trang chưa có bài.
 */
import { buildBreadcrumbJsonLd } from "@/components/editorial/breadcrumb";
import { buildSiteEntityNodes } from "./site-graph";
import {
  selectPrimaryTrendingItems,
  TRENDING_PAGE_DESCRIPTION,
  TRENDING_PAGE_PATH,
  TRENDING_PAGE_TITLE,
} from "@/features/trending/model";
import type { TrendingPageData } from "@/features/trending/types";

export interface TrendingJsonLdGraph {
  "@context": "https://schema.org";
  "@graph": Record<string, unknown>[];
}

export interface TrendingJsonLdInput {
  siteUrl: string;
  data: TrendingPageData;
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

export function buildTrendingJsonLd({
  siteUrl,
  data,
  description,
}: TrendingJsonLdInput): TrendingJsonLdGraph | null {
  const items = selectPrimaryTrendingItems(data);
  if (items.length === 0) return null;

  const origin = trimTrailingSlash(siteUrl);
  const pageUrl = absoluteUrl(origin, TRENDING_PAGE_PATH);
  const listId = `${pageUrl}#itemlist`;
  const desc = description?.trim() || TRENDING_PAGE_DESCRIPTION;
  const breadcrumb = buildBreadcrumbJsonLd(
    [{ label: "Trang chủ", href: "/" }, { label: "Xu hướng" }],
    siteUrl,
  );

  const site = buildSiteEntityNodes(origin);
  const graph: Record<string, unknown>[] = [
    site.organization,
    site.website,
    {
      "@type": "CollectionPage",
      "@id": `${pageUrl}#collection`,
      url: pageUrl,
      name: TRENDING_PAGE_TITLE,
      description: desc,
      inLanguage: "vi-VN",
      mainEntity: { "@id": listId },
    },
    {
      "@type": "ItemList",
      "@id": listId,
      name: TRENDING_PAGE_TITLE,
      numberOfItems: items.length,
      itemListOrder: "https://schema.org/ItemListOrderDescending",
      itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(origin, item.href),
        name: item.title,
      })),
    },
    {
      "@id": `${pageUrl}#breadcrumb`,
      "@type": breadcrumb["@type"],
      itemListElement: breadcrumb.itemListElement,
    },
  ];

  return { "@context": "https://schema.org", "@graph": graph };
}
