/**
 * URL + metadata OG image dùng chung cho trang bài viết và taxonomy (P2-11).
 * URL động luôn kèm phiên bản nội dung (`?v=`) để cache immutable an toàn.
 */
import type { TaxonomyPageData } from "@/features/taxonomy/types";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { normalizeSiteOrigin } from "@/lib/seo/url";
import {
  OG_HEIGHT,
  OG_WIDTH,
  ogArticleVersion,
  ogAuthorVersion,
  ogCategoryVersion,
} from "./model";
import { OG_ROUTE_PATHS } from "./types";

export interface OgImageMeta {
  url: string;
  width: number;
  height: number;
  alt: string;
  type: "image/png";
}

function absolutePath(siteUrl: string, path: string): string {
  return `${normalizeSiteOrigin(siteUrl)}${path}`;
}

/** Ảnh OG tĩnh thương hiệu 1200×630 — fallback cho tag và các trang không có template động. */
export function buildStaticOgImageMeta(alt: string): OgImageMeta {
  return {
    url: BRAND_ASSETS.ogLogo,
    width: BRAND_DIMENSIONS.ogLogo.width,
    height: BRAND_DIMENSIONS.ogLogo.height,
    alt,
    type: "image/png",
  };
}

export function buildOgImageMeta(url: string, alt: string): OgImageMeta {
  return { url, width: OG_WIDTH, height: OG_HEIGHT, alt, type: "image/png" };
}

export function buildArticleOgImageUrl(
  siteUrl: string,
  slug: string,
  contentVersion: number,
): string {
  const version = ogArticleVersion({ contentVersion });
  const path = `/api/og/${OG_ROUTE_PATHS.article}/${encodeURIComponent(slug)}?v=${version}`;
  return absolutePath(siteUrl, path);
}

export function buildArticleOgImageMeta(
  siteUrl: string,
  article: { slug: string; contentVersion: number },
  alt: string,
): OgImageMeta {
  return buildOgImageMeta(
    buildArticleOgImageUrl(siteUrl, article.slug, article.contentVersion),
    alt,
  );
}

export function buildTaxonomyOgImageUrl(
  siteUrl: string,
  data: TaxonomyPageData,
): string | null {
  if (data.kind === "category") {
    const version = ogCategoryVersion({
      slug: data.category.slug,
      name: data.category.name,
      description: data.category.description,
    });
    return absolutePath(
      siteUrl,
      `/api/og/${OG_ROUTE_PATHS.category}/${encodeURIComponent(data.category.slug)}?v=${version}`,
    );
  }
  if (data.kind === "author") {
    const version = ogAuthorVersion({
      slug: data.author.slug,
      displayName: data.author.name,
      bio: data.author.bio ?? "",
      expertise: data.author.expertise,
    });
    return absolutePath(
      siteUrl,
      `/api/og/${OG_ROUTE_PATHS.author}/${encodeURIComponent(data.author.slug)}?v=${version}`,
    );
  }
  return null;
}

/** Category/tác giả dùng template động; tag mỏng dùng ảnh OG tĩnh thương hiệu. */
export function buildTaxonomyOgImageMeta(
  siteUrl: string,
  data: TaxonomyPageData,
  alt: string,
): OgImageMeta {
  const dynamicUrl = buildTaxonomyOgImageUrl(siteUrl, data);
  if (dynamicUrl) return buildOgImageMeta(dynamicUrl, alt);
  return buildStaticOgImageMeta(alt);
}
