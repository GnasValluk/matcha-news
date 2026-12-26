import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getClientEnv } from "@/lib/env";
import { parsePositiveInt } from "@/lib/pagination";
import { siteIsIndexable } from "@/lib/site-indexing";
import { buildTaxonomyMetadata, buildTaxonomyNotFoundMetadata } from "@/features/taxonomy/metadata";
import { getAuthorPage } from "@/features/taxonomy/queries";
import { TaxonomyPageView } from "@/features/taxonomy/taxonomy-page";

/**
 * Route nội bộ cho `?page=N` (N ≥ 2) do `src/proxy.ts` rewrite; URL hiển thị và
 * canonical vẫn là `/tac-gia/{slug}?page=N` (self-canonical, ISR 300s).
 */
export const revalidate = 300;
export const dynamicParams = true;

interface PagedAuthorRouteProps {
  params: Promise<{ slug: string; page: string }>;
}

function parsePage(value: string): number | null {
  const page = parsePositiveInt(value);
  return page !== null && page >= 2 ? page : null;
}

export async function generateMetadata({ params }: PagedAuthorRouteProps): Promise<Metadata> {
  const { slug, page } = await params;
  const requested = parsePage(page);
  if (requested === null) return buildTaxonomyNotFoundMetadata("author");
  const data = await getAuthorPage(slug, requested);
  if (!data) return buildTaxonomyNotFoundMetadata("author");
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return buildTaxonomyMetadata({
    data,
    siteUrl: NEXT_PUBLIC_SITE_URL,
    siteIndexable: siteIsIndexable(),
  });
}

export default async function PagedAuthorPage({ params }: PagedAuthorRouteProps) {
  const { slug, page } = await params;
  const requested = parsePage(page);
  if (requested === null) notFound();
  const data = await getAuthorPage(slug, requested);
  if (!data) notFound();
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return <TaxonomyPageView data={data} siteUrl={NEXT_PUBLIC_SITE_URL} />;
}
