/**
 * View server cho `/tim-kiem` (P2-07): form GET thật (q + chuyên mục), danh
 * sách kết quả dạng thẻ `sheet`, trạng thái rỗng có Matchi, phân trang cursor
 * dạng link thường. Không xuất JSON-LD (trang utility noindex).
 */
import { ArticleCard } from "@/components/editorial/article-card";
import { Breadcrumb } from "@/components/editorial/breadcrumb";
import { Footer } from "@/components/editorial/footer";
import { Masthead } from "@/components/editorial/masthead";
import { NewsletterForm } from "@/components/editorial/newsletter-form";
import { SectionHeading } from "@/components/editorial/section-heading";
import { cn } from "@/components/ui/cn";
import { IconArrowRight, IconSearch } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { getCurrentDate } from "@/lib/date";
import { SITE_SECTIONS } from "@/lib/site";
import { buildSearchHref } from "./params";
import {
  SEARCH_MAX_QUERY_LENGTH,
  type SearchPageData,
  type SearchTrendingSuggestion,
} from "./types";

const CONTAINER = "mx-auto w-full max-w-[var(--container)] px-5 md:px-8 xl:px-6";

const CATEGORY_OPTIONS = [
  { value: "", label: "Tất cả chuyên mục" },
  ...SITE_SECTIONS.map((section) => ({ value: section.slug, label: section.name })),
];

export interface SearchPageViewProps {
  data: SearchPageData;
  siteUrl: string;
  /** Gợi ý bài đang được chọn cho hộp thoại ⌘K khi ô tìm trống. */
  trending?: readonly SearchTrendingSuggestion[];
  /** Ngày hiển thị trên masthead — server truyền để test ổn định. */
  today?: Date | string;
}

function resultSummary(data: SearchPageData): string {
  const total = data.result.total;
  if (total <= 0) return "Không tìm thấy bài viết nào phù hợp.";
  const suffix = data.categoryName ? ` trong chuyên mục ${data.categoryName}` : "";
  return `Tìm thấy ${total} bài viết${suffix}.`;
}

