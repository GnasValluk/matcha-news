import type { Metadata } from "next";
import { buildStaticPageMetadata } from "@/features/static-pages/metadata";
import { buildStaticPageData } from "@/features/static-pages/model";
import { getSiteContactSettings } from "@/features/static-pages/queries";
import { StaticPageView } from "@/features/static-pages/static-page-view";
import { getClientEnv } from "@/lib/env";
import { siteIsIndexable } from "@/lib/site-indexing";

/** ISR 3600s; email liên hệ đọc từ `site_settings` (tag `site-settings`, `pages`) → env. */
export const revalidate = 3600;

export function generateMetadata(): Metadata {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return buildStaticPageMetadata({
    pageId: "lien-he",
    siteUrl: NEXT_PUBLIC_SITE_URL,
    siteIndexable: siteIsIndexable(),
  });
}

export default async function LienHePage() {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  const { contactEmail } = await getSiteContactSettings();
  return (
    <StaticPageView
      data={buildStaticPageData("lien-he", { contactEmail })}
      siteUrl={NEXT_PUBLIC_SITE_URL}
    />
  );
}
