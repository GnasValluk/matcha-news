import Image from "next/image";
import NextLink from "next/link";
import { cn } from "@/components/ui/cn";
import { IconArrowRight } from "@/components/ui/icons";
import { Link } from "@/components/ui/link";
import { Tag } from "@/components/ui/tag";
import { Stamp } from "@/components/ui/stamp";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { formatDateShort, toSiteIsoString } from "@/lib/date";

export type ArticleCardVariant = "feature" | "sheet" | "clipping" | "note" | "rank";
export type ArticleCardFeatureLayout = "split" | "stacked";
export type RankDelta = number | "new";

export interface ArticleCardImage {
  src: string;
  alt: string;
  /** Credit/nguồn ảnh — hiển thị nhỏ trên ảnh khi không tự tạo. */
  credit?: string;
}

export interface ArticleCardCategory {
  name: string;
  href?: string;
}

export interface ArticleCardProps {
  variant?: ArticleCardVariant;
  /** Riêng biến thể "feature": "split" (7/5) hoặc "stacked" (ảnh trên, chữ dưới — cột 7 hero trang chủ). */
  featureLayout?: ArticleCardFeatureLayout;
  title: string;
  href: string;
  excerpt?: string;
  category?: ArticleCardCategory;
  author?: string;
  /** ISO/Date — lưu UTC, hiển thị giờ Việt Nam qua src/lib/date.ts. */
  publishedAt?: Date | string;
  readingMinutes?: number;
  image?: ArticleCardImage;
  /** Nhãn con dấu tối đa 1/thẻ ("Mới", "Matcha chọn"…). */
  stamp?: string;
  /** Lý do biên tập chọn — chỉ dùng với variant "note". */
  editorialReason?: string;
  /** Thứ hạng (variant "rank"). */
  rank?: number;
  /** Thay đổi thứ hạng: số dương tăng, số âm giảm, "new" là bài mới vào bảng. */
  rankDelta?: RankDelta;
  headingLevel?: "h2" | "h3" | "h4";
  /** Ảnh ưu tiên tải sớm (LCP) — chỉ dùng cho Feature hero. */
  priority?: boolean;
  className?: string;
}

function CardMeta({
  author,
  publishedAt,
  readingMinutes,
  tone = "default",
}: {
  author?: string;
  publishedAt?: Date | string;
  readingMinutes?: number;
  tone?: "default" | "note";
}) {
  const dateText = publishedAt ? formatDateShort(publishedAt) : "";
  const iso = publishedAt ? toSiteIsoString(publishedAt) : undefined;
  if (!author && !dateText && !readingMinutes) return null;
  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-caption",
        tone === "note" ? "text-[var(--color-on-note-muted)]" : "text-muted",
      )}
    >
      {author ? <span>{author}</span> : null}
      {author && dateText ? <span aria-hidden="true">·</span> : null}
      {dateText ? <time dateTime={iso}>{dateText}</time> : null}
      {readingMinutes ? (
        <>
          <span aria-hidden="true">·</span>
          <span>{readingMinutes} phút đọc</span>
        </>
      ) : null}
    </p>
  );
}

function CategoryLabel({
  category,
  className,
}: {
  category?: ArticleCardCategory;
  className?: string;
}) {
  if (!category) return null;
  const tag = <Tag className={className}>{category.name}</Tag>;
  if (!category.href) return tag;
  return (
    <Link
      href={category.href}
      variant="nav"
      className="relative z-20 inline-flex rounded-[var(--radius-sm)]"
    >
      {tag}
    </Link>
  );
}

function CoverImage({
  image,
  sizes,
  priority = false,
  showFallback = true,
  showCredit = true,
  className,
}: {
  image?: ArticleCardImage;
  sizes: string;
  priority?: boolean;
  showFallback?: boolean;
  showCredit?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[var(--radius-sm)] border border-line bg-sunk",
        className,
      )}
    >
      {image ? (
        <>
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes={sizes}
            priority={priority}
            fetchPriority={priority ? "high" : undefined}
            unoptimized={image.src.endsWith(".svg")}
            className="object-cover"
          />
          {showCredit && image.credit ? (
            <span className="absolute right-2 bottom-2 max-w-[85%] rounded-[var(--radius-xs)] bg-[var(--color-inverse-surface)] px-1.5 py-0.5 font-sans text-caption text-[var(--color-on-inverse)]">
              {image.credit}
            </span>
          ) : null}
        </>
      ) : showFallback ? (
        <div
          className="flex h-full w-full items-center justify-center bg-sunk p-6"
          aria-hidden="true"
        >
          <Image
            src={BRAND_ASSETS.mark}
            alt=""
            width={BRAND_DIMENSIONS.mark.width}
            height={BRAND_DIMENSIONS.mark.height}
            unoptimized
            className="h-10 w-10 opacity-60"
          />
        </div>
      ) : null}
    </div>
  );
}

