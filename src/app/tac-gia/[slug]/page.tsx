import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getClientEnv } from "@/lib/env";
import { siteIsIndexable } from "@/lib/site-indexing";
import { buildTaxonomyMetadata, buildTaxonomyNotFoundMetadata } from "@/features/taxonomy/metadata";
import { getAuthorPage, getAuthorSlugs } from "@/features/taxonomy/queries";
import { TaxonomyPageView } from "@/features/taxonomy/taxonomy-page";

/**
 * ISR fallback 300s (docs/03-ARCHITECTURE.md §5.1); tag `author:{slug}`, `posts`, `sitemap`.
 * Trang 1 không đọc tham số truy vấn; `?page=N` (N ≥ 2) được proxy rewrite nội bộ.
 */
export const revalidate = 300;

interface AuthorRouteProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const slugs = await getAuthorSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: AuthorRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getAuthorPage(slug);
  if (!data) return buildTaxonomyNotFoundMetadata("author");
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return buildTaxonomyMetadata({
    data,
    siteUrl: NEXT_PUBLIC_SITE_URL,
    siteIndexable: siteIsIndexable(),
  });
}

export default async function AuthorPage({ params }: AuthorRouteProps) {
  const { slug } = await params;
  const data = await getAuthorPage(slug);
  if (!data) notFound();
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return <TaxonomyPageView data={data} siteUrl={NEXT_PUBLIC_SITE_URL} />;
}
