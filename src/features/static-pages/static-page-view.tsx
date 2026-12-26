/**
 * View chung cho 4 trang tĩnh biên tập (P2-09): Giới thiệu, Nguyên tắc biên tập,
 * Liên hệ, Bản tin.
 * - Server component thuần, nhận `StaticPageData` đã dựng (test SSR không cần DB).
 * - Mỗi trang một `<h1>`, breadcrumb không tự xuất JSON-LD (JSON-LD đặt ở cấp
 *   trang), lưới 8 + 4 cột desktop (mobile một cột), `#ban-tin` newsletter.
 * - Chỉ dùng token ngữ nghĩa; Matchi chỉ xuất hiện ở form/newsletter + footer
 *   (không trong thân nội dung).
 */
import NextLink from "next/link";
import { Breadcrumb, type BreadcrumbItem } from "@/components/editorial/breadcrumb";
import { Footer } from "@/components/editorial/footer";
import { Masthead } from "@/components/editorial/masthead";
import { NewsletterForm } from "@/components/editorial/newsletter-form";
import { JsonLd } from "@/components/seo/json-ld";
import { cn } from "@/components/ui/cn";
import { IconArrowRight } from "@/components/ui/icons";
import { Link } from "@/components/ui/link";
import type { StaticPageSection } from "@/content/pages";
import { buildStaticPageJsonLd } from "@/features/seo/static-page-jsonld";
import type { StaticPageData } from "./model";
import { getCurrentDate, formatDateShort } from "@/lib/date";

const CONTAINER = "mx-auto w-full max-w-[var(--container)] px-5 md:px-8 xl:px-6";

export interface StaticPageViewProps {
  data: StaticPageData;
  siteUrl: string;
  /** Ngày hiển thị trên masthead — server truyền để test ổn định. */
  today?: Date | string;
}

function ContactChannelCard({ contactEmail }: { contactEmail: string | null }) {
  return (
    <section
      aria-labelledby="contact-channel-title"
      className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-6"
    >
      <p className="font-sans text-label text-hojicha uppercase">Kênh liên hệ trực tiếp</p>
      <h2 id="contact-channel-title" className="mt-1.5 font-heading text-h3 text-ink">
        {contactEmail ? "Gửi thư cho tòa soạn" : "Hộp thư chung đang được hoàn thiện"}
      </h2>
      {contactEmail ? (
        <>
          <p className="mt-2 max-w-[60ch] font-prose text-body text-muted">
            Bạn có thể gửi email trực tiếp tới hộp thư chung của Matcha @ News:
          </p>
          <p className="mt-3">
            <a
              href={`mailto:${contactEmail}`}
              className="inline-flex min-h-11 items-center rounded-[var(--radius-xs)] font-sans text-ui font-medium break-all text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
            >
              {contactEmail}
            </a>
          </p>
          <p className="mt-2 font-sans text-caption text-muted">
            Mẹo: ghi rõ chủ đề như [Đính chính], [Góp ý] hoặc [Cộng tác] để tòa soạn xử lý nhanh
            hơn.
          </p>
        </>
      ) : (
        <>
          <p className="mt-2 max-w-[60ch] font-prose text-body text-muted">
            Tụi mình chưa mở địa chỉ email chính thức nên chưa thể nhận thư trực tiếp tại đây. Bạn
            quay lại trang này sau nhé — khi hộp thư sẵn sàng, địa chỉ sẽ hiện ngay ở đây.
          </p>
          <p className="mt-2 font-sans text-caption text-muted">
            Trong lúc chờ, bạn có thể đọc{" "}
            <Link href="/nguyen-tac-bien-tap" variant="inline">
              Nguyên tắc biên tập
            </Link>{" "}
            hoặc đăng ký{" "}
            <Link href="/ban-tin" variant="inline">
              Bản tin
            </Link>
            .
          </p>
        </>
      )}
    </section>
  );
}

