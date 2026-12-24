"use client";

import Image from "next/image";
import NextLink from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState } from "react";
import {
  IconButton,
  IconMenu,
  IconMoon,
  IconSearch,
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
  cn,
} from "@/components/ui";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { formatDateLong, getCurrentDate, toSiteIsoString } from "@/lib/date";
import {
  SITE_NAV,
  SITE_SECTIONS,
  SITE_TAGLINE,
  type SiteNavItem,
  type SiteSection,
} from "@/lib/site";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import type { SearchSuggestion, SearchSuggestionGroup } from "./search-dialog";

// Hộp tìm kiếm nạp lười (chunk riêng) ở lần mở đầu tiên để giảm JS ban đầu.
const SearchDialog = dynamic(() => import("./search-dialog").then((mod) => mod.SearchDialog), {
  ssr: false,
});

export interface MastheadProps {
  nav?: readonly SiteNavItem[];
  sections?: readonly SiteSection[];
  /** Ngày hiển thị trên thanh trên (UTC hoặc ISO); mặc định hôm nay theo giờ Việt Nam. */
  date?: Date | string;
  /** Nhãn số kỳ, ví dụ "Số 12 · 2026" — bỏ trống nếu chưa có số kỳ. */
  issueLabel?: string;
  /** href đang active để đánh dấu aria-current="page" (server truyền vào). */
  activeHref?: string;
  homeHref?: string;
  searchGroups?: readonly SearchSuggestionGroup[];
  searchTrending?: readonly SearchSuggestion[];
  /** Tắt phím tắt ⌘K/Ctrl+K của hộp tìm kiếm (khi trang có nhiều Masthead/demo). */
  searchHotkey?: boolean;
  className?: string;
}

type ThemeName = "light" | "dark";

/**
 * Masthead tạp chí: thanh ngày + số kỳ + tìm kiếm + "Quán đêm", hàng chính
 * wordmark + điều hướng. Sticky và tự gọn khi cuộn; mobile mở menu toàn màn hình
 * bằng Sheet (bẫy focus, Esc, trả focus). Không dùng glassmorphism/backdrop-blur.
 */
