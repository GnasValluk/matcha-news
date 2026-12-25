/**
 * JSON-LD cho trang chuyên mục / tag / tác giả (P2-06, docs/04-SEO-TRENDING.md §3.2):
 * - Category/Tag đủ điều kiện: CollectionPage + ItemList (bài của trang hiện tại) +
 *   BreadcrumbList. Tag mỏng/chưa đủ điều kiện: không xuất schema (`null`).
 * - Tác giả đủ điều kiện: ProfilePage + Person (name, image, description, sameAs,
 *   knowsAbout) + BreadcrumbList. Chỉ node có dữ liệu thật, bỏ field rỗng.
 * - URL tuyệt đối, `@id` ổn định; `Person` dùng chung `{authorUrl}#person` với
 *   JSON-LD bài viết để thực thể nhất quán.
 */
import { buildBreadcrumbJsonLd } from "@/components/editorial/breadcrumb";
import { buildSiteEntityNodes } from "./site-graph";
import type {
  AuthorPageData,
  CategoryPageData,
  TagPageData,
  TaxonomyBreadcrumb,
  TaxonomyPageData,
} from "@/features/taxonomy/types";

export interface TaxonomyJsonLdGraph {
  "@context": "https://schema.org";
  "@graph": Record<string, unknown>[];
}

export interface TaxonomyJsonLdInput<T extends TaxonomyPageData = TaxonomyPageData> {
  siteUrl: string;
  data: T;
}

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

function absoluteUrl(siteUrl: string, href: string): string {
  if (/^https?:\/\//i.test(href)) return href;
  const base = trimTrailingSlash(siteUrl);
  return `${base}${href.startsWith("/") ? href : `/${href}`}`;
}

function breadcrumbNode(
  breadcrumbs: readonly TaxonomyBreadcrumb[],
  siteUrl: string,
  pageUrl: string,
): Record<string, unknown> | null {
  if (breadcrumbs.length < 2) return null;
  const breadcrumb = buildBreadcrumbJsonLd(breadcrumbs, siteUrl);
  return {
    "@id": `${pageUrl}#breadcrumb`,
    "@type": breadcrumb["@type"],
    itemListElement: breadcrumb.itemListElement,
  };
}

function itemListNode(
  data: CategoryPageData | TagPageData,
  siteUrl: string,
  pageUrl: string,
): Record<string, unknown> | null {
  if (data.posts.length === 0) return null;
  return {
    "@type": "ItemList",
    "@id": `${pageUrl}#itemlist`,
    name: data.heading,
    numberOfItems: data.posts.length,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    itemListElement: data.posts.map((post, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: absoluteUrl(siteUrl, post.href),
      name: post.title,
    })),
  };
}

/** CollectionPage + ItemList + BreadcrumbList; trả `null` khi trang chưa đủ điều kiện index. */
export function buildCollectionPageJsonLd({
  siteUrl,
  data,
}: TaxonomyJsonLdInput<CategoryPageData | TagPageData>): TaxonomyJsonLdGraph | null {
  if (!data.indexability.index) return null;
  const pageUrl = absoluteUrl(siteUrl, data.canonicalPath);
  const list = itemListNode(data, siteUrl, pageUrl);
  if (!list) return null;
  const site = buildSiteEntityNodes(siteUrl);

  const graph: Record<string, unknown>[] = [
    site.organization,
    site.website,
    {
      "@type": "CollectionPage",
      "@id": `${pageUrl}#collection`,
      url: pageUrl,
      name: data.heading,
      description: data.description,
      inLanguage: "vi-VN",
      mainEntity: { "@id": String(list["@id"]) },
    },
    list,
  ];
  const breadcrumb = breadcrumbNode(data.breadcrumbs, siteUrl, pageUrl);
  if (breadcrumb) graph.push(breadcrumb);

  return { "@context": "https://schema.org", "@graph": graph };
}

/** ProfilePage + Person + BreadcrumbList; trả `null` khi tác giả chưa đủ điều kiện index. */
export function buildAuthorProfileJsonLd({
  siteUrl,
  data,
}: TaxonomyJsonLdInput<AuthorPageData>): TaxonomyJsonLdGraph | null {
  if (!data.indexability.index) return null;
  const pageUrl = absoluteUrl(siteUrl, data.canonicalPath);
  const authorUrl = absoluteUrl(siteUrl, data.author.href);
  const personId = `${authorUrl}#person`;
  const { author } = data;

  const person: Record<string, unknown> = {
    "@type": "Person",
    "@id": personId,
    name: author.name,
    url: authorUrl,
  };
  if (author.bio) person.description = author.bio;
  if (author.avatar) {
    person.image = {
      "@type": "ImageObject",
      url: absoluteUrl(siteUrl, author.avatar.src),
      width: author.avatar.width,
      height: author.avatar.height,
    };
  }
  if (author.socialLinks.length > 0) {
    person.sameAs = author.socialLinks.map((link) => link.href);
  }
  if (author.expertise.length > 0) {
    person.knowsAbout = [...author.expertise];
  }

  const site = buildSiteEntityNodes(siteUrl);
  const graph: Record<string, unknown>[] = [
    site.organization,
    site.website,
    {
      "@type": "ProfilePage",
      "@id": `${pageUrl}#profile`,
      url: pageUrl,
      name: data.heading,
      ...(author.bio ? { description: author.bio } : {}),
      inLanguage: "vi-VN",
      mainEntity: { "@id": personId },
    },
    person,
  ];
  const breadcrumb = breadcrumbNode(data.breadcrumbs, siteUrl, pageUrl);
  if (breadcrumb) graph.push(breadcrumb);

  return { "@context": "https://schema.org", "@graph": graph };
}

/** Điều phối theo loại trang; trang chưa đủ điều kiện index trả `null`. */
export function buildTaxonomyJsonLd(
  input: TaxonomyJsonLdInput<TaxonomyPageData>,
): TaxonomyJsonLdGraph | null {
  if (input.data.kind === "author") {
    return buildAuthorProfileJsonLd({ siteUrl: input.siteUrl, data: input.data });
  }
  return buildCollectionPageJsonLd({ siteUrl: input.siteUrl, data: input.data });
}
