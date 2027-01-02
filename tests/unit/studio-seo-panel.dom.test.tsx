// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  StudioEditablePost,
  StudioEditorMediaList,
  StudioSeoSaveRequest,
  StudioSeoSaveResult,
} from "@/features/studio/types";

const { saveMock, refreshMock } = vi.hoisted(() => ({
  saveMock: vi.fn(),
  refreshMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock("@/features/studio/seo-actions", () => ({
  saveStudioSeoAction: saveMock,
}));

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    width,
    height,
    className,
  }: {
    src: string;
    alt: string;
    width?: number;
    height?: number;
    className?: string;
  }) => (
    // eslint-disable-next-line @next/next/no-img-element -- stub test thay cho next/image
    <img src={src} alt={alt} width={width} height={height} className={className} />
  ),
}));

import { StudioSeoPanel } from "@/features/studio/seo-panel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const POST_ID = "22222222-2222-4222-8222-222222222222";
const COVER_ID = "33333333-3333-4333-8333-333333333333";
const OG_ID = "44444444-4444-4444-8444-444444444444";

const LEAD_45_WORDS =
  "Trà sữa mùa đông ở Hà Nội đang trở thành thói quen của nhiều người trẻ mỗi khi gió lạnh tràn về. Quán nhỏ trong ngõ phố cổ luôn đông khách từ sáng sớm bởi hương trà ấm áp và vị ngọt dịu vừa phải.";
const VALID_DESCRIPTION =
  "Trà sữa mùa đông ở Hà Nội được nhiều bạn trẻ yêu thích bởi vị ấm, dễ uống. Dưới đây là kinh nghiệm chọn quán ngon, topping phù hợp và cách giữ ấm khi dạo phố.";

const READY_DOC = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: LEAD_45_WORDS }] },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Mục chính" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Xem " },
        {
          type: "text",
          text: "bài một",
          marks: [{ type: "link", attrs: { href: "/bai-viet/bai-mot" } }],
        },
        { type: "text", text: ", " },
        {
          type: "text",
          text: "bài hai",
          marks: [{ type: "link", attrs: { href: "/bai-viet/bai-hai" } }],
        },
        { type: "text", text: " và " },
        {
          type: "text",
          text: "chuyên mục",
          marks: [{ type: "link", attrs: { href: "/chu-de/doi-song" } }],
        },
        { type: "text", text: "." },
      ],
    },
  ],
};

const NOT_READY_DOC = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Bài quá ngắn." }] }],
};

function makeMediaItem(overrides: Record<string, unknown> = {}) {
  return {
    id: COVER_ID,
    url: "https://cdn.example.com/cover.webp",
    width: 1600,
    height: 900,
    altText: "Ảnh bìa trà sữa mùa đông",
    caption: "",
    credit: "Matcha @ News",
    mimeType: "image/webp",
    ...overrides,
  };
}

const READY_MEDIA: StudioEditorMediaList = {
  ok: true,
  items: [
    makeMediaItem(),
    makeMediaItem({
      id: OG_ID,
      url: "https://cdn.example.com/og.webp",
      width: 1200,
      height: 630,
      altText: "Ảnh OG trà sữa mùa đông",
    }),
  ],
};

