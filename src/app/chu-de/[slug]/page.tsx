import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getClientEnv } from "@/lib/env";
import { siteIsIndexable } from "@/lib/site-indexing";
import { buildTaxonomyMetadata, buildTaxonomyNotFoundMetadata } from "@/features/taxonomy/metadata";
import { getCategoryPage, getCategorySlugs } from "@/features/taxonomy/queries";
import { TaxonomyPageView } from "@/features/taxonomy/taxonomy-page";

/**
 * ISR fallback 300s (docs/03-ARCHITECTURE.md §5.1); tag `category:{slug}`, `posts`, `sitemap`.
 * Trang 1 không đọc tham số truy vấn để giữ route tĩnh; `?page=N` (N ≥ 2) được
 * `src/proxy.ts` rewrite nội bộ sang `/chu-de/[slug]/trang/[page]`.
 */
export const revalidate = 300;

interface CategoryRouteProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const slugs = await getCategorySlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: CategoryRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCategoryPage(slug);
  if (!data) return buildTaxonomyNotFoundMetadata("category");
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return buildTaxonomyMetadata({
    data,
    siteUrl: NEXT_PUBLIC_SITE_URL,
    siteIndexable: siteIsIndexable(),
  });
}

export default async function CategoryPage({ params }: CategoryRouteProps) {
  const { slug } = await params;
  const data = await getCategoryPage(slug);
  if (!data) notFound();
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return <TaxonomyPageView data={data} siteUrl={NEXT_PUBLIC_SITE_URL} />;
}
