import type { Metadata } from "next";
import { HomePageView } from "@/features/home/home-page";
import { getHomePageData } from "@/features/home/queries";
import { getClientEnv } from "@/lib/env";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/site";

/** ISR fallback 300s (docs/03-ARCHITECTURE.md §5.1); tag `home`, `posts`, `trending` nằm trong loader. */
export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} — ${SITE_TAGLINE}` },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const data = await getHomePageData();
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return <HomePageView data={data} siteUrl={NEXT_PUBLIC_SITE_URL} />;
}