function makePost(overrides: Partial<StudioEditablePost> = {}): StudioEditablePost {
  return {
    id: POST_ID,
    slug: "tra-sua-mua-dong-ha-noi",
    title: "Trà sữa mùa đông Hà Nội",
    dek: "Mô tả ngắn đang gõ ở trình soạn thảo.",
    excerpt: "Trích đoạn bài viết.",
    status: "draft",
    visibility: "public",
    articleType: "explainer",
    contentJson: READY_DOC as StudioEditablePost["contentJson"],
    contentVersion: 4,
    categoryId: "cat-1",
    categorySlug: "doi-song",
    categoryName: "Đời sống",
    authorId: "u-editor",
    authorName: "Nguyễn An",
    authorBio: "Phóng viên ẩm thực.",
    updatedAtLabel: "22/12/2026, 10:00",
    updatedAtIso: "2026-12-22T10:00:00+07:00",
    publishedAtIso: "",
    scheduledForIso: "",
    scheduledForLocal: "",
    seoTitle: "Trà sữa mùa đông Hà Nội: chọn quán ngon",
    seoDescription: VALID_DESCRIPTION,
    focusKeyword: "trà sữa mùa đông",
    secondaryKeywords: ["Hà Nội"],
    canonicalUrl: "",
    noindex: false,
    keyTakeaways: ["Chọn quán đông khách.", "Uống nóng ngon hơn.", "Giữ ấm khi đi."],
    sources: [
      {
        title: "Báo A",
        url: "https://example.com/a",
        publisher: "Báo A",
        accessedAt: "2026-12-20",
      },
      {
        title: "Tạp chí B",
        url: "https://example.org/b",
        publisher: "",
        accessedAt: "2026-12-21",
      },
    ],
    faq: [],
    coverMediaId: COVER_ID,
    ogMediaId: OG_ID,
    cover: {
      id: COVER_ID,
      url: "https://cdn.example.com/cover.webp",
      width: 1600,
      height: 900,
      altText: "Ảnh bìa trà sữa mùa đông",
      caption: "",
      credit: "Matcha @ News",
    },
    og: {
      id: OG_ID,
      url: "https://cdn.example.com/og.webp",
      width: 1200,
      height: 630,
      altText: "Ảnh OG trà sữa mùa đông",
      caption: "",
      credit: "Matcha @ News",
    },
    editHref: `/studio/bai-viet/${POST_ID}`,
    previewHref: `/studio/bai-viet/${POST_ID}/xem-truoc`,
    ...overrides,
  };
}

function makeSuccess(
  overrides: Partial<Extract<StudioSeoSaveResult, { ok: true }>> = {},
): Extract<StudioSeoSaveResult, { ok: true }> {
  const normalized = {
    slug: "tra-sua-mua-dong-ha-noi",
    seoTitle: "Trà sữa mùa đông Hà Nội: chọn quán ngon",
    seoDescription: VALID_DESCRIPTION,
    focusKeyword: "trà sữa mùa đông",
    secondaryKeywords: ["Hà Nội"],
    articleType: "explainer" as const,
    keyTakeaways: ["Chọn quán đông khách.", "Uống nóng ngon hơn.", "Giữ ấm khi đi."],
    sources: [
      {
        title: "Báo A",
        url: "https://example.com/a",
        publisher: "Báo A",
        accessedAt: "2026-12-20",
      },
      {
        title: "Tạp chí B",
        url: "https://example.org/b",
        publisher: "",
        accessedAt: "2026-12-21",
      },
    ],
    faq: [],
    canonicalUrl: "",
    noindex: false,
    coverMediaId: COVER_ID,
    ogMediaId: OG_ID,
    scheduledForLocal: "",
  };
  return {
    ok: true,
    slug: normalized.slug,
    previousSlug: normalized.slug,
    slugChanged: false,
    redirectCreated: false,
    scheduledForLocal: "",
    canonicalUrl: "",
    normalized,
    ...overrides,
  };
}

interface Mounted {
  root: Root;
  container: HTMLElement;
  cleanup: () => Promise<void>;
}

const mounted: Mounted[] = [];

async function mountPanel(
  overrides: {
    post?: Partial<StudioEditablePost>;
    media?: StudioEditorMediaList;
    title?: string;
    dek?: string;
    contentJson?: StudioEditablePost["contentJson"];
    siteUrl?: string;
    canSchedule?: boolean;
  } = {},
): Promise<Mounted> {
  const post = makePost(overrides.post);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <StudioSeoPanel
        post={post}
        media={overrides.media ?? READY_MEDIA}
        title={overrides.title ?? post.title}
        dek={overrides.dek ?? post.dek}
        contentJson={overrides.contentJson ?? post.contentJson}
        siteUrl={overrides.siteUrl ?? "https://matchanews.example"}
        canSchedule={overrides.canSchedule ?? true}
      />,
    );
  });
  const entry: Mounted = {
    root,
    container,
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

function getControl(container: HTMLElement, labelText: string): HTMLElement {
  const label = Array.from(container.querySelectorAll("label")).find(
    (el) => el.textContent?.trim() === labelText,
  );
  if (!label) throw new Error(`Không tìm thấy nhãn: ${labelText}`);
  const id = label.getAttribute("for");
  const control = id ? document.getElementById(id) : null;
  if (!control) throw new Error(`Không tìm thấy ô điều khiển: ${labelText}`);
  return control;
}

function getButton(container: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll("button")).find(
    (el) => el.textContent?.trim() === text,
  );
  if (!button) throw new Error(`Không tìm thấy nút: ${text}`);
  return button;
}

