import Image from "next/image";
import NextLink from "next/link";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { getCurrentSiteYear } from "@/lib/date";
import { MASCOT_ASSETS, MASCOT_DIMENSIONS, MASCOT_SCENES } from "@/lib/mascot";
import {
  SITE_COLOPHON,
  SITE_DESCRIPTION,
  SITE_FOOTER_GROUPS,
  SITE_NAME,
  SITE_SIGNATURE,
  type SiteFooterGroup,
  type SiteNavItem,
} from "@/lib/site";
import { cn } from "@/components/ui/cn";

export interface FooterProps {
  /** 3 nhóm link hữu ích; mặc định lấy từ SITE_FOOTER_GROUPS. */
  groups?: readonly SiteFooterGroup[];
  year?: number;
  colophon?: string;
  signature?: string;
  /** Chỉ truyền link mạng xã hội thật khi đã có tài khoản chính thức. */
  socialLinks?: readonly SiteNavItem[];
  homeHref?: string;
  showMascot?: boolean;
  className?: string;
}

const SLEEP_SCENE = MASCOT_SCENES.find((scene) => scene.id === "sleep-footer");

/**
 * Footer colophon trên nền đảo: wordmark, mô tả, 3 nhóm link thật sự hữu ích,
 * Matchi ngủ trên chồng báo và dòng "Made with matcha & care". Không nhồi link SEO.
 * Server component — không tương tác, focus ring sáng nhờ lớp `.on-inverse`.
 */
export function Footer({
  groups = SITE_FOOTER_GROUPS,
  year,
  colophon = SITE_COLOPHON,
  signature = SITE_SIGNATURE,
  socialLinks,
  homeHref = "/",
  showMascot = true,
  className,
}: FooterProps) {
  const yearValue = year ?? getCurrentSiteYear();
  return (
    <footer
      className={cn(
        "on-inverse footer-rule border-t bg-[var(--color-inverse-surface)] text-[var(--color-on-inverse)]",
        className,
      )}
    >
      <span aria-hidden="true" className="torn-edge footer-torn" />
      <div className="mx-auto max-w-[var(--container)] px-4 py-12 md:py-16 xl:px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <NextLink
              href={homeHref}
              aria-label={`${SITE_NAME} — Trang chủ`}
              className="inline-flex rounded-[var(--radius-xs)]"
            >
              {/* Nền footer luôn tối ở cả hai theme (matcha-900 / paper tối) nên dùng bản chữ sáng. */}
              <Image
                src={BRAND_ASSETS.wordmarkHorizontalDark}
                alt=""
                aria-hidden="true"
                width={BRAND_DIMENSIONS.wordmarkHorizontal.width}
                height={BRAND_DIMENSIONS.wordmarkHorizontal.height}
                unoptimized
                className="h-9 w-auto"
              />
            </NextLink>
            <p className="mt-4 max-w-md font-prose text-body text-[var(--color-on-inverse-muted)]">
              {SITE_DESCRIPTION}
            </p>
            <p className="mt-3 font-sans text-label text-[var(--color-on-inverse-accent)] uppercase">
              {signature}
            </p>

            {showMascot && SLEEP_SCENE ? (
              <div className="mt-8 flex items-end gap-4">
                <Image
                  src={MASCOT_ASSETS.sceneSleepFooter}
                  alt={SLEEP_SCENE.alt}
                  width={MASCOT_DIMENSIONS.scene.width}
                  height={MASCOT_DIMENSIONS.scene.height}
                  unoptimized
                  className="h-auto w-40 shrink-0 sm:w-48"
                />
                <p className="max-w-[15rem] pb-2 font-sans text-caption text-[var(--color-on-inverse-muted)]">
                  Matchi ngủ trên chồng báo. Hẹn gặp bạn ở số sau — nhớ đọc chậm thôi nhé.
                </p>
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-7">
            <nav aria-label="Liên kết chân trang">
              <div className="grid gap-8 sm:grid-cols-3">
                {groups.map((group, index) => (
                  <section key={group.title} aria-labelledby={`footer-group-${index}`}>
                    <h2
                      id={`footer-group-${index}`}
                      className="font-sans text-label text-[var(--color-on-inverse-accent)] uppercase"
                    >
                      {group.title}
                    </h2>
                    <ul className="mt-3 space-y-0.5">
                      {group.links.map((link) => (
                        <li key={`${link.href}-${link.label}`}>
                          <NextLink
                            href={link.href}
                            className="inline-flex min-h-10 items-center rounded-[var(--radius-xs)] font-sans text-ui text-[var(--color-on-inverse-muted)] transition-colors duration-[var(--duration-fast)] hover:text-[var(--color-on-inverse)] hover:underline hover:decoration-[1.5px] hover:underline-offset-4"
                          >
                            {link.label}
                          </NextLink>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </nav>

            {socialLinks && socialLinks.length > 0 ? (
              <div className="footer-rule mt-8 border-t pt-6">
                <h2 className="font-sans text-label text-[var(--color-on-inverse-accent)] uppercase">
                  Theo dõi
                </h2>
                <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                  {socialLinks.map((link) => (
                    <li key={`${link.href}-${link.label}`}>
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center rounded-[var(--radius-xs)] font-sans text-ui text-[var(--color-on-inverse-muted)] hover:text-[var(--color-on-inverse)] hover:underline hover:decoration-[1.5px] hover:underline-offset-4"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        <div className="footer-rule mt-10 flex flex-col gap-2 border-t pt-6 font-sans text-caption text-[var(--color-on-inverse-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {yearValue} {SITE_NAME} · {colophon}
          </p>
          <p>{signature}</p>
        </div>
      </div>
    </footer>
  );
}