export function Masthead({
  nav = SITE_NAV,
  sections = SITE_SECTIONS,
  date,
  issueLabel,
  activeHref,
  homeHref = "/",
  searchGroups,
  searchTrending,
  searchHotkey = true,
  className,
}: MastheadProps) {
  const [compact, setCompact] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMounted, setSearchMounted] = useState(false);
  const openSearch = () => {
    setSearchMounted(true);
    setSearchOpen(true);
  };
  const uid = useId();
  const sectionsTitleId = `${uid}-sections-title`;
  const themeButtons = useRef<Array<HTMLButtonElement | null>>([]);

  const setThemeButton = (index: number, node: HTMLButtonElement | null) => {
    themeButtons.current[index] = node;
    if (node) {
      node.setAttribute("aria-pressed", String(document.documentElement.dataset.theme === "dark"));
    }
  };

  // Đồng bộ trạng thái nút theo theme script đã đặt trước khi hydrate, và theo
  // mọi thay đổi theme khác (ví dụ nút "Quán đêm" ở /lab) qua MutationObserver.
  useEffect(() => {
    const sync = () => {
      const isDark = document.documentElement.dataset.theme === "dark";
      for (const button of themeButtons.current) {
        button?.setAttribute("aria-pressed", String(isDark));
      }
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 48);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Phím tắt toàn cục ⌘K / Ctrl+K ngay cả khi dialog chưa được nạp.
  useEffect(() => {
    if (!searchHotkey) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (searchOpen) {
          setSearchOpen(false);
        } else {
          setSearchMounted(true);
          setSearchOpen(true);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchHotkey, searchOpen]);

  const dateValue = date ?? getCurrentDate();
  const dateLabel = formatDateLong(dateValue);
  const dateIso = toSiteIsoString(dateValue);

  const toggleTheme = () => {
    const root = document.documentElement;
    const next: ThemeName = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Trình duyệt chặn localStorage (chế độ riêng tư) — vẫn đổi theme trong phiên.
    }
    for (const button of themeButtons.current) {
      button?.setAttribute("aria-pressed", String(next === "dark"));
    }
  };

  const isActive = (href: string) =>
    activeHref !== undefined &&
    (href === "/" ? activeHref === "/" : activeHref === href || activeHref.startsWith(`${href}/`));

  const themeButtonClass =
    "inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] px-2.5 font-sans text-caption font-medium transition-colors duration-[var(--duration-fast)]";

  const navLinkClass = (href: string, spacing = "px-3") =>
    cn(
      "inline-flex min-h-11 items-center rounded-[var(--radius-sm)] font-sans text-ui font-medium transition-colors duration-[var(--duration-fast)]",
      spacing,
      isActive(href)
        ? "text-matcha underline decoration-[1.5px] underline-offset-4"
        : "text-ink hover:bg-matcha-soft hover:text-matcha",
    );

  return (
    <>
      <header
        data-compact={compact ? "true" : undefined}
        className={cn(
          "masthead sticky top-0 z-[var(--z-header)] border-b border-line bg-page",
          className,
        )}
      >
        <div className="masthead-top border-b border-line">
          <div>
            <div className="mx-auto flex max-w-[var(--container)] items-center justify-between gap-4 px-4 py-1.5 font-sans text-caption text-muted xl:px-6">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <time dateTime={dateIso}>{dateLabel}</time>
                {issueLabel ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{issueLabel}</span>
                  </>
                ) : null}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={openSearch}
                  className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] px-2.5 font-sans text-caption font-medium text-ink transition-colors duration-[var(--duration-fast)] hover:bg-matcha-soft"
                >
                  <IconSearch size={18} aria-hidden="true" />
                  Tìm kiếm
                  <kbd className="rounded-[var(--radius-xs)] border border-line px-1.5 py-0.5 font-sans text-caption text-muted">
                    ⌘K
                  </kbd>
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-pressed="false"
                  aria-label="Bật/tắt nền tối Quán đêm"
                  ref={(node) => setThemeButton(0, node)}
                  className={cn(themeButtonClass, "text-ink hover:bg-matcha-soft")}
                >
                  <IconMoon size={18} aria-hidden="true" />
                  Quán đêm
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="masthead-main mx-auto flex max-w-[var(--container)] items-center justify-between gap-3 px-4 py-2.5 xl:px-6">
          <div className="flex items-center gap-1 md:hidden">
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <IconButton aria-label="Mở menu" variant="ghost">
                  <IconMenu />
                </IconButton>
              </SheetTrigger>
              <SheetContent
                side="right"
                title="Matcha @ News"
                description={SITE_TAGLINE}
                closeLabel="Đóng menu"
                className="masthead-sheet"
              >
                <nav aria-label="Điều hướng chính trong menu">
                  <ul className="space-y-1">
                    {nav.map((item) => (
                      <li key={`${item.href}-${item.label}`}>
                        <SheetClose asChild>
                          <NextLink
                            href={item.href}
                            aria-current={isActive(item.href) ? "page" : undefined}
                            className={cn(
                              "flex min-h-12 items-center rounded-[var(--radius-sm)] px-3 font-heading text-h3",
                              isActive(item.href)
                                ? "bg-matcha-soft text-matcha"
                                : "text-ink hover:bg-sunk",
                            )}
                          >
                            {item.label}
                          </NextLink>
                        </SheetClose>
                      </li>
                    ))}
                  </ul>
                </nav>

                <section aria-labelledby={sectionsTitleId} className="mt-7">
                  <h2
                    id={sectionsTitleId}
                    className="px-3 font-sans text-label text-hojicha uppercase"
                  >
                    Chủ đề
                  </h2>
                  <ul className="mt-2 space-y-0.5">
                    {sections.map((section) => (
                      <li key={section.slug}>
                        <SheetClose asChild>
                          <NextLink
                            href={section.href}
                            className="flex min-h-11 flex-col justify-center rounded-[var(--radius-sm)] px-3 py-1.5 hover:bg-sunk"
                          >
                            <span className="font-sans text-ui font-medium text-ink">
                              {section.name}
                            </span>
                            <span className="font-sans text-caption text-muted">
                              {section.description}
                            </span>
                          </NextLink>
                        </SheetClose>
                      </li>
                    ))}
                  </ul>
                </section>

                <div className="mt-7 flex flex-col gap-2 border-t border-line pt-5">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-pressed="false"
                    ref={(node) => setThemeButton(1, node)}
                    className={cn(
                      themeButtonClass,
                      "justify-start px-3 text-ink hover:bg-matcha-soft",
                    )}
                  >
                    <IconMoon size={20} aria-hidden="true" />
                    Quán đêm
                  </button>
                </div>
              </SheetContent>
            </Sheet>
          </div>

          <div className="min-w-0 flex-1 lg:flex-none">
            <NextLink
              href={homeHref}
              aria-label="Matcha @ News — Trang chủ"
              className="inline-flex items-center rounded-[var(--radius-xs)]"
            >
              <Image
                src={BRAND_ASSETS.wordmarkHorizontalLight}
                alt=""
                aria-hidden="true"
                width={BRAND_DIMENSIONS.wordmarkHorizontal.width}
                height={BRAND_DIMENSIONS.wordmarkHorizontal.height}
                priority
                unoptimized
                className="masthead-wordmark w-auto dark:hidden"
              />
              <Image
                src={BRAND_ASSETS.wordmarkHorizontalDark}
                alt=""
                aria-hidden="true"
                width={BRAND_DIMENSIONS.wordmarkHorizontal.width}
                height={BRAND_DIMENSIONS.wordmarkHorizontal.height}
                priority
                unoptimized
                className="masthead-wordmark hidden w-auto dark:block"
              />
            </NextLink>
          </div>

          <nav
            aria-label="Điều hướng chính (rút gọn)"
            className="hidden items-center gap-0.5 md:flex lg:hidden"
          >
            {nav.slice(0, 4).map((item) => (
              <NextLink
                key={`${item.href}-${item.label}`}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={navLinkClass(item.href, "px-2.5")}
              >
                {item.label}
              </NextLink>
            ))}
          </nav>

          <nav aria-label="Điều hướng chính" className="hidden items-center gap-0.5 lg:flex">
            {nav.map((item) => (
              <NextLink
                key={`${item.href}-${item.label}`}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={navLinkClass(item.href)}
              >
                {item.label}
              </NextLink>
            ))}
          </nav>

          <IconButton aria-label="Mở tìm kiếm" variant="ghost" onClick={openSearch}>
            <IconSearch />
          </IconButton>
        </div>
      </header>

      {searchMounted ? (
        <SearchDialog
          open={searchOpen}
          onOpenChange={setSearchOpen}
          groups={searchGroups}
          trending={searchTrending}
          hotkey={false}
        />
      ) : null}
    </>
  );
}
