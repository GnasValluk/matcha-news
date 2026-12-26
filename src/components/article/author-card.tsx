import Image from "next/image";
import NextLink from "next/link";
import { cn } from "@/components/ui/cn";
import { IconArrowRight } from "@/components/ui/icons";
import { Tag } from "@/components/ui/tag";
import type { ArticleAuthor } from "@/features/article/types";
import { MASCOT_ASSETS, MASCOT_DIMENSIONS } from "@/lib/mascot";

export interface AuthorCardProps {
  author: ArticleAuthor;
  id?: string;
  className?: string;
}

/**
 * Thẻ tác giả cuối bài: avatar, bio ngắn, lĩnh vực, link trang tác giả và
 * social (chỉ link thật có trong hồ sơ). Thiếu avatar thì dùng mặt Matchi mẫu.
 */
export function AuthorCard({ author, id = "ve-tac-gia", className }: AuthorCardProps) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(
        "article-author-card rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-6",
        className,
      )}
    >
      <h2 id={`${id}-title`} className="font-sans text-label text-hojicha uppercase">
        Tác giả
      </h2>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
        {author.avatar ? (
          <Image
            src={author.avatar.src}
            alt={author.avatar.alt}
            width={72}
            height={72}
            sizes="72px"
            unoptimized={author.avatar.src.endsWith(".svg")}
            className="size-16 shrink-0 rounded-[var(--radius-full)] border border-line object-cover sm:size-[72px]"
          />
        ) : (
          <Image
            src={MASCOT_ASSETS.face}
            alt=""
            aria-hidden="true"
            width={MASCOT_DIMENSIONS.face.width}
            height={MASCOT_DIMENSIONS.face.height}
            unoptimized
            className="size-16 shrink-0 rounded-[var(--radius-full)] border border-line bg-sunk object-cover sm:size-[72px]"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="font-heading text-h3 text-ink">{author.name}</p>
          {author.bio ? <p className="mt-2 font-prose text-body text-muted">{author.bio}</p> : null}
          {author.expertise.length > 0 ? (
            <ul aria-label="Lĩnh vực theo dõi" className="mt-3 flex flex-wrap gap-2">
              {author.expertise.map((item) => (
                <li key={item}>
                  <Tag>{item}</Tag>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <NextLink
              href={author.href}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-xs)] font-sans text-ui font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
            >
              Xem tất cả bài của {author.name}
              <IconArrowRight size={18} aria-hidden="true" />
            </NextLink>
            {author.socialLinks.length > 0 ? (
              <ul aria-label="Liên kết của tác giả" className="flex flex-wrap gap-x-4 gap-y-1">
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
      </div>
    </section>
  );
}
