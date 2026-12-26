import type { Metadata } from "next";
import { buildTrendingMetadata } from "@/features/trending/metadata";
import { getTrendingPageData } from "@/features/trending/queries";
import { TrendingPageView } from "@/features/trending/trending-page";
import { getClientEnv } from "@/lib/env";
import { siteIsIndexable } from "@/lib/site-indexing";

/** ISR fallback 600s (docs/03-ARCHITECTURE.md bảng routes); tag `trending`, `posts` trong loader. */
export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return buildTrendingMetadata({
    siteUrl: NEXT_PUBLIC_SITE_URL,
    siteIndexable: siteIsIndexable(),
  });
}

export default async function TrendingPage() {
  const data = await getTrendingPageData();
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return <TrendingPageView data={data} siteUrl={NEXT_PUBLIC_SITE_URL} />;
}
