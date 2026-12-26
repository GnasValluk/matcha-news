/**
 * View dùng chung cho trang chuyên mục / tag / tác giả (server component thuần).
 * Nhận `TaxonomyPageData` đã map từ `model.ts` để test SSR không cần DB/Next cache.
 *
 * - Breadcrumb Trang chủ › Chuyên mục/Tag/Tác giả (JSON-LD BreadcrumbList nằm
 *   trong `taxonomy-jsonld.ts`, nên component Breadcrumb tắt JSON-LD riêng).
 * - Danh sách bài dạng thẻ `sheet` (grid 1/2/3 cột) + phân trang crawl được;
 *   rỗng dùng `EmptyState` có Matchi.
 * - Trang chưa đủ điều kiện index (tag mỏng, thiếu mô tả/bio) vẫn render bình
 *   thường nhưng không xuất JSON-LD; robots do metadata quyết định.
 */
import Image from "next/image";
import { ArticleCard } from "@/components/editorial/article-card";
import { Breadcrumb } from "@/components/editorial/breadcrumb";
import { Footer } from "@/components/editorial/footer";
import { Masthead } from "@/components/editorial/masthead";
import { NewsletterForm } from "@/components/editorial/newsletter-form";
import { Pagination } from "@/components/editorial/pagination";
import { SectionHeading } from "@/components/editorial/section-heading";
import { JsonLd } from "@/components/seo/json-ld";
import { cn } from "@/components/ui/cn";
import { Link } from "@/components/ui/link";
import { Tag } from "@/components/ui/tag";
import { EmptyState } from "@/components/ui/empty-state";
import { buildTaxonomyJsonLd } from "@/features/seo/taxonomy-jsonld";
import { getCurrentDate } from "@/lib/date";
import { MASCOT_ASSETS, MASCOT_DIMENSIONS } from "@/lib/mascot";
import type { AuthorPageData, TaxonomyKind, TaxonomyPageData } from "./types";

const CONTAINER = "mx-auto w-full max-w-[var(--container)] px-5 md:px-8 xl:px-6";

const COPY: Readonly<
  Record<
    TaxonomyKind,
    { eyebrow: string; listTitle: string; emptyTitle: string; emptyDescription: string }
  >
> = {
  category: {
    eyebrow: "Chuyên mục",
    listTitle: "Bài viết trong chuyên mục",
    emptyTitle: "Chưa có bài trong chuyên mục này",
    emptyDescription:
      "Tòa soạn đang ủ những bài đầu tiên cho chuyên mục. Bạn ghé lại sau ít hôm nhé.",
  },
  tag: {
    eyebrow: "Thẻ chủ đề",
    listTitle: "Bài viết gắn thẻ",
    emptyTitle: "Chưa có bài nào gắn thẻ này",
    emptyDescription:
      "Thẻ này đang chờ những bài phù hợp đầu tiên. Bạn thử xem các chuyên mục khác nhé.",
  },
  author: {
    eyebrow: "Tác giả",
    listTitle: "Bài viết của tác giả",
    emptyTitle: "Chưa có bài nào của tác giả này",
    emptyDescription: "Hồ sơ vừa mở, bài đầu tiên đang được ủ. Bạn quay lại sau nhé.",
  },
};

export interface TaxonomyPageViewProps {
  data: TaxonomyPageData;
  siteUrl: string;
  /** Ngày hiển thị trên masthead — server truyền để test ổn định. */
  today?: Date | string;
}

function countLabel(data: TaxonomyPageData): string {
  const total = data.publishedPostCount;
  const count = total > 0 ? `${total} bài viết` : "Chưa có bài viết";
  if (data.pagination.totalPages <= 1) return count;
  return `${count} · Trang ${data.pagination.page}/${data.pagination.totalPages}`;
}

