"use client";

import NextLink from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import { Dialog, DialogContent, DialogTrigger, EmptyState, IconSearch, cn } from "@/components/ui";
import { normalizeSearchText } from "@/lib/search/normalize";
import { SITE_SECTIONS } from "@/lib/site";

export interface SearchSuggestion {
  title: string;
  href: string;
  /** Nhãn phụ ngắn (chuyên mục, tác giả, thời lượng đọc…). */
  hint?: string;
}

export interface SearchSuggestionGroup {
  label: string;
  items: readonly SearchSuggestion[];
}

/** Gợi ý mặc định khi chưa có dữ liệu trending: 5 chuyên mục thật của tòa soạn. */
export const DEFAULT_SEARCH_TRENDING: readonly SearchSuggestion[] = SITE_SECTIONS.map(
  (section) => ({
    title: section.name,
    href: section.href,
    hint: section.description,
  }),
);

export interface SearchDialogProps {
  /** Nút mở hộp thoại (tuỳ chọn). Bỏ trống nếu điều khiển bằng `open`/`onOpenChange`. */
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Nhóm kết quả gợi ý (P2-07 sẽ nối dữ liệu tìm kiếm thật). */
  groups?: readonly SearchSuggestionGroup[];
  /** Gợi ý "đang được tìm" khi ô tìm còn trống. */
  trending?: readonly SearchSuggestion[];
  searchAction?: string;
  placeholder?: string;
  title?: string;
  description?: string;
  /** Bật phím tắt toàn cục ⌘K / Ctrl+K (tắt khi có nhiều hộp thoại cùng trang). */
  hotkey?: boolean;
}

function matchSuggestion(item: SearchSuggestion, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const haystack = normalizeSearchText(`${item.title} ${item.hint ?? ""}`);
  return normalizedQuery.split(" ").every((token) => haystack.includes(token));
}

/**
 * Hộp thoại tìm kiếm (Radix Dialog): mở bằng nút hoặc ⌘K / Ctrl+K, gợi ý
 * "đang được tìm", lọc kết quả nhóm, phím ↑↓ chọn — Enter mở, Esc đóng và trả focus.
 * Chỉ là vỏ giao diện; backend /tim-kiem và dữ liệu thật nối ở P2-07.
 */
