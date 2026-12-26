import type { Metadata } from "next";
import { buildStaticPageMetadata } from "@/features/static-pages/metadata";
import { buildStaticPageData } from "@/features/static-pages/model";
import { StaticPageView } from "@/features/static-pages/static-page-view";
import { getClientEnv } from "@/lib/env";
import { siteIsIndexable } from "@/lib/site-indexing";

/** ISR 3600s cho trang tĩnh biên tập (docs/03-ARCHITECTURE.md bảng routes). */
export const revalidate = 3600;

export function generateMetadata(): Metadata {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return buildStaticPageMetadata({
    pageId: "nguyen-tac-bien-tap",
    siteUrl: NEXT_PUBLIC_SITE_URL,
    siteIndexable: siteIsIndexable(),
  });
}

export default function NguyenTacBienTapPage() {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return (
    <StaticPageView
      data={buildStaticPageData("nguyen-tac-bien-tap")}
      siteUrl={NEXT_PUBLIC_SITE_URL}
    />
  );
}