function AuthorHeader({ data }: { data: AuthorPageData }) {
  const { author } = data;
  return (
    <header className="mt-5 rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
        {author.avatar ? (
          <Image
            src={author.avatar.src}
            alt={author.avatar.alt}
            width={author.avatar.width}
            height={author.avatar.height}
            unoptimized
            className="size-20 shrink-0 rounded-[var(--radius-full)] border border-line object-cover sm:size-24"
          />
        ) : (
          <Image
            src={MASCOT_ASSETS.face}
            alt=""
            aria-hidden="true"
            width={MASCOT_DIMENSIONS.face.width}
            height={MASCOT_DIMENSIONS.face.height}
            unoptimized
            className="size-20 shrink-0 rounded-[var(--radius-full)] border border-line bg-sunk object-cover sm:size-24"
          />
        )}

        <div className="min-w-0 flex-1">
          <p className="font-sans text-label text-hojicha uppercase">Tác giả</p>
          <h1 className="mt-2 font-heading text-display-lg text-ink">{data.heading}</h1>
          {data.description ? (
            <p className="mt-3 max-w-[62ch] font-prose text-body-lg text-muted">
              {data.description}
            </p>
          ) : null}

          {author.expertise.length > 0 ? (
            <ul aria-label="Lĩnh vực theo dõi" className="mt-4 flex flex-wrap gap-2">
              {author.expertise.map((item) => (
                <li key={item}>
                  <Tag>{item}</Tag>
                </li>
              ))}
            </ul>
          ) : null}

          {author.socialLinks.length > 0 ? (
            <ul aria-label="Liên kết của tác giả" className="mt-4 flex flex-wrap gap-x-4 gap-y-1">
              {author.socialLinks.map((link) => (
                <li key={`${link.href}-${link.label}`}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-[var(--radius-xs)] font-sans text-caption text-muted underline decoration-[1.5px] underline-offset-4 hover:text-ink"
                  >
                    {link.label}
                    <span className="sr-only"> (mở tab mới)</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <p className="mt-5 border-t border-line pt-4 font-sans text-caption text-muted">
        {countLabel(data)}
      </p>
    </header>
  );
}

export function TaxonomyPageView({ data, siteUrl, today }: TaxonomyPageViewProps) {
  const copy = COPY[data.kind];
  const jsonLd = buildTaxonomyJsonLd({ siteUrl, data });
  const mastheadDate = today ?? getCurrentDate();
  const activeHref = data.kind === "category" ? "/#chu-de" : undefined;

  return (
    <>
      <Masthead activeHref={activeHref} date={mastheadDate} />

      <main id="main-content" className="bg-page text-ink">
        <div className={CONTAINER}>
          <Breadcrumb
            items={data.breadcrumbs}
            siteUrl={siteUrl}
            includeJsonLd={false}
            className="pt-5 pb-1 md:pt-7"
          />

          {data.kind === "author" ? (
            <AuthorHeader data={data} />
          ) : (
            <header className="mt-5 border-b border-line pb-7 md:pb-9">
              <p className="font-sans text-label text-hojicha uppercase">{copy.eyebrow}</p>
              <h1 className="mt-2 font-heading text-display-lg text-ink">{data.heading}</h1>
              {data.description ? (
                <p className="mt-4 max-w-[62ch] font-prose text-dek text-muted">
                  {data.description}
                </p>
              ) : null}
              <p className="mt-4 font-sans text-caption text-muted">{countLabel(data)}</p>
            </header>
          )}

          {data.posts.length > 0 ? (
            <section aria-labelledby="taxonomy-posts-title" className="mt-10 md:mt-12">
              <SectionHeading title={copy.listTitle} headingLevel="h2" id="taxonomy-posts-title" />
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {data.posts.map((post) => (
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
              <Pagination
                page={data.pagination.page}
                totalPages={data.pagination.totalPages}
                basePath={data.basePath}
                label={`Phân trang ${copy.listTitle.toLowerCase()}`}
                className="mt-10"
              />
            </section>
          ) : (
            <EmptyState
              scene="search-empty"
              headingLevel="h2"
              title={copy.emptyTitle}
              description={copy.emptyDescription}
              action={
                <Link href="/" variant="inline" className="text-ui font-medium">
                  Về trang chủ
                </Link>
              }
              className="mt-6 max-w-2xl"
            />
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
      {jsonLd ? <JsonLd data={jsonLd} /> : null}
    </>
  );
}