export function SearchDialog({
  trigger,
  open,
  onOpenChange,
  groups = [],
  trending = DEFAULT_SEARCH_TRENDING,
  searchAction = "/tim-kiem",
  placeholder = "Tìm bài viết, chủ đề, tác giả…",
  title = "Tìm kiếm",
  description = "Tìm trên Matcha @ News — kết quả sẽ được lọc theo tiêu đề và chuyên mục.",
  hotkey = true,
}: SearchDialogProps) {
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const savedFocus = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  const controlled = open !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const isOpen = controlled ? open : uncontrolledOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!next) {
        setQuery("");
        setActiveIndex(0);
      }
      if (!controlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange],
  );

  // Lưu phần tử đang focus trước khi mở để trả lại khi đóng (kể cả mở bằng phím tắt).
  useEffect(() => {
    if (isOpen && !wasOpen.current && typeof document !== "undefined") {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active !== document.body) savedFocus.current = active;
    }
    wasOpen.current = isOpen;
  }, [isOpen]);

  // Phím tắt toàn cục ⌘K / Ctrl+K để mở/đóng nhanh.
  useEffect(() => {
    if (!hotkey) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!isOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hotkey, isOpen, setOpen]);

  const normalizedQuery = normalizeSearchText(query);

  const visibleGroups = useMemo(
    () =>
      groups
        .map((group) => ({
          label: group.label,
          items: group.items.filter((item) => matchSuggestion(item, normalizedQuery)),
        }))
        .filter((group) => group.items.length > 0),
    [groups, normalizedQuery],
  );

  const visibleTrending = useMemo(
    () => trending.filter((item) => matchSuggestion(item, normalizedQuery)),
    [trending, normalizedQuery],
  );

  const flatItems = useMemo<readonly SearchSuggestion[]>(() => {
    if (!normalizedQuery) return visibleTrending;
    const flat = visibleGroups.flatMap((group) => group.items);
    // Chưa có nhóm kết quả backend thì các gợi ý trending khớp truy vấn đóng vai trò kết quả tạm.
    return flat.length > 0 ? flat : visibleTrending;
  }, [normalizedQuery, visibleGroups, visibleTrending]);

  const hasResults = flatItems.length > 0;
  const safeActiveIndex = hasResults ? Math.min(activeIndex, flatItems.length - 1) : -1;
  const optionId = (index: number) => `${listboxId}-option-${index}`;

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      // Enter khi đã chọn một gợi ý thì mở gợi ý đó; ngược lại để form submit
      // GET /tim-kiem (nút "Tìm toàn trang" cũng luôn submit như vậy).
      if (event.nativeEvent.isComposing) return;
      if (hasResults && safeActiveIndex >= 0) {
        event.preventDefault();
        linkRefs.current[safeActiveIndex]?.click();
      }
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!hasResults) return;
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => {
        const bounded = Math.min(current, flatItems.length - 1);
        return (bounded + step + flatItems.length) % flatItems.length;
      });
    }
  };

  const option = (item: SearchSuggestion, index: number) => {
    const optionKey = index;
    return (
      <li
        key={`${item.href}-${item.title}`}
        id={optionId(optionKey)}
        role="option"
        aria-selected={safeActiveIndex === optionKey}
      >
        <NextLink
          ref={(node) => {
            linkRefs.current[optionKey] = node;
          }}
          href={item.href}
          onMouseEnter={() => setActiveIndex(optionKey)}
          onClick={() => setOpen(false)}
          className={cn(
            "flex min-h-11 flex-col justify-center gap-0.5 rounded-[var(--radius-sm)] px-3 py-2",
            "font-sans text-ui text-ink transition-colors duration-[var(--duration-fast)]",
            safeActiveIndex === optionKey ? "bg-matcha-soft" : "hover:bg-sunk",
          )}
        >
          <span className="font-medium">{item.title}</span>
          {item.hint ? <span className="text-caption text-muted">{item.hint}</span> : null}
        </NextLink>
      </li>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent
        size="lg"
        title={title}
        description={description}
        closeLabel="Đóng tìm kiếm"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          setQuery("");
          setActiveIndex(0);
          inputRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          const target = savedFocus.current;
          if (!target || !target.isConnected) return;
          event.preventDefault();
          savedFocus.current = null;
          target.focus();
        }}
      >
        <form
          role="search"
          aria-label="Tìm kiếm trên Matcha @ News"
          action={searchAction}
          method="get"
          className="space-y-4"
        >
          <div className="relative">
            <IconSearch
              size={22}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
            />
            <input
              ref={inputRef}
              type="search"
              name="q"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleInputKeyDown}
              role="combobox"
              aria-label="Từ khoá tìm kiếm"
              aria-expanded={hasResults}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={safeActiveIndex >= 0 ? optionId(safeActiveIndex) : undefined}
              placeholder={placeholder}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              className="min-h-14 w-full rounded-[var(--radius-sm)] border border-ink bg-sheet py-2 pr-4 pl-12 font-heading text-h3 text-ink placeholder:text-muted"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-sans text-caption text-muted">
            <p>
              <kbd className="rounded-[var(--radius-xs)] border border-line px-1.5 py-0.5">↑</kbd>{" "}
              <kbd className="rounded-[var(--radius-xs)] border border-line px-1.5 py-0.5">↓</kbd>{" "}
              chọn ·{" "}
              <kbd className="rounded-[var(--radius-xs)] border border-line px-1.5 py-0.5">
                Enter
              </kbd>{" "}
              mở ·{" "}
              <kbd className="rounded-[var(--radius-xs)] border border-line px-1.5 py-0.5">Esc</kbd>{" "}
              đóng
            </p>
            <p aria-hidden="true">⌘K / Ctrl+K</p>
          </div>

          {normalizedQuery === "" ? (
            <div className="space-y-4">
              {visibleTrending.length > 0 ? (
                <section aria-labelledby={`${listboxId}-trending-title`}>
                  <h3
                    id={`${listboxId}-trending-title`}
                    className="font-sans text-label text-hojicha uppercase"
                  >
                    Đang được tìm
                  </h3>
                  <ul
                    id={listboxId}
                    role="listbox"
                    aria-label="Đang được tìm"
                    className="mt-2 space-y-0.5"
                  >
                    {visibleTrending.map((item, index) => option(item, index))}
                  </ul>
                </section>
              ) : null}

              {visibleGroups.length > 0 ? (
                <div className="space-y-4">
                  {visibleGroups.map((group) => (
                    <section key={group.label}>
                      <h3 className="font-sans text-label text-hojicha uppercase">{group.label}</h3>
                      <ul className="mt-2 grid gap-0.5 sm:grid-cols-2">
                        {group.items.map((item) => (
                          <li key={`${item.href}-${item.title}`}>
                            <NextLink
                              href={item.href}
                              onClick={() => setOpen(false)}
                              className="flex min-h-11 flex-col justify-center gap-0.5 rounded-[var(--radius-sm)] px-3 py-2 font-sans text-ui text-ink hover:bg-sunk"
                            >
                              <span className="font-medium">{item.title}</span>
                              {item.hint ? (
                                <span className="text-caption text-muted">{item.hint}</span>
                              ) : null}
                            </NextLink>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              ) : null}
            </div>
          ) : visibleGroups.length > 0 ? (
            <div className="space-y-4" id={listboxId} role="listbox" aria-label="Kết quả gợi ý">
              {visibleGroups.map((group) => {
                const offset = visibleGroups
                  .slice(0, visibleGroups.indexOf(group))
                  .reduce((total, current) => total + current.items.length, 0);
                return (
                  <section key={group.label}>
                    <h3 className="font-sans text-label text-hojicha uppercase">{group.label}</h3>
                    <ul className="mt-2 space-y-0.5">
                      {group.items.map((item, index) => option(item, offset + index))}
                    </ul>
                  </section>
                );
              })}
            </div>
          ) : hasResults ? (
            <div className="space-y-2">
              <h3 className="font-sans text-label text-hojicha uppercase">Gợi ý khớp</h3>
              <ul id={listboxId} role="listbox" aria-label="Gợi ý khớp" className="space-y-0.5">
                {visibleTrending.map((item, index) => option(item, index))}
              </ul>
            </div>
          ) : (
            <div id={listboxId} role="listbox" aria-label="Không có kết quả">
              <EmptyState
                scene="search-empty"
                headingLevel="h3"
                title="Chưa tìm thấy bài phù hợp"
                description="Thử từ khoá ngắn hơn hoặc không dấu. Bạn vẫn có thể gửi tìm kiếm đầy đủ bên dưới."
                className="max-w-sm py-4"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="font-sans text-caption text-muted">
              {normalizedQuery === ""
                ? "Chọn gợi ý hoặc nhập từ khoá để tìm toàn trang."
                : hasResults
                  ? `Tìm thấy ${flatItems.length} gợi ý cho “${query.trim()}”.`
                  : "Không có gợi ý nào khớp — bấm tìm để xem toàn bộ kết quả."}
            </p>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-sm)] bg-matcha px-4 font-sans text-ui font-semibold text-on-matcha transition-colors duration-[var(--duration-fast)] hover:bg-matcha-hover"
            >
              <IconSearch size={18} aria-hidden="true" />
              Tìm toàn trang
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
