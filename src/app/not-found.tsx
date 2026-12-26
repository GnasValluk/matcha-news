import type { Metadata } from "next";
import Image from "next/image";
import NextLink from "next/link";
import { Footer } from "@/components/editorial/footer";
import { Masthead } from "@/components/editorial/masthead";
import { cn } from "@/components/ui/cn";
import { BUTTON_SIZE_CLASS, BUTTON_VARIANT_CLASS } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
import { ROBOTS_NOINDEX_FOLLOW, ROBOTS_NOINDEX_NOFOLLOW } from "@/features/seo/indexability";
import { MASCOT_ASSETS, MASCOT_DIMENSIONS, MASCOT_SCENES } from "@/lib/mascot";
import { siteIsIndexable } from "@/lib/site-indexing";

export const metadata: Metadata = {
  title: "Không tìm thấy trang",
  description:
    "Trang bạn tìm không tồn tại hoặc đã được chuyển đi nơi khác. Cùng quay về trang chủ Matcha @ News nhé.",
  robots: siteIsIndexable() ? ROBOTS_NOINDEX_FOLLOW : ROBOTS_NOINDEX_NOFOLLOW,
};

const LOST_SCENE = MASCOT_SCENES.find((scene) => scene.id === "lost-404");

const CTA_BASE =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-sm)] font-sans font-semibold transition-[background-color,color,border-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)]";

/**
 * Trang 404 (P2-09) — server component, dùng Matchi scene `lost-404` mang nghĩa
 * (có alt tiếng Việt), một `<h1>`, CTA về trang chủ / tìm kiếm và link nhanh.
 */
export default function NotFound() {
  return (
    <>
      <Masthead />

      <main id="main-content" className="bg-page text-ink">
        <div className="mx-auto w-full max-w-[var(--container)] px-5 py-12 md:px-8 md:py-20 xl:px-6">
          <section
            aria-labelledby="not-found-title"
            className="mx-auto flex max-w-2xl flex-col items-center text-center"
          >
            <p className="font-sans text-label text-hojicha uppercase">
              Lỗi 404 · Không tìm thấy trang
            </p>
            <Image
              src={MASCOT_ASSETS.sceneLost404}
              alt={
                LOST_SCENE?.alt ??
                "Matchi áy náy ngồi giữa các tờ báo xếp lộn, cầm bản đồ và chén trà"
              }
              width={MASCOT_DIMENSIONS.scene.width}
              height={MASCOT_DIMENSIONS.scene.height}
              unoptimized
              priority
              className="mt-6 h-auto w-full max-w-[260px] md:max-w-[320px]"
            />
            <h1 id="not-found-title" className="mt-6 font-heading text-h1 text-ink">
              Trang này lạc giữa chồng báo cũ rồi
            </h1>
            <p className="mx-auto mt-3 max-w-[54ch] font-prose text-body-lg text-muted">
              Có thể đường dẫn đã đổi hoặc bài viết không còn ở đây. Đừng lo — Matchi đã gấp lại tờ
              báo và đưa bạn về đúng lối.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <NextLink
                href="/"
                className={cn(CTA_BASE, BUTTON_VARIANT_CLASS.primary, BUTTON_SIZE_CLASS.md)}
              >
                Về trang chủ
              </NextLink>
              <NextLink
                href="/tim-kiem"
                className={cn(CTA_BASE, BUTTON_VARIANT_CLASS.secondary, BUTTON_SIZE_CLASS.md)}
              >
                Tìm bài viết
              </NextLink>
            </div>
            <nav aria-label="Đi tới mục khác" className="mt-8">
              <p className="font-sans text-label text-hojicha uppercase">Hoặc ghé qua</p>
              <ul className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1">
                <li>
                  <Link href="/xu-huong" variant="muted">
                    Xu hướng
                  </Link>
                </li>
                <li>
                  <Link href="/#chu-de" variant="muted">
                    Chuyên mục
                  </Link>
                </li>
                <li>
                  <Link href="/ban-tin" variant="muted">
                    Bản tin
                  </Link>
                </li>
                <li>
                  <Link href="/gioi-thieu" variant="muted">
                    Giới thiệu
                  </Link>
                </li>
              </ul>
            </nav>
          </section>
        </div>
      </main>

      <Footer />
    </>
  );
}
