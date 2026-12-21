"use client";

import { THEME_STORAGE_KEY } from "@/lib/theme";

/** Nút mẫu để thử dark theme "Quán đêm" trong /lab. */
export function ThemeToggle() {
  function toggleTheme() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // localStorage có thể bị chặn (chế độ riêng tư) — đổi theme trong phiên vẫn hoạt động.
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Bật/tắt chế độ tối (Quán đêm)"
      className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-sm)] border border-line bg-sheet px-4 py-2 font-sans text-ui font-medium text-ink transition-colors duration-[var(--duration-fast)] hover:border-ink"
    >
      <span
        aria-hidden="true"
        className="size-2.5 rounded-full bg-matcha shadow-[0_0_0_3px_var(--color-accent-soft)]"
      />
      Quán đêm
    </button>
  );
}