async function setControlValue(control: HTMLElement, value: string): Promise<void> {
  await act(async () => {
    const proto =
      control instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : control instanceof HTMLSelectElement
          ? HTMLSelectElement.prototype
          : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    setter?.call(control, value);
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function clickButton(button: HTMLElement): Promise<void> {
  await act(async () => {
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function findChecklistItem(container: HTMLElement, label: string): HTMLElement {
  const item = Array.from(container.querySelectorAll<HTMLElement>(".studio-seo-checklist__item")).find(
    (el) => el.querySelector(".studio-seo-checklist__label")?.textContent === label,
  );
  if (!item) throw new Error(`Không tìm thấy mục checklist: ${label}`);
  return item;
}

afterEach(async () => {
  for (const entry of [...mounted]) await entry.cleanup();
  saveMock.mockReset();
  vi.restoreAllMocks();
});

describe("StudioSeoPanel — checklist, preview và lưu cấu hình SEO (P3-06)", () => {
  it("bài đủ điều kiện: checklist HARD 13/SOFT 7, preview SERP/OG đúng dữ liệu, lịch mở khoá", async () => {
    const { container } = await mountPanel();
    const body = container.textContent ?? "";

    expect(body).toContain("Đủ điều kiện xuất bản");
    expect(body).toContain("/100");
    const hardList = container.querySelector('[data-group="hard"]');
    const softList = container.querySelector('[data-group="soft"]');
    expect(hardList?.querySelectorAll("li")).toHaveLength(13);
    expect(softList?.querySelectorAll("li")).toHaveLength(7);
    expect(container.querySelectorAll('[data-blocking="true"]')).toHaveLength(0);

    const serpTitle = container.querySelector(".studio-seo-serp__title")?.textContent;
    expect(serpTitle).toBe("Trà sữa mùa đông Hà Nội: chọn quán ngon | Matcha @ News");
    expect(container.querySelector(".studio-seo-serp__description")?.textContent).toBe(
      VALID_DESCRIPTION,
    );
    expect(container.querySelector(".studio-seo-serp__host")?.textContent).toContain(
      "matchanews.example",
    );
    expect(container.querySelector(".studio-seo-serp__host")?.textContent).toContain(
      "bai-viet/tra-sua-mua-dong-ha-noi",
    );
    const ogImage = container.querySelector<HTMLImageElement>(".studio-seo-og__image");
    expect(ogImage?.getAttribute("src")).toBe("https://cdn.example.com/og.webp");
    expect(ogImage?.getAttribute("alt")).toBe("Ảnh OG trà sữa mùa đông");
    expect(container.querySelector(".studio-seo-og__url")?.textContent).toBe(
      "https://matchanews.example/bai-viet/tra-sua-mua-dong-ha-noi",
    );

    const schedule = getControl(container, "Lịch xuất bản dự kiến (giờ Việt Nam)");
    expect(schedule instanceof HTMLInputElement).toBe(true);
    expect((schedule as HTMLInputElement).disabled).toBe(false);
    expect(container.textContent).toContain("Chỉ lưu ý định lên lịch (chưa tự đăng)");
  });

  it("sửa slug rồi lưu: payload không có status/authorId/contentJson, hiện thông báo redirect 301 và cập nhật form", async () => {
    saveMock.mockResolvedValue(
      makeSuccess({
        slug: "slug-moi",
        previousSlug: "tra-sua-mua-dong-ha-noi",
        slugChanged: true,
        redirectCreated: true,
        normalized: {
          ...makeSuccess().normalized,
          slug: "slug-moi",
          seoTitle: "Tiêu đề đã chuẩn hoá",
          secondaryKeywords: ["Hà Nội"],
        },
      }),
    );
    const { container } = await mountPanel();

    const slugInput = getControl(container, "Slug (đường dẫn)");
    await setControlValue(slugInput, "  slug-moi  ");
    await clickButton(getButton(container, "Lưu cấu hình SEO"));

    expect(saveMock).toHaveBeenCalledTimes(1);
    const payload = saveMock.mock.calls[0]?.[0] as StudioSeoSaveRequest & Record<string, unknown>;
    expect(payload.postId).toBe(POST_ID);
    expect(payload.slug).toBe("slug-moi");
    expect(payload.seoTitle).toBe("Trà sữa mùa đông Hà Nội: chọn quán ngon");
    expect(payload.secondaryKeywords).toEqual(["Hà Nội"]);
    expect(payload.keyTakeaways).toEqual([
      "Chọn quán đông khách.",
      "Uống nóng ngon hơn.",
      "Giữ ấm khi đi.",
    ]);
    expect(payload.sources).toHaveLength(2);
    expect(payload.coverMediaId).toBe(COVER_ID);
    expect(payload.ogMediaId).toBe(OG_ID);
    expect(payload).not.toHaveProperty("status");
    expect(payload).not.toHaveProperty("authorId");
    expect(payload).not.toHaveProperty("contentJson");
    expect(payload).not.toHaveProperty("contentVersion");
    expect(payload).not.toHaveProperty("title");

    const notice = container.querySelector('[data-tone="success"]');
    expect(notice?.getAttribute("role")).toBe("status");
    expect(notice?.textContent).toBe(
      "Đã lưu cấu hình SEO. Đã tạo redirect 301 từ /bai-viet/tra-sua-mua-dong-ha-noi sang /bai-viet/slug-moi.",
    );
    expect((getControl(container, "Slug (đường dẫn)") as HTMLInputElement).value).toBe("slug-moi");
    expect((getControl(container, "Tiêu đề SEO") as HTMLInputElement).value).toBe(
      "Tiêu đề đã chuẩn hoá",
    );
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("lưu thành công không đổi slug → thông báo gọn; đổi slug bài chưa publish → nói rõ không cần redirect", async () => {
    saveMock.mockResolvedValueOnce(makeSuccess());
    const { container } = await mountPanel();
    await clickButton(getButton(container, "Lưu thay đổi SEO"));
    expect(container.querySelector('[data-tone="success"]')?.textContent).toBe(
      "Đã lưu cấu hình SEO.",
    );
    expect(getButton(container, "Lưu thay đổi SEO")).toBeTruthy();

    saveMock.mockResolvedValueOnce(
      makeSuccess({
        slug: "slug-moi",
        previousSlug: "tra-sua-mua-dong-ha-noi",
        slugChanged: true,
        redirectCreated: false,
        normalized: { ...makeSuccess().normalized, slug: "slug-moi" },
      }),
    );
    await setControlValue(getControl(container, "Slug (đường dẫn)"), "slug-moi");
    await clickButton(getButton(container, "Lưu cấu hình SEO"));
    expect(container.querySelector('[data-tone="success"]')?.textContent).toBe(
      "Đã lưu cấu hình SEO. Slug đổi sang slug-moi (bài chưa từng xuất bản nên không cần redirect 301).",
    );
  });

  it("lịch xuất bản bị khoá đúng lý do: bài đã publish, thiếu quyền, checklist chưa đạt", async () => {
    // Bài đã publish.
    const published = await mountPanel({
      post: {
        status: "published",
        publishedAtIso: "2026-12-20T02:00:00.000Z",
        ogMediaId: "",
        og: null,
      },
    });
    const publishedSchedule = getControl(
      published.container,
      "Lịch xuất bản dự kiến (giờ Việt Nam)",
    ) as HTMLInputElement;
    expect(publishedSchedule.disabled).toBe(true);
    expect(published.container.textContent).toContain(
      "Bài đã xuất bản nên không đặt lịch xuất bản mới.",
    );
    expect(published.container.textContent).toContain("Bài đã xuất bản lúc");
    await published.cleanup();

    // Không có quyền post:publish.
    const forbidden = await mountPanel({ canSchedule: false });
    const forbiddenSchedule = getControl(
      forbidden.container,
      "Lịch xuất bản dự kiến (giờ Việt Nam)",
    ) as HTMLInputElement;
    expect(forbiddenSchedule.disabled).toBe(true);
    expect(forbidden.container.textContent).toContain(
      "Vai trò của bạn không có quyền lên lịch xuất bản.",
    );
    await forbidden.cleanup();

    // Checklist HARD chưa đạt: nội dung ngắn + thiếu meta + chưa có nguồn.
    const notReady = await mountPanel({
      contentJson: NOT_READY_DOC as StudioEditablePost["contentJson"],
      post: {
        seoDescription: "",
        sources: [],
        faq: [],
        noindex: true,
        ogMediaId: "",
        og: null,
      },
    });
    const readyBadge = notReady.container.querySelector(".studio-seo-score__badge");
    expect(readyBadge?.getAttribute("data-ready")).toBe("false");
    expect(readyBadge?.textContent).toMatch(/^Còn \d+ mục bắt buộc chưa đạt$/);
    const blocked = notReady.container.querySelectorAll('[data-blocking="true"]').length;
    expect(blocked).toBeGreaterThan(0);
    const schedule = getControl(
      notReady.container,
      "Lịch xuất bản dự kiến (giờ Việt Nam)",
    ) as HTMLInputElement;
    expect(schedule.disabled).toBe(true);
    expect(notReady.container.textContent).toContain(
      "Cần đạt đủ các mục bắt buộc trước khi lưu lịch xuất bản.",
    );

    const technical = findChecklistItem(
      notReady.container,
      "JSON-LD hợp lệ, canonical đúng, không noindex nhầm, OG hiển thị đúng tiếng Việt",
    );
    expect(technical.getAttribute("data-status")).toBe("fail");
    expect(technical.getAttribute("data-blocking")).toBe("true");
    expect(technical.textContent).toContain("noindex");
    expect(technical.textContent).toContain("canonical");

    const mediaItem = findChecklistItem(
      notReady.container,
      "Ảnh bìa + OG image + alt text",
    );
    expect(mediaItem.getAttribute("data-blocking")).toBe("true");

    // OG rỗng → preview dùng ảnh OG động theo slug + phiên bản nội dung.
    const ogImage = notReady.container.querySelector<HTMLImageElement>(".studio-seo-og__image");
    expect(ogImage?.getAttribute("src")).toBe(
      "/api/og/bai-viet/tra-sua-mua-dong-ha-noi?v=4",
    );
    expect(ogImage?.getAttribute("alt")).toBe("Trà sữa mùa đông Hà Nội: chọn quán ngon");
  });

  it("lỗi lưu: hiện alert + lỗi theo ô, xoá thông báo khi sửa; lỗi mạng chỉ báo an toàn", async () => {
    saveMock.mockResolvedValueOnce({
      ok: false,
      error: "slug_taken",
      message: "Slug này đã được dùng cho bài viết khác.",
      fieldErrors: { slug: "Slug này đã được dùng cho bài viết khác." },
    });
    const { container } = await mountPanel();
    await setControlValue(getControl(container, "Slug (đường dẫn)"), "da-co");
    await clickButton(getButton(container, "Lưu cấu hình SEO"));

    const alert = container.querySelector('[data-tone="error"]');
    expect(alert?.getAttribute("role")).toBe("alert");
    expect(alert?.textContent).toBe("Slug này đã được dùng cho bài viết khác.");
    const slugInput = getControl(container, "Slug (đường dẫn)") as HTMLInputElement;
    expect(slugInput.getAttribute("aria-invalid")).toBe("true");
    expect(container.textContent).toContain("Slug này đã được dùng cho bài viết khác.");
    expect(container.querySelector('[data-tone="success"]')).toBeNull();

    await setControlValue(slugInput, "slug-khac");
    expect(container.querySelector('[data-tone="error"]')).toBeNull();
    expect(slugInput.getAttribute("aria-invalid")).toBeNull();

    saveMock.mockRejectedValueOnce(new Error("postgres://secret@internal"));
    await clickButton(getButton(container, "Lưu cấu hình SEO"));
    const networkAlert = container.querySelector('[data-tone="error"]');
    expect(networkAlert?.textContent).toBe(
      "Mất kết nối tới máy chủ. Cấu hình chưa được lưu — bạn thử lại nhé.",
    );
    expect(networkAlert?.textContent).not.toContain("secret");
    expect(networkAlert?.textContent).not.toContain("postgres");
  });

  it("thêm/xoá nguồn & FAQ cập nhật payload; media lỗi thì khoá chọn ảnh và nói rõ", async () => {
    saveMock.mockImplementationOnce(async (payload: StudioSeoSaveRequest) => {
      const base = makeSuccess();
      return {
        ...base,
        normalized: {
          ...base.normalized,
          sources: payload.sources,
          faq: payload.faq,
          coverMediaId: payload.coverMediaId,
          ogMediaId: payload.ogMediaId,
        },
      };
    });
    const { container } = await mountPanel({
      media: { ok: false, items: [] },
      post: {
        sources: [],
        faq: [],
        coverMediaId: "",
        ogMediaId: "",
        cover: null,
        og: null,
      },
    });

    expect(container.textContent).toContain("Chưa tải được thư viện media");
    expect((getControl(container, "Ảnh bìa") as HTMLSelectElement).disabled).toBe(true);
    expect((getControl(container, "Ảnh OG (chia sẻ mạng xã hội)") as HTMLSelectElement).disabled).toBe(
      true,
    );
    expect(container.textContent).toContain("Chưa có nguồn tham khảo nào.");
    expect(container.textContent).toContain("Chưa có câu hỏi thường gặp nào.");

    await clickButton(getButton(container, "Thêm nguồn"));
    await clickButton(getButton(container, "Thêm câu hỏi"));
    expect(container.textContent).toContain("Nguồn tham khảo (1/10)");
    expect(container.textContent).toContain("Câu hỏi thường gặp (1/10)");

    await setControlValue(getControl(container, "Tên nguồn 1"), "Báo Mới");
    await setControlValue(getControl(container, "URL nguồn 1"), "https://bao-moi.example/bai");
    await setControlValue(getControl(container, "Nhà xuất bản 1"), "Báo Mới");
    await setControlValue(getControl(container, "Ngày truy cập 1"), "2026-12-22");
    await setControlValue(getControl(container, "Câu hỏi 1"), "Uống nóng hay lạnh?");
    await setControlValue(getControl(container, "Câu trả lời 1"), "Uống nóng là phổ biến nhất.");

    await clickButton(getButton(container, "Lưu cấu hình SEO"));
    const payload = saveMock.mock.calls[0]?.[0] as StudioSeoSaveRequest;
    expect(payload.sources).toEqual([
      {
        title: "Báo Mới",
        url: "https://bao-moi.example/bai",
        publisher: "Báo Mới",
        accessedAt: "2026-12-22",
      },
    ]);
    expect(payload.faq).toEqual([
      { question: "Uống nóng hay lạnh?", answer: "Uống nóng là phổ biến nhất." },
    ]);
    expect(payload.coverMediaId).toBe("");
    expect(payload.ogMediaId).toBe("");

    const removeSource = getButton(container, "Xoá nguồn 1");
    await clickButton(removeSource);
    expect(container.textContent).toContain("Nguồn tham khảo (0/10)");
    expect(container.textContent).toContain("Chưa có nguồn tham khảo nào.");
    const removeFaq = getButton(container, "Xoá câu hỏi 1");
    await clickButton(removeFaq);
    expect(container.textContent).toContain("Câu hỏi thường gặp (0/10)");
    expect(container.textContent).toContain("Chưa có câu hỏi thường gặp nào.");
  });

  it("bật noindex trong form: checklist kỹ thuật chuyển fail và chặn xuất bản ngay trên UI", async () => {
    const { container } = await mountPanel();
    const checkbox = getControl(container, "Đánh dấu noindex, follow");
    expect(checkbox.getAttribute("role")).toBe("checkbox");
    await clickButton(checkbox);

    expect(checkbox.getAttribute("data-state")).toBe("checked");
    const technical = findChecklistItem(
      container,
      "JSON-LD hợp lệ, canonical đúng, không noindex nhầm, OG hiển thị đúng tiếng Việt",
    );
    expect(technical.getAttribute("data-status")).toBe("fail");
    expect(technical.getAttribute("data-blocking")).toBe("true");
    expect(technical.textContent).toContain("noindex");
    const readyBadge = container.querySelector(".studio-seo-score__badge");
    expect(readyBadge?.getAttribute("data-ready")).toBe("false");

    const schedule = getControl(
      container,
      "Lịch xuất bản dự kiến (giờ Việt Nam)",
    ) as HTMLInputElement;
    expect(schedule.disabled).toBe(true);
  });
});
