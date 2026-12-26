/**
 * View trang bài viết (server component thuần, nhận `ArticleDetail` đã map).
 * Bố cục theo docs/02-DESIGN-SYSTEM.md §12:
 * - Desktop ≥1024: lưới 12 cột — ray trái 2 (chia sẻ/lưu/folio), nội dung 7
 *   (thân bài tối đa 68ch), ray phải 3 (TOC sticky).
 * - Tablet/mobile: một cột; TOC accordion ngay dưới đầu bài; thanh chia sẻ gọn
 *   cố định đáy màn hình (CSS `.article-share--bar`).
 * Tách khỏi `page.tsx` để test SSR không cần DB/Next cache.
 */
import { ArticleHeader } from "@/components/article/article-header";
import { AuthorCard } from "@/components/article/author-card";
import { Figure } from "@/components/article/figure";
import { Prose } from "@/components/article/prose";
import { ReadingProgress } from "@/components/article/reading-progress";
import { RelatedPosts } from "@/components/article/related-posts";
import { SaveButton } from "@/components/article/save-button";
import { ShareBar } from "@/components/article/share-bar";
import { SourceList } from "@/components/article/source-list";
import { Breadcrumb } from "@/components/editorial/breadcrumb";
import { Footer } from "@/components/editorial/footer";
import { Masthead } from "@/components/editorial/masthead";
import { NewsletterForm } from "@/components/editorial/newsletter-form";
import { Toc } from "@/components/editorial/toc";
import { JsonLd } from "@/components/seo/json-ld";
import { cn } from "@/components/ui/cn";
import { Link } from "@/components/ui/link";
import { Tag } from "@/components/ui/tag";
import {
  ARTICLE_TYPE_LABELS,
  buildArticleBreadcrumbs,
  toAbsoluteUrl,
} from "@/features/article/model";
import type { ArticleDetail, ArticleRelatedPost } from "@/features/article/types";
import { buildArticleJsonLd } from "@/features/seo/article-jsonld";
import { getCurrentDate } from "@/lib/date";

const CONTAINER = "mx-auto w-full max-w-[var(--container)] px-5 md:px-8 xl:px-6";

export interface ArticlePageViewProps {
  article: ArticleDetail;
  related: readonly ArticleRelatedPost[];
  siteUrl: string;
  /** Ngày hiển thị trên masthead — server truyền để test ổn định. */
  today?: Date | string;
}

export function ArticlePageView({ article, related, siteUrl, today }: ArticlePageViewProps) {
  const breadcrumbs = buildArticleBreadcrumbs(article);
  const shareUrl = toAbsoluteUrl(siteUrl, article.canonicalUrl);
  const jsonLd = buildArticleJsonLd({ siteUrl, article, breadcrumbs });
  const mastheadDate = today ?? getCurrentDate();

  return (
    <>
      <Masthead activeHref="/" date={mastheadDate} />
      <ReadingProgress targetId="article-body" />

      <main id="main-content" className="bg-page text-ink">
        <div className={CONTAINER}>
          <Breadcrumb
            items={breadcrumbs}
            siteUrl={siteUrl}
            includeJsonLd={false}
            className="pt-5 pb-3 md:pt-7"
          />

          <div className="article-layout">
            <aside aria-label="Chia sẻ và lưu bài" className="article-rail article-rail--left">
              <ShareBar url={shareUrl} title={article.title} layout="rail" />
              <SaveButton
                slug={article.slug}
                title={article.title}
                href={article.href}
                variant="rail"
              />
              <p className="article-folio" aria-hidden="true">
                {ARTICLE_TYPE_LABELS[article.articleType]}
              </p>
            </aside>

            <article aria-labelledby="article-title" className="article-main">
              <ArticleHeader article={article} />

              {article.cover ? (
                <Figure
                  image={article.cover}
                  priority
                  sizes="(min-width: 1024px) 680px, 100vw"
                  className="mt-7"
                />
              ) : null}

              {/* Mobile/tablet: TOC accordion ngay dưới đầu bài (desktop ẩn, dùng ray phải).
                  Chỉ render biến thể mobile ở đây và biến thể desktop ở ray phải để hai
                  landmark <nav> không trùng tên "Mục lục". */}
              <Toc
                entries={article.toc}
                variant="mobile"
                label="Mục lục bài viết"
                className="mt-7 lg:hidden"
              />

              {article.keyTakeaways.length > 0 ? (
                <aside
                  aria-labelledby="key-takeaways-title"
                  className="article-takeaways mt-8 rounded-[var(--radius-md)] border border-l-[3px] border-line border-l-[var(--color-accent)] bg-sheet px-5 py-4 shadow-[var(--shadow-paper)]"
                >
                  <h2
                    id="key-takeaways-title"
                    className="font-sans text-label text-hojicha uppercase"
                  >
                    Điểm chính
                  </h2>
                  <ul className="mt-3 list-disc space-y-2 pl-5 font-prose text-body text-ink">
                    {article.keyTakeaways.map((item, index) => (
                      <li key={`${index}-${item.slice(0, 24)}`}>{item}</li>
                    ))}
                  </ul>
                </aside>
              ) : null}

              {article.contentHtml ? (
                <Prose
                  id="article-body"
                  html={article.contentHtml}
                  dropCap={article.dropCap}
                  className="mt-8"
                />
              ) : (
                <p className="mt-8 font-prose text-body text-muted">
                  Nội dung bài đang được hoàn thiện. Bạn quay lại sau ít phút nhé.
                </p>
              )}

              {article.tags.length > 0 ? (
                <ul aria-label="Thẻ chủ đề" className="mt-10 flex flex-wrap gap-2">
                  {article.tags.map((tag) => (
                    <li key={tag.slug}>
                      <Link
                        href={tag.href}
                        variant="nav"
                        className="inline-flex rounded-[var(--radius-sm)]"
                      >
                        <Tag>{tag.name}</Tag>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}

              <SourceList sources={article.sources} className="mt-10" />

              {article.faq.length > 0 ? (
                <section aria-labelledby="faq-title" className="article-faq mt-10">
                  <h2 id="faq-title" className="font-heading text-h3 text-ink">
                    Câu hỏi thường gặp
                  </h2>
                  <dl className="mt-4 space-y-5">
                    {article.faq.map((entry, index) => (
                      <div
                        key={`${index}-${entry.question.slice(0, 24)}`}
                        className="border-t border-line pt-4"
                      >
                        <dt className="font-sans text-ui font-semibold text-ink">
                          {entry.question}
                        </dt>
                        <dd className="mt-1.5 font-prose text-body text-muted">{entry.answer}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ) : null}

              <AuthorCard author={article.author} className="mt-12" />
            </article>

            <div className="article-rail article-rail--right">
              <Toc
                entries={article.toc}
                variant="desktop"
                label="Mục lục"
                className="hidden lg:block"
              />
            </div>
          </div>
        </div>

        <RelatedPosts
          posts={related}
          className={cn(CONTAINER, "mt-12 border-t border-line pt-10 md:mt-16 md:pt-12")}
        />

        <div
          id="ban-tin"
          className={cn(CONTAINER, "mt-12 border-t border-line py-12 md:mt-16 md:py-16")}
        >
          <NewsletterForm headingLevel="h2" />
        </div>

        {/* Mobile/tablet: thanh chia sẻ gọn cố định đáy; desktop ẩn (dùng ray trái). */}
        <ShareBar url={shareUrl} title={article.title} layout="bar" />
      </main>

      <Footer className="pb-16 lg:pb-0" />
      <JsonLd data={jsonLd} />
    </>
  );
}
