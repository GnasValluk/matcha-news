/**
 * JSON-LD trang bài viết (docs/04-SEO-TRENDING.md §3.1–3.2):
 * - Bài thời sự (`news`, `radar`): NewsArticle.
 * - Explainer/feature/opinion/evergreen: BlogPosting.
 * - Kèm Organization (publisher), WebSite, Person (author), ImageObject,
 *   BreadcrumbList và FAQPage CHỈ khi bài có Q&A thật đã hiển thị cho người đọc.
 * Mọi field rỗng bị bỏ; ngày dùng ISO 8601 offset +07:00; ảnh tuyệt đối ≥ 1200px.
 */
import type { ArticleDetail, ArticleType } from "@/features/article/types";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { toSiteIsoString } from "@/lib/date";
import { SITE_NAME } from "@/lib/site";

export interface ArticleJsonLdInput {
  siteUrl: string;
  article: ArticleDetail;
  breadcrumbs?: readonly { label: string; href?: string }[];
}

const MIN_IMAGE_WIDTH = 1200;

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

function absoluteUrl(siteUrl: string, href: string): string {
  if (/^https?:\/\//i.test(href)) return href;
  const base = trimTrailingSlash(siteUrl);
  return `${base}${href.startsWith("/") ? href : `/${href}`}`;
}

export function getArticleSchemaType(articleType: ArticleType): "NewsArticle" | "BlogPosting" {
  return articleType === "news" ? "NewsArticle" : "BlogPosting";
}

interface SchemaImage {
  url: string;
  width: number;
  height: number;
  alt: string;
  caption?: string;
  credit?: string;
}

function pickSchemaImage(article: ArticleDetail, origin: string): SchemaImage {
  const candidates = [article.og, article.cover].filter(
    (image): image is NonNullable<typeof image> => Boolean(image),
  );
  const chosen = candidates.find((image) => image.width >= MIN_IMAGE_WIDTH);
  if (chosen) {
    return {
      url: absoluteUrl(origin, chosen.src),
      width: chosen.width,
      height: chosen.height,
      alt: chosen.alt,
      ...(chosen.caption ? { caption: chosen.caption } : {}),
      ...(chosen.credit ? { credit: chosen.credit } : {}),
    };
  }
  return {
    url: absoluteUrl(origin, BRAND_ASSETS.ogLogo),
    width: BRAND_DIMENSIONS.ogLogo.width,
    height: BRAND_DIMENSIONS.ogLogo.height,
    alt: article.cover?.alt || article.title || SITE_NAME,
  };
}

export function buildArticleJsonLd(input: ArticleJsonLdInput): {
  "@context": "https://schema.org";
  "@graph": Record<string, unknown>[];
} {
  const { article } = input;
  const origin = trimTrailingSlash(input.siteUrl);
  const pageUrl = absoluteUrl(origin, article.href);
  const articleId = `${pageUrl}#article`;
  const breadcrumbId = `${pageUrl}#breadcrumb`;
  const imageId = `${pageUrl}#primaryimage`;
  const organizationId = `${origin}/#organization`;
  const websiteId = `${origin}/#website`;
  const authorUrl = absoluteUrl(origin, article.author.href);
  const personId = `${authorUrl}#person`;
  const logoUrl = absoluteUrl(origin, BRAND_ASSETS.socialAvatar512);
  const datePublished = toSiteIsoString(article.publishedAt);
  const dateModified = toSiteIsoString(article.updatedAt);

  const image = pickSchemaImage(article, origin);
  const description = article.seoDescription || article.dek || article.excerpt;
  const author = article.author;
  const person: Record<string, unknown> = {
    "@type": "Person",
    "@id": personId,
    name: author.name,
    url: authorUrl,
    ...(author.bio ? { description: author.bio } : {}),
    ...(author.avatar ? { image: absoluteUrl(origin, author.avatar.src) } : {}),
    ...(author.expertise.length > 0 ? { knowsAbout: [...author.expertise] } : {}),
    ...(author.socialLinks.length > 0
      ? { sameAs: author.socialLinks.map((link) => link.href) }
      : {}),
  };

  const articleNode: Record<string, unknown> = {
    "@type": getArticleSchemaType(article.articleType),
    "@id": articleId,
    headline: article.title,
    url: pageUrl,
    mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
    datePublished,
    dateModified,
    inLanguage: "vi-VN",
    articleSection: article.category.name,
    author: { "@id": personId },
    publisher: { "@id": organizationId },
    image: { "@id": imageId },
    isPartOf: { "@id": websiteId },
    ...(description ? { description } : {}),
    ...(article.keywords.length > 0 ? { keywords: article.keywords.join(", ") } : {}),
  };

  const imageNode: Record<string, unknown> = {
    "@type": "ImageObject",
    "@id": imageId,
    url: image.url,
    width: image.width,
    height: image.height,
    ...(image.caption ? { caption: image.caption } : {}),
    ...(image.credit ? { creditText: image.credit } : {}),
  };

  const breadcrumbItems = input.breadcrumbs ?? [];
  const breadcrumbNode: Record<string, unknown> | null =
    breadcrumbItems.length > 0
      ? {
          "@type": "BreadcrumbList",
          "@id": breadcrumbId,
          itemListElement: breadcrumbItems.map((item, index) => {
            const isLast = index === breadcrumbItems.length - 1;
            const href = item.href ?? (isLast ? article.href : undefined);
            return {
              "@type": "ListItem",
              position: index + 1,
              name: item.label,
              ...(href ? { item: absoluteUrl(origin, href) } : {}),
            };
          }),
        }
      : null;

  const graph: Record<string, unknown>[] = [
    {
      "@type": "Organization",
      "@id": organizationId,
      name: SITE_NAME,
      url: `${origin}/`,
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
      url: `${origin}/`,
      name: SITE_NAME,
      inLanguage: "vi-VN",
      publisher: { "@id": organizationId },
    },
    articleNode,
    person,
    imageNode,
  ];

  if (breadcrumbNode) graph.push(breadcrumbNode);

  if (article.faq.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: article.faq.map((entry) => ({
        "@type": "Question",
        name: entry.question,
        acceptedAnswer: { "@type": "Answer", text: entry.answer },
      })),
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}
