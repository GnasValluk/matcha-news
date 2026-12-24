import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getArticleBySlug, getPublishedArticleSlugs } from "@/features/article/queries";
import { ArticlePageView } from "@/features/article/article-page";
import { getArticleRobots } from "@/features/article/model";
import { getClientEnv } from "@/lib/env";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { toSiteIsoString } from "@/lib/date";
import { SITE_NAME, siteIsIndexable } from "@/lib/site";

/** ISR fallback 300s (docs/03-ARCHITECTURE.md §5.1); tag `posts`, `sitemap`, `post:{id}` nằm trong loader. */
export const revalidate = 300;

interface ArticleRouteProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const slugs = await getPublishedArticleSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: ArticleRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getArticleBySlug(slug);
  const article = result?.article;
  if (!article) {
    return {
      title: "Không tìm thấy bài viết",
      robots: { index: false, follow: false },
    };
  }

  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  const title = article.seoTitle || article.title;
  const description = article.seoDescription || article.dek || article.excerpt;
  const robots = getArticleRobots({
    articleNoindex: article.noindex,
    siteIndexable: siteIsIndexable(),
  });

  const ogSource =
    article.og ??
    (article.cover && !article.cover.src.endsWith(".svg") ? article.cover : undefined);
  const ogImage = ogSource
    ? {
        url: ogSource.src,
        width: ogSource.width,
        height: ogSource.height,
        alt: ogSource.alt,
      }
    : {
        url: BRAND_ASSETS.ogLogo,
        width: BRAND_DIMENSIONS.ogLogo.width,
        height: BRAND_DIMENSIONS.ogLogo.height,
        alt: article.title,
      };
  const absoluteUrl = /^https?:\/\//i.test(article.canonicalUrl)
    ? article.canonicalUrl
    : `${NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "")}${article.href}`;

  return {
    title,
    description,
    alternates: { canonical: article.canonicalUrl },
    robots,
    openGraph: {
      type: "article",
      locale: "vi_VN",
      siteName: SITE_NAME,
      title,
      description,
      url: absoluteUrl,
      publishedTime: toSiteIsoString(article.publishedAt),
      modifiedTime: toSiteIsoString(article.updatedAt),
      authors: [article.author.name],
      section: article.category.name,
      ...(article.tags.length > 0 ? { tags: article.tags.map((tag) => tag.name) } : {}),
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: ogImage.url, alt: ogImage.alt }],
    },
  };
}

export default async function ArticlePage({ params }: ArticleRouteProps) {
  const { slug } = await params;
  const result = await getArticleBySlug(slug);
  if (!result?.article) notFound();
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return (
    <ArticlePageView
      article={result.article}
      related={result.related}
      siteUrl={NEXT_PUBLIC_SITE_URL}
    />
  );
}