function PageSection({ section }: { section: StaticPageSection }) {
  const headingId = `${section.id}-heading`;
  return (
    <section
      id={section.id}
      aria-labelledby={headingId}
      className="scroll-mt-28 border-t border-line pt-7 first:border-t-0 first:pt-0"
    >
      <h2 id={headingId} className="font-heading text-h2 text-ink">
        {section.heading}
      </h2>
      {section.paragraphs?.map((paragraph) => (
        <p key={paragraph} className="mt-3 max-w-[68ch] font-prose text-body-lg text-ink">
          {paragraph}
        </p>
      ))}
      {section.bullets && section.bullets.length > 0 ? (
        <ul className="mt-4 max-w-[68ch] list-disc space-y-2 pl-5 font-prose text-body text-ink marker:text-hojicha">
          {section.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}
      {section.links && section.links.length > 0 ? (
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {section.links.map((item) => (
            <li key={`${item.href}-${item.label}`}>
              <NextLink
                href={item.href}
                className="group flex h-full items-start justify-between gap-3 rounded-[var(--radius-sm)] border border-line bg-sheet px-4 py-3 transition-colors duration-[var(--duration-fast)] hover:bg-sunk"
              >
                <span className="min-w-0">
                  <span className="block font-sans text-ui font-medium text-ink group-hover:text-matcha">
                    {item.label}
                  </span>
                  {item.description ? (
                    <span className="mt-0.5 block font-sans text-caption text-muted">
                      {item.description}
                    </span>
                  ) : null}
                </span>
                <IconArrowRight
                  size={18}
                  aria-hidden="true"
                  className="mt-1 shrink-0 text-muted transition-transform duration-[var(--duration-fast)] group-hover:translate-x-0.5"
                />
              </NextLink>
            </li>
          ))}
        </ul>
      ) : null}
      {section.note ? (
        <p
          role="note"
          className="mt-4 max-w-[68ch] rounded-[var(--radius-sm)] border border-line bg-sunk px-4 py-3 font-sans text-caption text-muted"
        >
          {section.note}
        </p>
      ) : null}
    </section>
  );
}

export function StaticPageView({ data, siteUrl, today }: StaticPageViewProps) {
  const { content, relatedPages, contactEmail } = data;
  const mastheadDate = today ?? getCurrentDate();
  const breadcrumbs: BreadcrumbItem[] = [
    { label: "Trang chủ", href: "/" },
    { label: content.breadcrumbLabel },
  ];
  const jsonLd = buildStaticPageJsonLd({
    pageId: content.id,
    siteUrl,
    contactEmail,
  });

  return (
    <>
      <Masthead activeHref={content.path} date={mastheadDate} />

      <main id="main-content" className="bg-page text-ink">
        <div className={CONTAINER}>
          <Breadcrumb
            items={breadcrumbs}
            siteUrl={siteUrl}
            includeJsonLd={false}
            className="pt-5 pb-1 md:pt-7"
          />

          <header className="mt-5 border-b border-line pb-7 md:pb-9">
            <p className="font-sans text-label text-hojicha uppercase">{content.eyebrow}</p>
            <h1 className="mt-2 max-w-[22ch] font-heading text-display-lg text-ink">
              {content.title}
            </h1>
            {content.intro.map((paragraph, index) => (
              <p
                key={paragraph}
                className={cn(
                  "max-w-[64ch] text-muted",
                  index === 0 ? "mt-4 font-prose text-dek" : "mt-3 font-prose text-body-lg",
                )}
              >
                {paragraph}
              </p>
            ))}
          </header>

          <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-8 xl:gap-10">
            <div className="min-w-0 space-y-8 lg:col-span-8">
              {content.id === "lien-he" ? <ContactChannelCard contactEmail={contactEmail} /> : null}
              {content.sections.map((section) => (
                <PageSection key={section.id} section={section} />
              ))}
            </div>

            <aside
              aria-labelledby="static-pages-aside-title"
              className="min-w-0 lg:sticky lg:top-28 lg:col-span-4"
            >
              <section className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-6">
                <p className="font-sans text-label text-hojicha uppercase">Về tòa soạn</p>
                <h2 id="static-pages-aside-title" className="mt-2 font-heading text-h3 text-ink">
                  Trang liên quan
                </h2>
                <ul className="mt-3 space-y-0.5">
                  {relatedPages.map((item) => (
                    <li key={item.id}>
                      <NextLink
                        href={item.path}
                        className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 font-sans text-ui font-medium text-ink transition-colors duration-[var(--duration-fast)] hover:bg-sunk hover:text-matcha"
                      >
                        {item.label}
                        <IconArrowRight
                          size={16}
                          aria-hidden="true"
                          className="shrink-0 text-muted"
                        />
                      </NextLink>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 border-t border-line pt-3 font-sans text-caption text-muted">
                  Cập nhật ngày{" "}
                  <time dateTime={content.updatedAt}>{formatDateShort(content.updatedAt)}</time>
                </p>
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
      <JsonLd data={jsonLd} />
    </>
  );
}