export function SearchPageView({ data, siteUrl, trending, today }: SearchPageViewProps) {
  const mastheadDate = today ?? getCurrentDate();
  const { query, category, result, hasSearched, cursor } = data;
  const nextHref =
    result.nextCursor && hasSearched
      ? buildSearchHref({ q: query, category: category || undefined, cursor: result.nextCursor })
      : null;
  const firstHref = buildSearchHref({ q: query, category: category || undefined });

  return (
    <>
      <Masthead
        date={mastheadDate}
        searchTrending={trending && trending.length > 0 ? trending : undefined}
      />

      <main id="main-content" className="bg-page text-ink">
        <div className={CONTAINER}>
          <Breadcrumb
            items={[{ label: "Trang chủ", href: "/" }, { label: "Tìm kiếm" }]}
            siteUrl={siteUrl}
            includeJsonLd={false}
            className="pt-5 pb-1 md:pt-7"
          />

          <header className="mt-5 border-b border-line pb-7 md:pb-9">
            <p className="font-sans text-label text-hojicha uppercase">Tìm kiếm</p>
            <h1 className="mt-2 font-heading text-display-lg text-ink">
              Tìm bài trên Matcha @ News
            </h1>
            <p className="mt-3 max-w-[62ch] font-prose text-dek text-muted">
              Gõ từ khoá có dấu hoặc không dấu — “công nghệ” hay “cong nghe”, “matcha” hay “machta”
              đều được. Lọc thêm theo chuyên mục nếu bạn muốn khoanh vùng.
            </p>
          </header>

          <form
            role="search"
            aria-label="Tìm kiếm bài viết trên Matcha @ News"
            action="/tim-kiem"
            method="get"
            className="mt-8 rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-6"
          >
            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_14rem_auto] md:items-end">
              <Input
                label="Từ khoá"
                name="q"
                type="search"
                defaultValue={query}
                placeholder="Ví dụ: matcha, công nghệ, nhật ký…"
                leading={<IconSearch size={18} />}
                maxLength={SEARCH_MAX_QUERY_LENGTH}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
              />
              <Select
                label="Chuyên mục"
                name="category"
                defaultValue={category}
                options={CATEGORY_OPTIONS}
              />
              <Button
                type="submit"
                leadingIcon={<IconSearch size={18} />}
                className="w-full md:mb-0.5 md:w-auto"
              >
                Tìm kiếm
              </Button>
            </div>
          </form>

          {!hasSearched ? (
            <>
              <EmptyState
                scene="search-empty"
                headingLevel="h2"
                title="Bắt đầu từ một từ khoá"
                description="Matchi đang chờ bạn gõ chữ. Tìm theo tên bài, chủ đề hoặc tác giả — kết quả hiện ngay ở đây, không cần tài khoản."
                action={
                  <Link href="/" variant="inline" className="text-ui font-medium">
                    Về trang chủ đọc trước
                  </Link>
                }
                className="mt-8 max-w-2xl"
              />

              <section aria-labelledby="search-topics-title" className="mt-10 md:mt-12">
                <SectionHeading
                  eyebrow="Gợi ý"
                  title="Hoặc ghé theo chuyên mục"
                  description="Năm trụ cột nội dung của tòa soạn — mỗi chuyên mục một nhịp đọc riêng."
                  id="search-topics-title"
                />
                <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {SITE_SECTIONS.map((section) => (
                    <li key={section.slug} className="min-w-0">
                      <Link
                        href={section.href}
                        variant="nav"
                        className="flex h-full flex-col gap-1 rounded-[var(--radius-sm)] border border-line bg-sheet p-4 no-underline shadow-[var(--shadow-paper)] hover:border-matcha"
                      >
                        <span className="font-heading text-h4 text-ink">{section.name}</span>
                        <span className="font-sans text-caption text-muted">
                          {section.description}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          ) : (
            <section aria-labelledby="search-results-title" className="mt-10 md:mt-12">
              <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-line pb-4">
                <div className="min-w-0">
                  <p className="font-sans text-label text-hojicha uppercase">Kết quả</p>
                  <h2
                    id="search-results-title"
                    className="mt-1 font-heading text-h2 break-words text-ink"
                  >
                    Kết quả cho “{query}”
                  </h2>
                </div>
                <p role="status" aria-live="polite" className="font-sans text-caption text-muted">
                  {resultSummary(data)}
                </p>
              </div>

              {result.items.length > 0 ? (
                <>
                  <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {result.items.map((post) => (
                      <ArticleCard
                        key={post.id}
                        variant="sheet"
                        headingLevel="h3"
                        title={post.title}
                        href={post.href}
                        excerpt={post.excerpt}
                        category={post.category}
                        author={post.authorName}
                        publishedAt={post.publishedAt}
                        readingMinutes={post.readingMinutes}
                        image={post.image}
                      />
                    ))}
                  </div>
                  {nextHref || cursor ? (
                    <nav
                      aria-label="Điều hướng kết quả tìm kiếm"
                      className="mt-10 flex flex-wrap items-center justify-between gap-3"
                    >
                      {cursor ? (
                        <Link
                          href={firstHref}
                          variant="inline"
                          className="inline-flex min-h-11 items-center text-ui font-medium"
                        >
                          Về trang kết quả đầu
                        </Link>
                      ) : (
                        <span />
                      )}
                      {nextHref ? (
                        <Link
                          href={nextHref}
                          rel="next"
                          variant="inline"
                          className="inline-flex min-h-11 items-center gap-1.5 text-ui font-medium"
                        >
                          Trang kết quả sau
                          <IconArrowRight size={18} aria-hidden="true" />
                        </Link>
                      ) : null}
                    </nav>
                  ) : null}
                </>
              ) : (
                <EmptyState
                  scene="search-empty"
                  headingLevel="h2"
                  title="Chưa tìm thấy bài phù hợp"
                  description="Thử từ khoá ngắn hơn, bỏ dấu hoặc chọn chuyên mục khác. Nếu chắc chắn có bài, bạn có thể dùng chuyên mục bên dưới để tự lục lại."
                  action={
                    <>
                      {cursor ? (
                        <Link href={firstHref} variant="inline" className="text-ui font-medium">
                          Về trang kết quả đầu
                        </Link>
                      ) : (
                        <Link href="/tim-kiem" variant="inline" className="text-ui font-medium">
                          Xoá bộ lọc
                        </Link>
                      )}
                      <Link href="/" variant="muted" className="text-ui font-medium">
                        Về trang chủ
                      </Link>
                    </>
                  }
                  className="mt-6 max-w-2xl"
                />
              )}
            </section>
          )}
        </div>

        <div
          id="ban-tin"
          className={cn(CONTAINER, "mt-12 border-t border-line py-12 md:mt-16 md:py-16")}
        >
          <NewsletterForm headingLevel="h2" />
        </div>
      </main>

      <Footer />
    </>
  );
}
