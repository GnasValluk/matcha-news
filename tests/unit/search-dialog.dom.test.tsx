// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SearchDialog,
  type SearchDialogProps,
  type SearchSuggestion,
} from "@/components/editorial/search-dialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const SUGGESTIONS: readonly SearchSuggestion[] = [
  { title: "Bài gợi ý một", href: "#matcha-mot", hint: "Đời sống · 2 phút đọc" },
  { title: "Bài gợi ý hai", href: "#matcha-hai", hint: "Công nghệ · 3 phút đọc" },
];

const OK_PAYLOAD = {
  items: [
    {
      id: "post-matcha",
      slug: "ba-phut-cho-mot-tach-matcha",
      title: "Ba phút cho một tách matcha",
      excerpt: "Nghi thức nhỏ buổi sáng",
      href: "/bai-viet/ba-phut-cho-mot-tach-matcha",
      category: { slug: "doi-song", name: "Đời sống", href: "/chu-de/doi-song" },
      authorName: "Ban Biên Tập",
      publishedAt: "2026-12-20T01:00:00.000Z",
      readingMinutes: 2,
    },
  ],
  nextCursor: null,
  total: 1,
};

interface Mounted {
  root: Root;
  container: HTMLElement;
  onOpenChange: ReturnType<typeof vi.fn>;
  cleanup: () => Promise<void>;
}

const mounted: Mounted[] = [];

async function mountDialog(props: Partial<SearchDialogProps> = {}): Promise<Mounted> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const onOpenChange = vi.fn();
  const element: ReactElement = (
    <SearchDialog
      open
      hotkey={false}
      onOpenChange={onOpenChange}
      trending={SUGGESTIONS}
      {...props}
    />
  );
  await act(async () => {
    root.render(element);
  });
  const entry: Mounted = {
    root,
    container,
    onOpenChange,
    cleanup: async () => {
      await act(async () => root.unmount());
      container.remove();
      const index = mounted.indexOf(entry);
      if (index >= 0) mounted.splice(index, 1);
    },
  };
  mounted.push(entry);
  return entry;
}

function getInput(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>('input[role="combobox"]');
  if (!input) throw new Error("Search input not rendered");
  return input;
}

async function typeInto(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function pressKey(target: HTMLElement, key: string): Promise<void> {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
}

afterEach(async () => {
  for (const entry of [...mounted]) await entry.cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("SearchDialog — tương tác thật trong jsdom (P2-07)", () => {
  it("shows trending when empty, debounces 200ms, loads API results and announces via role=status", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => OK_PAYLOAD,
    } as unknown as Response);
    vi.stubGlobal("fetch", fetchMock);

    const { onOpenChange } = await mountDialog();
    const body = document.body.textContent ?? "";
    expect(body).toContain("Đang được tìm");
    expect(body).toContain("Bài gợi ý một");
    expect(body).toContain("Bài gợi ý hai");
    const status = document.querySelector('[role="status"]');
    expect(status?.getAttribute("aria-live")).toBe("polite");
    expect(status?.textContent).toContain("Chọn gợi ý");
    expect(fetchMock).not.toHaveBeenCalled();

    const input = getInput();
    await typeInto(input, "machta");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("Đang tìm kiếm…");

    await act(async () => {
      await wait(100);
    });
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      await wait(160);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/search?q=machta&limit=8");
    expect(init.headers).toEqual({ Accept: "application/json" });
    expect(init.signal).toBeInstanceOf(AbortSignal);

    const link = document.querySelector<HTMLAnchorElement>(
      'a[href="/bai-viet/ba-phut-cho-mot-tach-matcha"]',
    );
    expect(link).not.toBeNull();
    expect(link?.textContent).toContain("Ba phút cho một tách matcha");
    expect(link?.textContent).toContain("Đời sống");
    expect(link?.textContent).toContain("2 phút đọc");
    expect(document.querySelector("#" + input.getAttribute("aria-controls"))).not.toBeNull();
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(document.querySelector('[role="status"]')?.textContent).toContain(
      "Tìm thấy 1 kết quả cho “machta”.",
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("aborts the previous request, ignores stale responses and resets debounce on every keystroke", async () => {
    const firstControllerSignals: AbortSignal[] = [];
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      const signal = init?.signal;
      if (signal) firstControllerSignals.push(signal);
      if (url.includes("q=mat&")) {
        return new Promise<Response>((_resolve, reject) => {
          signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => OK_PAYLOAD,
      } as unknown as Response);
    });
    vi.stubGlobal("fetch", fetchMock);

    await mountDialog();
    const input = getInput();
    await typeInto(input, "mat");
    await act(async () => {
      await wait(215);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/search?q=mat&limit=8");
    expect(firstControllerSignals[0]?.aborted).toBe(false);

    await typeInto(input, "matcha");
    expect(firstControllerSignals[0]?.aborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await wait(100);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await wait(140);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/search?q=matcha&limit=8");
    expect(document.body.textContent).toContain("Ba phút cho một tách matcha");
  });

  it("supports ArrowDown/ArrowUp/Enter navigation on suggestions", async () => {
    const { onOpenChange } = await mountDialog();
    const input = getInput();
    const options = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));
    expect(options()).toHaveLength(2);
    expect(options()[0]?.getAttribute("aria-selected")).toBe("true");
    expect(options()[1]?.getAttribute("aria-selected")).toBe("false");
    expect(input.getAttribute("aria-activedescendant")).toBe(options()[0]?.id);

    await pressKey(input, "ArrowDown");
    expect(options()[0]?.getAttribute("aria-selected")).toBe("false");
    expect(options()[1]?.getAttribute("aria-selected")).toBe("true");
    expect(input.getAttribute("aria-activedescendant")).toBe(options()[1]?.id);

    await pressKey(input, "ArrowDown");
    expect(options()[0]?.getAttribute("aria-selected")).toBe("true");

    await pressKey(input, "ArrowUp");
    expect(options()[1]?.getAttribute("aria-selected")).toBe("true");

    const anchor = document.querySelector<HTMLAnchorElement>('a[href="#matcha-hai"]');
    expect(anchor).not.toBeNull();
    await pressKey(input, "Enter");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows a friendly message and no-results state when the API fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn().mockRejectedValue(new Error("network down"));
    vi.stubGlobal("fetch", fetchMock);

    await mountDialog();
    const input = getInput();
    await typeInto(input, "khongtontai");
    await act(async () => {
      await wait(230);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const statusText = document.querySelector('[role="status"]')?.textContent ?? "";
    expect(statusText).toContain("Không thể tìm kiếm lúc này");
    expect(bodyText()).toContain("Chưa tìm được lúc này");
    expect(bodyText()).toContain("Tìm toàn trang");
    const logged = consoleError.mock.calls.flat().join(" ");
    expect(logged).toContain("search unavailable");
    expect(logged).not.toContain("network down");
  });

  it("never calls fetch when searchEndpoint is null (lab demo mode)", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await mountDialog({ searchEndpoint: null });
    expect(document.body.textContent).toContain("Bài gợi ý một");

    const input = getInput();
    await typeInto(input, "hai");
    await act(async () => {
      await wait(240);
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.querySelector('a[href="#matcha-hai"]')).not.toBeNull();
  });
});

function bodyText(): string {
  return document.body.textContent ?? "";
}
