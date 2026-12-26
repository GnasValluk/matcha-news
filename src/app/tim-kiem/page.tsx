import type { Metadata } from "next";
import { getCurrentDate } from "@/lib/date";
import { getClientEnv } from "@/lib/env";
import { siteIsIndexable } from "@/lib/site-indexing";
import { buildSearchMetadata, searchCategoryName } from "@/features/search/metadata";
import { parseSearchPageParams } from "@/features/search/params";
import { getSearchTrendingSuggestions, searchPublishedPosts } from "@/features/search/queries";
import { SearchPageView } from "@/features/search/search-page";

/** Trang tìm kiếm luôn render động theo `?q=&category=` (noindex, follow ở production). */
export const dynamic = "force-dynamic";

type SearchPageSearchParams = Record<string, string | string[] | undefined>;

interface SearchRouteProps {
  searchParams: Promise<SearchPageSearchParams>;
}

export async function generateMetadata({ searchParams }: SearchRouteProps): Promise<Metadata> {
  const params = parseSearchPageParams(await searchParams);
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return buildSearchMetadata({
    q: params.q,
    category: params.category,
    siteUrl: NEXT_PUBLIC_SITE_URL,
    siteIndexable: siteIsIndexable(),
  });
}

export default async function SearchPage({ searchParams }: SearchRouteProps) {
  const params = parseSearchPageParams(await searchParams);
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  const hasSearched = params.q.length > 0;
  const result = hasSearched
    ? await searchPublishedPosts({
        q: params.q,
        category: params.category ?? null,
        limit: params.limit,
        offset: params.offset,
      })
    : { items: [], nextCursor: null, total: 0 };
  const trending = await getSearchTrendingSuggestions();

  return (
    <SearchPageView
      data={{
        query: params.q,
        category: params.category ?? "",
        ...(searchCategoryName(params.category)
          ? { categoryName: searchCategoryName(params.category) }
          : {}),
        result,
        hasSearched,
        ...(params.cursor ? { cursor: params.cursor } : {}),
      }}
      siteUrl={NEXT_PUBLIC_SITE_URL}
      trending={trending}
      today={getCurrentDate()}
    />
  );
}
