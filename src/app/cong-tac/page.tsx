import type { Metadata } from "next";
import { getAuthenticatedUser } from "@/features/auth/session";
import { ContributorPageView } from "@/features/contributors/contributor-page-view";
import { buildContributorPageMetadata } from "@/features/contributors/metadata";
import { getPublicContributorPageData } from "@/features/contributors/queries";
import { getClientEnv } from "@/lib/env";
import { siteIsIndexable } from "@/lib/site-indexing";

/**
 * Cổng cộng tác viên công khai (P3-08) — render động vì phụ thuộc phiên đăng
 * nhập và cờ `contributions.mode` đọc DB mỗi request (bật/tắt không cần deploy).
 */
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return buildContributorPageMetadata({
    siteUrl: NEXT_PUBLIC_SITE_URL,
    siteIndexable: siteIsIndexable(),
  });
}

export default async function ContributorPage() {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  const user = await getAuthenticatedUser();
  const data = await getPublicContributorPageData(user);
  return <ContributorPageView data={data} siteUrl={NEXT_PUBLIC_SITE_URL} />;
}
