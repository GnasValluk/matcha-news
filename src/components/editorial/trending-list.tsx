import { cn } from "@/components/ui/cn";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime, toSiteIsoString } from "@/lib/date";
import { ArticleCard, type RankDelta } from "./article-card";

export type TrendingRange = "24h" | "7d" | "30d";

export const TRENDING_RANGES: readonly TrendingRange[] = ["24h", "7d", "30d"];

export const TRENDING_RANGE_LABELS: Readonly<Record<TrendingRange, string>> = {
  "24h": "24 giờ",
  "7d": "7 ngày",
  "30d": "30 ngày",
};

export const DEFAULT_TRENDING_NOTE =
  "Xếp hạng từ lượt đọc và chia sẻ ẩn danh trong khung giờ, đã lọc trùng và loại bot; không bán vị trí. Khi chưa đủ tín hiệu, danh sách biên tập được dùng thay.";

export interface TrendingItem {
  id?: string;
  title: string;
  href: string;
  category?: string;
  categoryHref?: string;
  author?: string;
  publishedAt?: Date | string;
  readingMinutes?: number;
  delta?: RankDelta;
}

export interface TrendingEditorialPick {
  title: string;
  href: string;
  reason?: string;
  category?: string;
  categoryHref?: string;
}

export interface TrendingListProps {
  ranges: Readonly<Record<TrendingRange, readonly TrendingItem[]>>;
  defaultRange?: TrendingRange;
  /** Mục "Biên tập chọn" — tách riêng khỏi thứ hạng tự động. */
  editorialPicks?: readonly TrendingEditorialPick[];
  /** ISO/Date lần cập nhật gần nhất; hiển thị giờ Việt Nam. */
  updatedAt?: Date | string;
  criteriaNote?: string;
  headingLevel?: "h3" | "h4";
  className?: string;
}

/**
 * Bảng xu hướng có tab 24 giờ / 7 ngày / 30 ngày, ghi rõ tiêu chí, thời điểm cập nhật
 * và tách riêng "Biên tập chọn". Không tự động làm mới để thứ hạng không nhảy trước mắt người đọc.
 */
export function TrendingList({
  ranges,
  defaultRange = "24h",
  editorialPicks,
  updatedAt,
  criteriaNote = DEFAULT_TRENDING_NOTE,
  headingLevel = "h3",
  className,
}: TrendingListProps) {
  const updatedLabel = updatedAt ? formatDateTime(updatedAt) : "";
  const updatedIso = updatedAt ? toSiteIsoString(updatedAt) : undefined;
  return (
    <div className={cn("space-y-8", className)}>
      <div>
        <Tabs defaultValue={defaultRange} variant="underline">
          <TabsList aria-label="Khung thời gian xếp hạng">
            {TRENDING_RANGES.map((range) => (
              <TabsTrigger key={range} value={range}>
                {TRENDING_RANGE_LABELS[range]}
              </TabsTrigger>
            ))}
          </TabsList>
          {TRENDING_RANGES.map((range) => {
            const items = ranges[range] ?? [];
            return (
              <TabsContent key={range} value={range} className="mt-2">
                {items.length === 0 ? (
                  <EmptyState
                    scene="search-empty"
                    headingLevel="h3"
                    title="Chưa đủ dữ liệu để xếp hạng"
                    description={
                      editorialPicks && editorialPicks.length > 0
                        ? "Khung giờ này chưa có đủ tín hiệu ẩn danh. Bạn xem tạm danh sách Biên tập chọn bên dưới thay vì một bảng xếp hạng trống nhé."
                        : "Khung giờ này chưa có đủ tín hiệu ẩn danh để xếp hạng. Bạn ghé lại sau ít phút, hoặc đọc thêm các bài mới trên trang chủ nhé."
                    }
                    className="py-6"
                  />
                ) : (
                  <ol className="divide-y divide-line">
                    {items.map((item, index) => (
                      <li key={item.id ?? item.href}>
                        <ArticleCard
                          variant="rank"
                          rank={index + 1}
                          rankDelta={item.delta}
                          title={item.title}
                          href={item.href}
                          category={
                            item.category
                              ? { name: item.category, href: item.categoryHref }
                              : undefined
                          }
                          author={item.author}
                          publishedAt={item.publishedAt}
                          readingMinutes={item.readingMinutes}
                          headingLevel={headingLevel}
                        />
                      </li>
                    ))}
                  </ol>
                )}
              </TabsContent>
            );
          })}
        </Tabs>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-1.5 border-t border-line pt-3 font-sans text-caption text-muted">
          <p className="max-w-prose">{criteriaNote}</p>
          {updatedLabel ? (
            <p className="shrink-0">
              Cập nhật lúc <time dateTime={updatedIso}>{updatedLabel}</time> (giờ Việt Nam)
            </p>
          ) : null}
        </div>
      </div>

      {editorialPicks && editorialPicks.length > 0 ? (
        <section aria-label="Biên tập chọn" className="border-t border-line pt-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="font-heading text-h3 text-ink">Biên tập chọn</h3>
            <p className="font-sans text-caption text-muted">
              Tòa soạn ghim riêng — không trộn vào thứ hạng tính tự động.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {editorialPicks.map((pick) => (
              <ArticleCard
                key={pick.href}
                variant="note"
                title={pick.title}
                href={pick.href}
                category={
                  pick.category ? { name: pick.category, href: pick.categoryHref } : undefined
                }
                editorialReason={pick.reason}
                headingLevel="h4"
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
