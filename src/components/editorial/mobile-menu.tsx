"use client";

import NextLink from "next/link";
import { useEffect, useId, useState } from "react";
import { cn } from "@/components/ui/cn";
import { IconMoon } from "@/components/ui/icons";
import { Sheet, SheetClose, SheetContent } from "@/components/ui/sheet";
import { SITE_TAGLINE, type SiteNavItem, type SiteSection } from "@/lib/site";

export interface MobileMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nav: readonly SiteNavItem[];
  sections: readonly SiteSection[];
  activeHref?: string;
  onToggleTheme: () => void;
}

/**
 * Menu di động (Sheet Radix) nạp lười ở lần mở đầu tiên để Radix Dialog
 * không nằm trong JS ban đầu của mọi trang.
 */
export function MobileMenu({
  open,
  onOpenChange,
  nav,
  sections,
  activeHref,
  onToggleTheme,
}: MobileMenuProps) {
  const uid = useId();
  const sectionsTitleId = `${uid}-sections-title`;
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const sync = () => setDark(document.documentElement.dataset.theme === "dark");
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  const isActive = (href: string) =>
    activeHref !== undefined &&
    (href === "/" ? activeHref === "/" : activeHref === href || activeHref.startsWith(`${href}/`));

  const themeButtonClass =
    "inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] px-2.5 font-sans text-caption font-medium transition-colors duration-[var(--duration-fast)]";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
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
          <h2 id={sectionsTitleId} className="px-3 font-sans text-label text-hojicha uppercase">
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
                    <span className="font-sans text-ui font-medium text-ink">{section.name}</span>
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
            onClick={onToggleTheme}
            aria-pressed={dark}
            className={cn(themeButtonClass, "justify-start px-3 text-ink hover:bg-matcha-soft")}
          >
            <IconMoon size={20} aria-hidden="true" />
            Quán đêm
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
