import Image from "next/image";
import NextLink from "next/link";
import { Link } from "@/components/ui/link";
import { Tag } from "@/components/ui/tag";
import { Stamp } from "@/components/ui/stamp";
import { SaveButton } from "@/components/article/save-button";
import { ARTICLE_TYPE_LABELS } from "@/features/article/model";
import type { ArticleDetail } from "@/features/article/types";
import { formatDateLong, formatDateShort, toSiteIsoString } from "@/lib/date";
import { MASCOT_ASSETS, MASCOT_DIMENSIONS } from "@/lib/mascot";

export interface ArticleHeaderProps {
  article: ArticleDetail;
  className?: string;
}

/**
 * Đầu bài: chuyên mục + con dấu, H1, dek, tác giả (avatar + tên + link),
 * ngày đăng/cập nhật dạng <time>, thời gian đọc và nút lưu local.
 */
export function ArticleHeader({ article, className }: ArticleHeaderProps) {
  const avatar = article.author.avatar;
  const stampLabel = article.noindex ? "Bài mẫu" : ARTICLE_TYPE_LABELS[article.articleType];
  return (
    <header className={className}>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={article.category.href}
          variant="nav"
          className="inline-flex rounded-[var(--radius-sm)]"
        >
          <Tag tone="matcha">{article.category.name}</Tag>
        </Link>
        <Stamp shape="rect" tilt="right">
          {stampLabel}
        </Stamp>
      </div>

      <h1
        id="article-title"
        className="mt-4 max-w-[24ch] font-heading text-h1 [text-wrap:balance] text-ink"
      >
        {article.title}
      </h1>

      {article.dek ? (
        <p className="mt-4 max-w-[62ch] font-prose text-dek text-muted">{article.dek}</p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-y border-line py-4">
        <div className="flex min-w-0 items-center gap-3">
          {avatar ? (
            <Image
              src={avatar.src}
              alt={avatar.alt}
              width={40}
              height={40}
              sizes="40px"
              unoptimized={avatar.src.endsWith(".svg")}
              className="size-10 shrink-0 rounded-[var(--radius-full)] border border-line object-cover"
            />
          ) : (
            <Image
              src={MASCOT_ASSETS.face}
              alt=""
              aria-hidden="true"
              width={MASCOT_DIMENSIONS.face.width}
              height={MASCOT_DIMENSIONS.face.height}
              unoptimized
              className="size-10 shrink-0 rounded-[var(--radius-full)] border border-line bg-sunk object-cover"
            />
          )}
          <div className="min-w-0">
            <p className="font-sans text-ui text-muted">
              Bởi{" "}
              <NextLink
                href={article.author.href}
                className="rounded-[var(--radius-xs)] font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
              >
                {article.author.name}
              </NextLink>
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-caption text-muted">
              <span>
                Đăng{" "}
                <time dateTime={toSiteIsoString(article.publishedAt)}>
                  {formatDateLong(article.publishedAt)}
                </time>
              </span>
              {article.isUpdated ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Cập nhật{" "}
                    <time dateTime={toSiteIsoString(article.updatedAt)}>
                      {formatDateShort(article.updatedAt)}
                    </time>
                  </span>
                </>
              ) : null}
              {article.readingMinutes > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{article.readingMinutes} phút đọc</span>
                </>
              ) : null}
            </p>
          </div>
        </div>

        <SaveButton
          slug={article.slug}
          title={article.title}
          href={article.href}
          variant="inline"
        />
      </div>
    </header>
  );
}