function RankDeltaBadge({ delta }: { delta?: RankDelta }) {
  if (delta === undefined) return null;
  if (delta === "new") {
    return (
      <span className="inline-flex items-center rounded-[var(--radius-xs)] border border-[var(--color-stamp)] px-1.5 py-0.5 font-sans text-label text-[var(--color-stamp)] uppercase">
        Mới
      </span>
    );
  }
  if (!Number.isFinite(delta) || delta === 0) return null;
  const up = delta > 0;
  return (
    <span className="inline-flex items-center gap-0.5 font-sans text-caption font-medium text-muted">
      <IconArrowRight size={14} aria-hidden="true" className={up ? "-rotate-90" : "rotate-90"} />
      <span aria-hidden="true">{up ? `+${delta}` : `${delta}`}</span>
      <span className="sr-only">{up ? `Tăng ${delta} bậc` : `Giảm ${Math.abs(delta)} bậc`}</span>
    </span>
  );
}

/**
 * Thẻ bài viết cho trang chủ / chuyên mục / tìm kiếm / trending.
 * Biến thể: feature (hero 7/5), sheet (card giấy đứng), clipping (hàng ngang gọn),
 * note (giấy note "Matcha chọn"), rank (số thứ hạng lớn).
 */
export function ArticleCard({
  variant = "sheet",
  featureLayout = "split",
  title,
  href,
  excerpt,
  category,
  author,
  publishedAt,
  readingMinutes,
  image,
  stamp,
  editorialReason,
  rank,
  rankDelta,
  headingLevel,
  priority = false,
  className,
}: ArticleCardProps) {
  const Heading = headingLevel ?? (variant === "feature" ? "h2" : "h3");
  const titleLink = (extraPrefix?: string) => (
    <NextLink
      href={href}
      className="rounded-[var(--radius-xs)] text-inherit no-underline after:absolute after:inset-0 after:z-10 after:content-['']"
    >
      {extraPrefix ? <span className="sr-only">{extraPrefix}</span> : null}
      <span className="brush-underline">{title}</span>
    </NextLink>
  );

  if (variant === "feature") {
    if (featureLayout === "stacked") {
      return (
        <article
          data-variant="feature"
          data-layout="stacked"
          className={cn("editorial-card editorial-card--lift group relative", className)}
        >
          <div className="feature-stacked">
            {category || stamp ? (
              <div className="feature-cat flex flex-wrap items-center gap-3">
                <CategoryLabel category={category} />
                {stamp ? (
                  <Stamp shape="rect" tilt="right">
                    {stamp}
                  </Stamp>
                ) : null}
              </div>
            ) : null}
            <Heading className="feature-title font-heading text-display-lg text-ink">
              {titleLink()}
            </Heading>
            <div className="feature-media relative">
              <div className="rounded-[var(--radius-md)] border border-line bg-sheet p-2 shadow-[var(--shadow-paper)]">
                <CoverImage
                  image={image}
                  sizes="(min-width: 1024px) 56vw, 100vw"
                  priority={priority}
                  className="aspect-[16/10] border-0"
                />
              </div>
              <span
                aria-hidden="true"
                className="washi-tape washi-tape--kinako washi-tape--short washi-tape--tilt-left absolute -top-3 left-6 z-10"
              />
            </div>
            {excerpt ? (
              <p className="feature-dek line-clamp-3 font-prose text-dek text-muted">{excerpt}</p>
            ) : null}
            <div className="feature-meta">
              <CardMeta author={author} publishedAt={publishedAt} readingMinutes={readingMinutes} />
            </div>
          </div>
        </article>
      );
    }

    return (
      <article
        data-variant="feature"
        className={cn("editorial-card editorial-card--lift group relative", className)}
      >
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="relative lg:col-span-7">
            <div className="rounded-[var(--radius-md)] border border-line bg-sheet p-2 shadow-[var(--shadow-paper)]">
              <CoverImage
                image={image}
                sizes="(min-width: 1024px) 58vw, 100vw"
                priority={priority}
                className="aspect-[16/10] border-0"
              />
            </div>
            <span
              aria-hidden="true"
              className="washi-tape washi-tape--kinako washi-tape--short washi-tape--tilt-left absolute -top-3 left-6 z-10"
            />
          </div>
          <div className="min-w-0 lg:col-span-5">
            {category || stamp ? (
              <div className="flex flex-wrap items-center gap-3">
                <CategoryLabel category={category} />
                {stamp ? (
                  <Stamp shape="rect" tilt="right">
                    {stamp}
                  </Stamp>
                ) : null}
              </div>
            ) : null}
            <Heading className="mt-4 font-heading text-display-lg text-ink">{titleLink()}</Heading>
            {excerpt ? (
              <p className="mt-4 line-clamp-3 font-prose text-dek text-muted">{excerpt}</p>
            ) : null}
            <div className="mt-5">
              <CardMeta author={author} publishedAt={publishedAt} readingMinutes={readingMinutes} />
            </div>
          </div>
        </div>
      </article>
    );
  }

  if (variant === "clipping") {
    return (
      <article
        data-variant="clipping"
        className={cn("editorial-card group relative flex gap-4 py-4", className)}
      >
        {image ? (
          <CoverImage
            image={image}
            sizes="112px"
            showCredit={false}
            className="aspect-square w-24 shrink-0 self-start sm:w-28"
          />
        ) : null}
        <div className="min-w-0 flex-1">
          {category ? <CategoryLabel category={category} className="min-h-7 px-2 py-0.5" /> : null}
          <Heading className="mt-1.5 font-heading text-h3 text-ink">{titleLink()}</Heading>
          <div className="mt-2">
            <CardMeta author={author} publishedAt={publishedAt} readingMinutes={readingMinutes} />
          </div>
        </div>
      </article>
    );
  }

  if (variant === "note") {
    return (
      <article
        data-variant="note"
        className={cn(
          "editorial-card editorial-card--lift group relative rounded-[var(--radius-sm)] bg-[var(--color-note-surface)] p-5 pt-6 text-[var(--color-on-note)] shadow-[var(--shadow-paper)]",
          className,
        )}
      >
        <span
          aria-hidden="true"
          className="washi-tape washi-tape--matcha washi-tape--short washi-tape--tilt-left absolute -top-2.5 left-5 z-10"
        />
        <p className="font-sans text-label text-[var(--color-on-note-muted)] uppercase">
          Matcha chọn · ghi chú biên tập
        </p>
        <Heading className="mt-2 font-heading text-h3 text-[var(--color-on-note)]">
          {titleLink()}
        </Heading>
        {editorialReason ? (
          <blockquote className="mt-3 border-l-2 border-[var(--color-on-note-muted)] pl-3 font-prose text-body text-[var(--color-on-note)]">
            “{editorialReason}”
          </blockquote>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <CardMeta
            author={author}
            publishedAt={publishedAt}
            readingMinutes={readingMinutes}
            tone="note"
          />
          <p className="font-sans text-caption font-medium text-[var(--color-on-note-muted)]">
            — Matchi ghi
          </p>
        </div>
      </article>
    );
  }

  if (variant === "rank") {
    return (
      <article
        data-variant="rank"
        className={cn("editorial-card group relative flex items-start gap-4 py-4", className)}
      >
        <span
          aria-hidden="true"
          className="w-9 shrink-0 text-right font-heading text-h1 leading-none font-semibold text-matcha tabular-nums sm:w-12"
        >
          {typeof rank === "number" ? rank : "—"}
        </span>
        <div className="min-w-0 flex-1">
          {category || rankDelta !== undefined ? (
            <div className="flex flex-wrap items-center gap-2">
              <CategoryLabel category={category} className="min-h-7 px-2 py-0.5" />
              <RankDeltaBadge delta={rankDelta} />
            </div>
          ) : null}
          <Heading className="mt-1.5 font-heading text-h3 text-ink">
            {titleLink(typeof rank === "number" ? `Hạng ${rank}:` : undefined)}
          </Heading>
          <div className="mt-2">
            <CardMeta author={author} publishedAt={publishedAt} readingMinutes={readingMinutes} />
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      data-variant="sheet"
      className={cn(
        "editorial-card editorial-card--lift group relative flex h-full flex-col rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)]",
        className,
      )}
    >
      <CoverImage
        image={image}
        sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
        className="aspect-[16/10]"
      />
      <div className="mt-4 flex flex-1 flex-col">
        {category || stamp ? (
          <div className="flex flex-wrap items-center gap-2">
            <CategoryLabel category={category} className="min-h-7 px-2 py-0.5" />
            {stamp ? (
              <Stamp shape="rect" tilt="right">
                {stamp}
              </Stamp>
            ) : null}
          </div>
        ) : null}
        <Heading className="mt-3 font-heading text-h3 text-ink">{titleLink()}</Heading>
        {excerpt ? (
          <p className="mt-2 line-clamp-3 font-prose text-body text-muted">{excerpt}</p>
        ) : null}
        <div className="mt-auto pt-4">
          <CardMeta author={author} publishedAt={publishedAt} readingMinutes={readingMinutes} />
        </div>
      </div>
    </article>
  );
}
