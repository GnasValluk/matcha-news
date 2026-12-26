/**
 * View `/xu-huong` (server component thuần, nhận `TrendingPageData` đã map).
 * Bố cục theo docs/02-DESIGN-SYSTEM.md §12 (Trending page) & docs/04 §7.5:
 * - Desktop 12 cột: danh sách xu hướng 8 cột | cột 4 sticky giải thích tiêu chí
 *   "Bảng này được tính thế nào?"; tablet/mobile một cột, ghi chú xuống dưới.
 * - `TrendingList`: 3 tab 24 giờ / 7 ngày / 30 ngày, thời điểm cập nhật, tách
 *   "Biên tập chọn"; chưa đủ tín hiệu → ghi chú fallback minh bạch, rỗng →
 *   EmptyState Matchi `search-empty`. Không tự động làm mới để thứ hạng đứng yên.
 * - Tách khỏi `page.tsx` để test SSR không cần DB/Next cache.
 */
import { Breadcrumb } from "@/components/editorial/breadcrumb";
import { Footer } from "@/components/editorial/footer";
import { Masthead } from "@/components/editorial/masthead";
import { NewsletterForm } from "@/components/editorial/newsletter-form";
import {
  TrendingList,
  type TrendingEditorialPick,
  type TrendingItem,
  type TrendingRange,
} from "@/components/editorial/trending-list";
import { JsonLd } from "@/components/seo/json-ld";
import { buildTrendingJsonLd } from "@/features/seo/trending-jsonld";
import { getCurrentDate } from "@/lib/date";
import { cn } from "@/components/ui/cn";
import { selectPrimaryTrendingItems, selectTrendingUpdatedAt, TRENDING_PAGE_TITLE } from "./model";
import type { TrendingPageData, TrendingRankedCard, TrendingRangeData } from "./types";
import type { TrendingWindow } from "./score";

const CONTAINER = "mx-auto w-full max-w-[var(--container)] px-5 md:px-8 xl:px-6";

export interface TrendingPageViewProps {
  data: TrendingPageData;
  siteUrl: string;
  /** Ngày hiển thị trên masthead — server truyền để test ổn định. */
  today?: Date | string;
}

function toTrendingItems(items: readonly TrendingRankedCard[]): TrendingItem[] {
  return items.map((item) => ({
    id: item.id,
    title: item.title,
    href: item.href,
    category: item.category.name,
    categoryHref: item.category.href,
    author: item.author,
    publishedAt: item.publishedAt,
    readingMinutes: item.readingMinutes,
    delta: item.delta,
  }));
}

function toRanges(
  ranges: Readonly<Record<TrendingWindow, TrendingRangeData>>,
): Record<TrendingRange, TrendingItem[]> {
  return {
    "24h": toTrendingItems(ranges["24h"].items),
    "7d": toTrendingItems(ranges["7d"].items),
    "30d": toTrendingItems(ranges["30d"].items),
  };
}

function toEditorialPicks(picks: TrendingPageData["editorialPicks"]): TrendingEditorialPick[] {
  return picks.map((pick) => ({
    title: pick.title,
    href: pick.href,
    reason: pick.reason,
    category: pick.category,
    categoryHref: pick.categoryHref,
  }));
}

