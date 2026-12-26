/**
 * View trang chủ (server component thuần, nhận `HomePageData` đã map).
 * Bố cục theo docs/02-DESIGN-SYSTEM.md §12:
 * - Desktop 12 cột: feature 7 cột (ảnh + tiêu đề lớn) | cột 5 Matchi + "Matcha chọn" + trending top 3.
 * - Tablet: feature full width, cột phụ xuống dưới.
 * - Mobile: một cột, feature đảo thứ tự tiêu đề → ảnh → dek → meta (CSS .feature-stacked).
 * Tách khỏi `page.tsx` để test SSR không cần DB/Next cache.
 */
import Image from "next/image";
import NextLink from "next/link";
import { ArticleCard } from "@/components/editorial/article-card";
import { Footer } from "@/components/editorial/footer";
import { Masthead } from "@/components/editorial/masthead";
import { NewsletterForm } from "@/components/editorial/newsletter-form";
import { SectionHeading } from "@/components/editorial/section-heading";
import { TrendingList, type TrendingItem } from "@/components/editorial/trending-list";
import { JsonLd } from "@/components/seo/json-ld";
import { cn } from "@/components/ui/cn";
import { IconArrowRight } from "@/components/ui/icons";
import { Link } from "@/components/ui/link";
import { EmptyState } from "@/components/ui/empty-state";
import type { HomeCardPost, HomePageData } from "@/features/home/types";
import { HOME_HERO_TRENDING_LIMIT } from "@/features/home/model";
import { buildHomeJsonLd } from "@/features/seo/home-jsonld";
import { getCurrentDate } from "@/lib/date";
import { MASCOT_ASSETS, MASCOT_DIMENSIONS, MASCOT_SCENES } from "@/lib/mascot";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

const HERO_SCENE = MASCOT_SCENES.find((scene) => scene.id === "hero-peek");
const CONTAINER = "mx-auto w-full max-w-[var(--container)] px-4 md:px-8 xl:px-6";

export interface HomePageViewProps {
  data: HomePageData;
  siteUrl: string;
}

function toTrendingItems(posts: readonly HomeCardPost[]): TrendingItem[] {
  return posts.map((post) => ({
    id: post.id,
    title: post.title,
    href: post.href,
    category: post.category.name,
    categoryHref: post.category.href,
    author: post.author,
    publishedAt: post.publishedAt,
    readingMinutes: post.readingMinutes,
    ...(post.delta !== undefined ? { delta: post.delta } : {}),
  }));
}

function featuredForJsonLd(data: HomePageData): { title: string; href: string }[] {
  const items: HomeCardPost[] = [];
  const seen = new Set<string>();
  for (const post of [data.hero, ...data.editorialPicks, ...data.latest]) {
    if (!post || seen.has(post.id)) continue;
    seen.add(post.id);
    items.push(post);
    if (items.length >= 5) break;
  }
  return items.map((post) => ({ title: post.title, href: post.href }));
}

