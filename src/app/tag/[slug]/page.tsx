import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getClientEnv } from "@/lib/env";
import { siteIsIndexable } from "@/lib/site-indexing";
import { buildTaxonomyMetadata, buildTaxonomyNotFoundMetadata } from "@/features/taxonomy/metadata";
import { getTagPage, getTagSlugs } from "@/features/taxonomy/queries";
import { TaxonomyPageView } from "@/features/taxonomy/taxonomy-page";

/**
 * ISR fallback 300s (docs/03-ARCHITECTURE.md §5.1); tag `tag:{slug}`, `posts`, `sitemap`.
 * Trang 1 không đọc tham số truy vấn; `?page=N` (N ≥ 2) được proxy rewrite nội bộ.
 */
export const revalidate = 300;

interface TagRouteProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const slugs = await getTagSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: TagRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getTagPage(slug);
  if (!data) return buildTaxonomyNotFoundMetadata("tag");
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return buildTaxonomyMetadata({
    data,
    siteUrl: NEXT_PUBLIC_SITE_URL,
    siteIndexable: siteIsIndexable(),
  });
}

export default async function TagPage({ params }: TagRouteProps) {
  const { slug } = await params;
  const data = await getTagPage(slug);
  if (!data) notFound();
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return <TaxonomyPageView data={data} siteUrl={NEXT_PUBLIC_SITE_URL} />;
}