export function TrendingPageView({ data, siteUrl, today }: TrendingPageViewProps) {
  const mastheadDate = today ?? getCurrentDate();
  const primaryItems = selectPrimaryTrendingItems(data);
  const updatedAt = selectTrendingUpdatedAt(data);
  const ranges = toRanges(data.ranges);
  const editorialPicks = toEditorialPicks(data.editorialPicks);
  const searchTrending = primaryItems.slice(0, 5).map((item) => ({
    title: item.title,
    href: item.href,
    hint: `${item.category.name} · ${item.readingMinutes} phút đọc`,
  }));
  const jsonLd = buildTrendingJsonLd({ siteUrl, data });
  const showFallbackNote = !data.hasLiveRanking && primaryItems.length > 0;

  const breadcrumbs = [{ label: "Trang chủ", href: "/" }, { label: "Xu hướng" }];

  return (
    <>
      <Masthead
        activeHref="/xu-huong"
        date={mastheadDate}
        searchTrending={searchTrending.length > 0 ? searchTrending : undefined}
      />

      <main id="main-content" className="bg-page text-ink">
        <div className={CONTAINER}>
          <Breadcrumb
            items={breadcrumbs}
            siteUrl={siteUrl}
            includeJsonLd={false}
            className="pt-5 pb-1 md:pt-7"
          />

          <header className="mt-5 border-b border-line pb-7 md:pb-9">
            <p className="font-sans text-label text-hojicha uppercase">Xu hướng</p>
            <h1 className="mt-2 font-heading text-display-lg text-ink">{TRENDING_PAGE_TITLE}</h1>
            <p className="mt-4 max-w-[62ch] font-prose text-dek text-muted">
              Những bài đang được độc giả đọc và chia sẻ nhiều nhất trong khung thời gian bạn chọn.
              Xếp hạng chỉ dùng tín hiệu ẩn danh, không bán vị trí; khi chưa đủ dữ liệu, tòa soạn
              dùng danh sách Biên tập chọn thay vì một bảng xếp hạng trống.
            </p>
          </header>

          {showFallbackNote ? (
            <p
              role="note"
              className="mt-6 rounded-[var(--radius-sm)] border border-line bg-sunk px-4 py-3 font-sans text-caption text-muted"
            >
              <span className="font-medium text-ink">Biên tập chọn:</span> chưa đủ tín hiệu ẩn danh
              để xếp hạng tự động, nên bảng đang tạm dùng danh sách do tòa soạn chọn tay. Bảng xếp
              hạng tự động sẽ hoạt động khi có đủ dữ liệu đọc.
            </p>
          ) : null}

          <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-8 xl:gap-10">
            <section aria-labelledby="trending-ranking-title" className="min-w-0 lg:col-span-8">
              <h2 id="trending-ranking-title" className="sr-only">
                Bảng xếp hạng theo khung thời gian
              </h2>
              <TrendingList
                ranges={ranges}
                defaultRange="24h"
                editorialPicks={editorialPicks.length > 0 ? editorialPicks : undefined}
                updatedAt={updatedAt}
                headingLevel="h3"
              />
            </section>

            <aside
              aria-labelledby="trending-method-title"
              className="min-w-0 lg:sticky lg:top-28 lg:col-span-4"
            >
              <section className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-6">
                <p className="font-sans text-label text-hojicha uppercase">Tiêu chí</p>
                <h2 id="trending-method-title" className="mt-2 font-heading text-h3 text-ink">
                  Bảng này được tính thế nào?
                </h2>
                <p className="mt-3 font-prose text-body text-muted">
                  Dựa trên lượt đọc duy nhất, tỷ lệ đọc trọn vẹn, lượt chia sẻ và độ mới của bài.
                  Chúng tôi không bán vị trí. Mục “Biên tập chọn” do tòa soạn chủ động chọn và tách
                  riêng.
                </p>
                <ul className="mt-4 list-disc space-y-2 pl-5 font-sans text-caption text-muted">
                  <li>
                    Chỉ tính lượt đọc và chia sẻ ẩn danh trong khung giờ, đã lọc trùng và loại bot.
                  </li>
                  <li>
                    Bài mới cần đủ ngưỡng tín hiệu mới vào bảng; chưa đủ thì tòa soạn dùng danh sách
                    Biên tập chọn.
                  </li>
                  <li>Trang không tự làm mới khi bạn đang đọc để thứ hạng không nhảy trước mắt.</li>
                </ul>
                {!data.dataAvailable ? (
                  <p className="mt-4 border-t border-line pt-3 font-sans text-caption text-muted">
                    Dữ liệu xu hướng đang được tải lại. Bạn ghé lại sau ít phút nhé.
                  </p>
                ) : null}
              </section>
            </aside>
          </div>
        </div>

        <div
          id="ban-tin"
          className={cn(CONTAINER, "mt-12 border-t border-line py-12 md:mt-16 md:py-16")}
        >
          <NewsletterForm headingLevel="h2" />
        </div>
      </main>

      <Footer />
      {jsonLd ? <JsonLd data={jsonLd} /> : null}
    </>
  );
}
