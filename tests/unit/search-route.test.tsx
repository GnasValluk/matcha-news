import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Metadata } from "next";

const state = vi.hoisted(() => ({
  siteEnv: "production" as "production" | "staging" | "development",
  searchCalls: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/lib/env", () => ({
  getClientEnv: () => ({
    NEXT_PUBLIC_SITE_URL: "https://matchanews.example/",
    NEXT_PUBLIC_SITE_ENV: state.siteEnv,
  }),
}));

vi.mock("@/features/search/queries", () => ({
  searchPublishedPosts: async (input: Record<string, unknown>) => {
    state.searchCalls.push(input);
    return {
      items: [
        {
          id: "post-matcha",
          slug: "ba-phut-cho-mot-tach-matcha",
          title: "Ba phút cho một tách matcha",
          excerpt: "Nghi thức nhỏ buổi sáng",
          href: "/bai-viet/ba-phut-cho-mot-tach-matcha",
          category: { slug: "doi-song", name: "Đời sống", href: "/chu-de/doi-song" },
          publishedAt: "2026-12-20T01:00:00.000Z",
          readingMinutes: 2,
        },
      ],
      nextCursor: null,
      total: 1,
    };
  },
  getSearchTrendingSuggestions: async () => [
    { title: "Bài đang được tìm", href: "/bai-viet/ba-phut-cho-mot-tach-matcha", hint: "Đời sống" },
  ],
}));

import SearchPage, { generateMetadata, dynamic } from "@/app/tim-kiem/page";

describe("/tim-kiem route — dynamic SSR & noindex metadata (P2-07)", () => {
  afterEach(() => {
    state.searchCalls = [];
    state.siteEnv = "production";
  });

  it("parses q/category/cursor, queries published search and renders noindex,follow metadata on production", async () => {
    expect(dynamic).toBe("force-dynamic");
    const searchParams = Promise.resolve({
      q: "machta",
      category: "doi-song",
      cursor: Buffer.from("v1:20").toString("base64url"),
    });
    const metadata: Metadata = await generateMetadata({ searchParams });
    expect(metadata.title).toBe("Tìm kiếm “machta” trong Đời sống");
    expect(metadata.alternates?.canonical).toBe(
      "https://matchanews.example/tim-kiem?q=machta&category=doi-song",
    );
    expect(metadata.robots).toMatchObject({ index: false, follow: true });

    const element = await SearchPage({ searchParams });
    expect(state.searchCalls).toEqual([
      { q: "machta", category: "doi-song", limit: 20, offset: 20 },
    ]);
    const html = renderToStaticMarkup(element);
    expect(html).toContain("Kết quả cho “machta”");
    expect(html).toContain("Ba phút cho một tách matcha");
    expect(html).toContain("Tìm thấy 1 bài viết trong chuyên mục Đời sống.");
    expect(html).not.toContain("application/ld+json");
  });

  it("does not hit search on empty q and emits noindex,nofollow outside production", async () => {
    state.siteEnv = "development";
    const searchParams = Promise.resolve({});
    const metadata: Metadata = await generateMetadata({ searchParams });
    expect(metadata.title).toBe("Tìm kiếm bài viết");
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(metadata.alternates?.canonical).toBe("https://matchanews.example/tim-kiem");

    const html = renderToStaticMarkup(await SearchPage({ searchParams }));
    expect(state.searchCalls).toEqual([]);
    expect(html).toContain("Bắt đầu từ một từ khoá");
    expect(html).toContain("Hoặc ghé theo chuyên mục");
    expect(html).not.toContain("application/ld+json");
  });
});