export function HomePageView({ data, siteUrl }: HomePageViewProps) {
  const heroTrending = data.trending.ranges["7d"].slice(0, HOME_HERO_TRENDING_LIMIT);
  const searchTrending = data.trending.ranges["7d"].slice(0, 5).map((post) => ({
    title: post.title,
    href: post.href,
    hint: `${post.category.name} · ${post.readingMinutes} phút đọc`,
  }));
  const jsonLd = buildHomeJsonLd({ siteUrl, featured: featuredForJsonLd(data) });
  const today = getCurrentDate();
  const ranges = {
    "24h": toTrendingItems(data.trending.ranges["24h"]),
    "7d": toTrendingItems(data.trending.ranges["7d"]),
    "30d": toTrendingItems(data.trending.ranges["30d"]),
  };

  return (
    <>
      <Masthead
        activeHref="/"
        date={today}
        searchTrending={searchTrending.length > 0 ? searchTrending : undefined}
      />

      <main id="main-content" className="bg-page text-ink">
        <h1 className="sr-only">
          {SITE_NAME} — {SITE_TAGLINE}
        </h1>

        {/* Hero: feature 7 cột + cột 5 Matchi / Matcha chọn / trending top 3 */}
        <section
          aria-label="Bài nổi bật"
          className={cn(CONTAINER, "pt-8 pb-12 md:pt-12 md:pb-16 lg:pb-20")}
        >
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-8 xl:gap-10">
            <div className="min-w-0 lg:col-span-7">
              {data.hero ? (
                <ArticleCard
                  variant="feature"
                  featureLayout="stacked"
                  priority
                  headingLevel="h2"
                  title={data.hero.title}
                  href={data.hero.href}
                  excerpt={data.hero.excerpt}
                  category={data.hero.category}
                  author={data.hero.author}
                  publishedAt={data.hero.publishedAt}
                  readingMinutes={data.hero.readingMinutes}
                  image={data.hero.image}
                />
              ) : (
                <EmptyState
                  scene="hero-peek"
                  headingLevel="h2"
                  title="Matchi đang ủ những bài đầu tiên"
                  description="Tòa soạn đang chuẩn bị số đầu tiên. Trong lúc chờ trà chín, bạn có thể đọc về cách bọn mình làm việc."
                  action={
                    <Link href="/gioi-thieu" variant="inline" className="text-ui font-medium">
                      Tìm hiểu về Matcha @ News
                    </Link>
                  }
                  className="max-w-none py-6"
                />
              )}
            </div>

            <aside
              aria-label="Matchi, Matcha chọn và bài đang được nhắc nhiều"
              className="flex min-w-0 flex-col gap-8 lg:col-span-5"
            >
              {data.hero && HERO_SCENE ? (
                <figure className="mx-auto w-full max-w-xs sm:max-w-sm lg:max-w-none">
                  <Image
                    src={MASCOT_ASSETS.sceneHeroPeek}
                    alt={HERO_SCENE.alt}
                    width={MASCOT_DIMENSIONS.scene.width}
                    height={MASCOT_DIMENSIONS.scene.height}
                    unoptimized
                    className="h-auto w-full"
                  />
                </figure>
              ) : null}

              {data.editorialPicks.length > 0 ? (
                <section id="matcha-chon" aria-labelledby="matcha-chon-title">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-3">
                    <h2 id="matcha-chon-title" className="font-heading text-h3 text-ink">
                      Matcha chọn
                    </h2>
                    <p className="font-sans text-caption text-muted">
                      Tòa soạn chọn tay — tách khỏi thứ hạng tự động
                    </p>
                  </div>
                  <div className="mt-5 space-y-5">
                    {data.editorialPicks.map((post) => (
                      <ArticleCard
                        key={post.id}
                        variant="note"
                        headingLevel="h3"
                        title={post.title}
                        href={post.href}
                        category={post.category}
                        author={post.author}
                        publishedAt={post.publishedAt}
                        readingMinutes={post.readingMinutes}
                        editorialReason={post.editorialReason}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {heroTrending.length > 0 ? (
                <section aria-labelledby="hero-trending-title">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-3">
                    <h2 id="hero-trending-title" className="font-heading text-h3 text-ink">
                      Đang được nhắc nhiều tuần này
                    </h2>
                    <p className="font-sans text-caption text-muted">
                      {data.trending.isFallback ? "Biên tập chọn · top 3" : "Khung 7 ngày · top 3"}
                    </p>
                  </div>
                  <ol className="divide-y divide-line">
                    {heroTrending.map((post, index) => (
                      <li key={post.id}>
                        <ArticleCard
                          variant="rank"
                          rank={index + 1}
                          rankDelta={post.delta}
                          headingLevel="h3"
                          title={post.title}
                          href={post.href}
                          category={post.category}
                          author={post.author}
                          publishedAt={post.publishedAt}
                          readingMinutes={post.readingMinutes}
                          className="py-3"
                        />
                      </li>
                    ))}
                  </ol>
                  <Link
                    href="/xu-huong"
                    variant="inline"
                    className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-ui font-medium"
                  >
                    Xem bảng xu hướng đầy đủ
                    <IconArrowRight size={18} aria-hidden="true" />
                  </Link>
                </section>
              ) : null}
            </aside>
          </div>
        </section>

        {/* Đang được nhắc nhiều: top 5, fallback biên tập minh bạch */}
        <section
          id="dang-duoc-nhac-nhieu"
          aria-labelledby="trending-heading"
          className={cn(CONTAINER, "border-t border-line py-12 md:py-16")}
        >
          <SectionHeading
            eyebrow="Xu hướng"
            title="Đang được nhắc nhiều"
            description="Năm bài đang được đọc và chia sẻ nhiều nhất trong khung thời gian bạn chọn. Xếp hạng chỉ dùng tín hiệu ẩn danh, đã lọc trùng và loại bot; không bán vị trí."
            href="/xu-huong"
            linkLabel="Xem toàn bộ xu hướng"
            id="trending-heading"
          />
          {data.trending.isFallback ? (
            <p
              role="note"
              className="mt-5 rounded-[var(--radius-sm)] border border-line bg-sunk px-4 py-3 font-sans text-caption text-muted"
            >
              <span className="font-medium text-ink">Biên tập chọn:</span> chưa đủ tín hiệu ẩn danh
              để xếp hạng tự động, nên bảng đang tạm dùng danh sách do tòa soạn chọn tay. Cùng một
              danh sách tạm hiển thị cho cả ba khung giờ cho tới khi có đủ lượt đọc.
            </p>
          ) : null}
          <TrendingList
            ranges={ranges}
            defaultRange="7d"
            updatedAt={data.trending.updatedAt}
            headingLevel="h3"
            className="mt-6"
          />
        </section>

        {/* Bài mới */}
        <section
          id="bai-moi"
          aria-labelledby="latest-heading"
          className={cn(CONTAINER, "border-t border-line py-12 md:py-16")}
        >
          <SectionHeading
            eyebrow="Mới lên kệ"
            title="Bài mới"
            description="Những bài vừa được ủ xong — đọc chậm, không vội, nhưng đáng để mở ngay."
            id="latest-heading"
          />
          {data.latest.length > 0 ? (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {data.latest.map((post) => (
                <ArticleCard
                  key={post.id}
                  variant="sheet"
                  headingLevel="h3"
                  title={post.title}
                  href={post.href}
                  excerpt={post.excerpt}
                  category={post.category}
                  author={post.author}
                  publishedAt={post.publishedAt}
                  readingMinutes={post.readingMinutes}
                  image={post.image}
                />
              ))}
            </div>
          ) : (
            <p className="mt-8 font-sans text-ui text-muted">
              Chưa có bài mới nào khác trong lúc này. Matchi sẽ mang thêm bài lên kệ sớm nhé.
            </p>
          )}
        </section>

        {/* Chủ đề: 5 trụ cột */}
        <section
          id="chu-de"
          aria-labelledby="topics-heading"
          className={cn(CONTAINER, "border-t border-line py-12 md:py-16")}
        >
          <SectionHeading
            eyebrow="Chủ đề"
            title="Năm trụ cột"
            description="Thời cuộc, Văn hoá – Nghệ thuật, Công nghệ, Đời sống và Góc nhìn — mỗi chuyên mục một nhịp đọc riêng."
            id="topics-heading"
          />
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {data.topics.map((topic) => (
              <li key={topic.slug} className="min-w-0">
                <NextLink
                  href={topic.href}
                  className="editorial-card editorial-card--lift group flex h-full flex-col rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)]"
                >
                  <Image
                    src={topic.spot.src}
                    alt={topic.spot.alt}
                    width={96}
                    height={96}
                    unoptimized
                    className="h-16 w-16"
                  />
                  <h3 className="mt-3 font-heading text-h4 text-ink">
                    <span className="brush-underline">{topic.name}</span>
                  </h3>
                  <p className="mt-1.5 line-clamp-4 font-prose text-body text-muted">
                    {topic.description}
                  </p>
                  <span className="mt-auto pt-4 font-sans text-caption text-muted">
                    {topic.postCount > 0 ? `${topic.postCount} bài` : "Đang ủ bài"}
                  </span>
                </NextLink>
              </li>
            ))}
          </ul>
        </section>

        {/* Bản tin */}
        <div id="ban-tin" className={cn(CONTAINER, "border-t border-line py-12 md:py-16")}>
          <NewsletterForm headingLevel="h2" />
        </div>
      </main>

      <Footer />
      <JsonLd data={jsonLd} />
    </>
  );
}
