import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getArticleBySlug, getPublishedArticleSlugs } from "@/features/article/queries";
import { ArticlePageView } from "@/features/article/article-page";
import { getArticleRobots } from "@/features/article/model";
import { buildArticleOgImageMeta } from "@/features/og/metadata";
import { getClientEnv } from "@/lib/env";
import { toSiteIsoString } from "@/lib/date";
import { absoluteSeoUrl, isAbsoluteHttpUrl } from "@/lib/seo/url";
import { SITE_NAME } from "@/lib/site";
import { siteIsIndexable } from "@/lib/site-indexing";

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

  const ogImage = buildArticleOgImageMeta(NEXT_PUBLIC_SITE_URL, article, article.title);
  const absoluteUrl = isAbsoluteHttpUrl(article.canonicalUrl)
    ? article.canonicalUrl
    : absoluteSeoUrl(NEXT_PUBLIC_SITE_URL, article.canonicalUrl);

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
