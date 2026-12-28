import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import { buildPagination } from "@/lib/pagination";
import { StudioMediaView } from "@/features/studio/media-view";
import type {
  StudioMediaArchiveNotice,
  StudioMediaItem,
  StudioMediaListData,
} from "@/features/studio/types";

const imageProps: Array<Record<string, unknown>> = [];

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {}, replace: () => {} }),
}));

vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    imageProps.push(props);
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={String(props.src)}
        alt={String(props.alt)}
        data-sizes={String(props.sizes ?? "")}
        data-unoptimized={props.unoptimized ? "true" : "false"}
        data-blur={typeof props.blurDataURL === "string" ? props.blurDataURL : ""}
      />
    );
  },
}));

const root = process.cwd();
const read = (...segments: string[]): string =>
  readFileSync(path.join(root, ...segments), "utf8");

const MEDIA_ID = "33333333-3333-4333-8333-333333333333";

function makeItem(overrides: Partial<StudioMediaItem> = {}): StudioMediaItem {
  return {
    id: MEDIA_ID,
    url: `https://abc.supabase.co/storage/v1/object/public/media/uploads/${MEDIA_ID}.webp`,
    storagePath: `uploads/${MEDIA_ID}.webp`,
    width: 1200,
    height: 800,
    sizeBytes: 204800,
    mimeType: "image/webp",
    altText: "Ly trà xanh bên cửa sổ",
    caption: "Trà xanh pha lạnh",
    credit: "Ảnh: Matcha @ News",
    blurDataUrl: "data:image/webp;base64,AAAA",
    status: "active",
    createdAtLabel: "20/12/2026 10:30",
    createdAtIso: "2026-12-20T03:30:00+07:00",
    uploaderId: "u-ctv",
    uploaderName: "Cộng Tác Viên Mẫu",
    canManage: true,
    ...overrides,
  };
}

function makeData(overrides: Partial<StudioMediaListData> = {}): StudioMediaListData {
  const items = overrides.items ?? [makeItem()];
  const meta =
    overrides.meta ??
    buildPagination(items.length, { page: 1, pageSize: 12 });
  return {
    ok: true,
    items,
    meta,
    filters: { status: "active", q: "" },
    canViewAll: false,
    canUpload: true,
    ...overrides,
  };
}

function render(data: StudioMediaListData, archiveNotice?: StudioMediaArchiveNotice | null): string {
  return renderToStaticMarkup(<StudioMediaView data={data} archiveNotice={archiveNotice} />);
}

beforeEach(() => {
  imageProps.length = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("StudioMediaView — thư viện media SSR (P3-05)", () => {
  it("đúng một h1, main#main-content, mô tả quyền theo canViewAll, không dùng 'use client'", () => {
    const contributor = render(makeData());
    expect(contributor.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(contributor).toContain('id="main-content"');
    expect(contributor).toContain(">Media</h1>");
    expect(contributor).toContain("Ảnh do chính bạn tải lên");
    expect(contributor).not.toContain("dùng chung của tòa soạn");

    const editor = render(makeData({ canViewAll: true }));
    expect(editor).toContain("Thư viện ảnh dùng chung của tòa soạn");
    expect(editor).toContain("Bạn thấy toàn bộ ảnh");

    const view = read("src", "features", "studio", "media-view.tsx");
    expect(view).not.toContain('"use client"');
    expect(view).not.toContain("new Date(");
    expect(view).not.toContain("getSession(");
    expect(view).toContain("id=\"main-content\"");
  });

  it("khối tải ảnh hiện khi canUpload (accept đúng allowlist), ẩn khi không có quyền", () => {
    const html = render(makeData({ canUpload: true }));
    expect(html).toContain("Tải ảnh mới lên thư viện");
    expect(html).toContain("Tải ảnh lên");
    expect(html).toContain('type="file"');
    expect(html).toContain('accept="image/png,image/jpeg,image/webp,image/avif,image/gif"');
    expect(html).toContain('name="altText"');
    expect(html).toContain('name="caption"');
    expect(html).toContain('name="credit"');

    const noUpload = render(makeData({ canUpload: false }));
    expect(noUpload).not.toContain("Tải ảnh mới lên thư viện");
    expect(noUpload).not.toContain('type="file"');
  });

  it("form lọc GET thật giữ q/status; có bộ lọc thì hiện link Xoá bộ lọc", () => {
    const plain = render(makeData());
    expect(plain).toContain('role="search"');
    expect(plain).toContain('action="/studio/media"');
    expect(plain).toContain('method="get"');
    expect(plain).toContain('name="q"');
    expect(plain).not.toContain("Xoá bộ lọc");

    const filtered = render(
      makeData({
        filters: { status: "archived", q: "trà xanh" },
        items: [],
        meta: buildPagination(0, { page: 1, pageSize: 12 }),
      }),
    );
    expect(filtered).toContain('value="trà xanh"');
    expect(filtered).toContain('<option value="archived" selected="">Đã lưu trữ</option>');
    expect(filtered).toContain("Xoá bộ lọc");
    expect(filtered).toContain("Không có ảnh nào khớp bộ lọc");
  });

  it("thẻ ảnh: alt/caption/credit, kích thước, ngày <time>, người tải, badge trạng thái", () => {
    const html = render(makeData());
    expect(html).toContain("Ly trà xanh bên cửa sổ");
    expect(html).toContain("Chú thích:");
    expect(html).toContain("Trà xanh pha lạnh");
    expect(html).toContain("Nguồn:");
    expect(html).toContain("Ảnh: Matcha @ News");
    expect(html).toContain("1200×800px · 200,0 KB");
    expect(html).toContain('<time dateTime="2026-12-20T03:30:00+07:00">20/12/2026 10:30</time>');
    expect(html).toContain("Cộng Tác Viên Mẫu");
    expect(html).toContain("Đang hoạt động");
    expect(html).toContain("Hiển thị 1–1 trên tổng 1 ảnh.");
  });

  it("next/image: raster có sizes + blur; SVG nội bộ (media mẫu) dùng unoptimized, không crash", () => {
    const raster = makeData();
    render(raster);
    expect(imageProps).toHaveLength(1);
    expect(imageProps[0]?.src).toBe(
      `https://abc.supabase.co/storage/v1/object/public/media/uploads/${MEDIA_ID}.webp`,
    );
    expect(imageProps[0]?.alt).toBe("Ly trà xanh bên cửa sổ");
    expect(String(imageProps[0]?.sizes)).toContain("(max-width: 767px) 100vw");
    expect(imageProps[0]?.unoptimized).toBe(false);
    expect(imageProps[0]?.placeholder).toBe("blur");
    expect(imageProps[0]?.blurDataURL).toBe("data:image/webp;base64,AAAA");

    imageProps.length = 0;
    const svgHtml = render(
      makeData({
        items: [
          makeItem({
            id: "sample-media",
            url: "/illustrations/cover-ai.svg",
            storagePath: "illustrations/cover-ai.svg",
            mimeType: "image/svg+xml",
            blurDataUrl: null,
            altText: "",
            caption: "",
            credit: "",
          }),
        ],
      }),
    );
    expect(imageProps).toHaveLength(1);
    expect(imageProps[0]?.src).toBe("/illustrations/cover-ai.svg");
    expect(imageProps[0]?.unoptimized).toBe(true);
    expect(imageProps[0]?.placeholder).toBeUndefined();
    expect(imageProps[0]?.blurDataURL).toBeUndefined();
    expect(svgHtml).toContain("Chưa có mô tả ảnh (alt)");
    expect(svgHtml).toContain("SVG");
  });

  it("chỉ hiện form sửa/lưu trữ khi canManage; ảnh archived ẩn nút Lưu trữ ảnh", () => {
    const manageable = render(makeData({ items: [makeItem({ canManage: true })] }));
    expect(manageable).toContain("Lưu mô tả");
    expect(manageable).toContain("Lưu trữ ảnh");
    expect(manageable).toContain('name="mediaId"');

    const readOnly = render(makeData({ items: [makeItem({ canManage: false })] }));
    expect(readOnly).not.toContain("Lưu mô tả");
    expect(readOnly).not.toContain("Lưu trữ ảnh");

    const archivedHtml = render(
      makeData({
        filters: { status: "archived", q: "" },
        items: [
          makeItem({ canManage: true, status: "archived", altText: "" }),
        ],
      }),
    );
    expect(archivedHtml).toContain("Đã lưu trữ");
    expect(archivedHtml).toContain("Lưu mô tả");
    expect(archivedHtml).not.toContain("Lưu trữ ảnh");
    expect(archivedHtml).toContain("Chưa có mô tả ảnh (alt)");
  });

  it("thông báo sau lưu trữ: nêu tham chiếu khi inUse, nêu 30 ngày khi chưa dùng", () => {
    const inUse = render(makeData({ filters: { status: "archived", q: "" } }), {
      mediaId: MEDIA_ID,
      inUse: true,
      references: [
        { kind: "post", label: "Bài viết “Trà xanh Việt Nam”" },
        { kind: "avatar", label: "Ảnh đại diện của Minh" },
      ],
    });
    expect(inUse).toContain("Đã lưu trữ ảnh.");
    expect(inUse).toContain("đang được dùng ở 2 nơi");
    expect(inUse).toContain("Bài viết “Trà xanh Việt Nam”");
    expect(inUse).toContain("Ảnh đại diện của Minh");

    const unused = render(makeData(), {
      mediaId: MEDIA_ID,
      inUse: false,
      references: [],
    });
    expect(unused).toContain("Đã lưu trữ ảnh.");
    expect(unused).toContain("sẽ được dọn hẳn sau 30 ngày");
    expect(unused).not.toContain("đang được dùng");
  });

  it("phân trang giữ bộ lọc và ẩn khi chỉ 1 trang", () => {
    const single = render(makeData());
    expect(single).not.toContain("Phân trang thư viện media Studio");

    const paged = render(
      makeData({
        filters: { status: "active", q: "trà" },
        items: [makeItem()],
        meta: buildPagination(30, { page: 2, pageSize: 12 }),
      }),
    );
    expect(paged).toContain('aria-label="Phân trang thư viện media Studio"');
    expect(paged).toContain('aria-current="page"');
    // Trang 1 bỏ `page` để URL gọn; các trang khác giữ nguyên bộ lọc q.
    expect(paged).toContain('href="/studio/media?q=tr%C3%A0"');
    expect(paged).toContain("/studio/media?q=tr%C3%A0&amp;page=3");
    expect(paged).toContain("Hiển thị 13–24 trên tổng 30 ảnh.");
  });

  it("DB lỗi (ok:false): báo chưa tải được + link tải lại, không hiện empty state giả", () => {
    const html = render(
      makeData({
        ok: false,
        items: [],
        meta: buildPagination(0, { page: 1, pageSize: 12 }),
      }),
    );
    expect(html).toContain("Chưa tải được thư viện media từ cơ sở dữ liệu");
    expect(html).toContain("tải lại trang");
    expect(html).not.toContain("Thư viện media chưa có ảnh nào");
    expect(html).not.toContain("Không có ảnh nào khớp bộ lọc");
    expect(html).not.toContain("Hiển thị");
  });

  it("rỗng: không có ảnh → empty state Matchi; có bộ lọc → thông báo không khớp + Xoá bộ lọc", () => {
    const empty = render(
      makeData({ items: [], meta: buildPagination(0, { page: 1, pageSize: 12 }) }),
    );
    expect(empty).toContain("Thư viện media chưa có ảnh nào");
    expect(empty).toContain("Tải ảnh đầu tiên lên");
    expect(empty).toContain("/mascot/");

    const emptyFiltered = render(
      makeData({
        filters: { status: "active", q: "khong-co" },
        items: [],
        meta: buildPagination(0, { page: 1, pageSize: 12 }),
      }),
    );
    expect(emptyFiltered).toContain("Không có ảnh nào khớp bộ lọc");
    expect(emptyFiltered).toContain("Xoá bộ lọc");
    expect(emptyFiltered).not.toContain("Thư viện ảnh dùng chung");
  });
});

describe("Thư viện media — hợp đồng file & source (P3-05)", () => {
  it("MediaUploadPanel là client lá: gọi Route Handler, kiểm sớm client, không chạm Supabase/DB/session", () => {
    const source = read("src", "features", "studio", "media-upload-panel.tsx");
    expect(source.startsWith('"use client";')).toBe(true);
    expect(source).toContain("fetch(STUDIO_MEDIA_UPLOAD_PATH");
    expect(source).toContain("method: \"POST\"");
    expect(source).toContain("validateSelectedMediaFile");
    expect(source).toContain("accept={STUDIO_MEDIA_ALLOWED_ACCEPT}");
    expect(source).toContain("role=\"alert\"");
    expect(source).toContain("role=\"status\"");
    expect(source).toContain("router.refresh()");
    expect(source).not.toMatch(/from\s+["'](?:@supabase\/|@\/lib\/supabase|@\/db|@\/features\/auth\/session)/);
    expect(source).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(source).not.toContain("new Date(");
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\brgba?\(|\bhsla?\(/);
  });

  it("MediaItemActions là client lá: useActionState cho sửa mô tả + lưu trữ, có xác nhận 2 bước", () => {
    const source = read("src", "features", "studio", "media-item-actions.tsx");
    expect(source.startsWith('"use client";')).toBe(true);
    expect(source).toContain("useActionState(");
    expect(source).toContain("updateStudioMediaAction");
    expect(source).toContain("archiveStudioMediaAction");
    expect(source).toContain("STUDIO_MEDIA_ACTION_INITIAL_STATE");
    expect(source).toContain("Xác nhận lưu trữ");
    expect(source).toContain("Lưu trữ ảnh");
    expect(source).toContain("fieldErrors?.altText");
    expect(source).not.toContain("window.confirm");
    expect(source).not.toMatch(/from\s+["'](?:@supabase\/|@\/lib\/supabase|@\/db|@\/features\/auth\/session)/);
    expect(source).not.toContain("new Date(");
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it("MediaCard dùng next/image có sizes, chỉ unoptimized cho SVG; không new Date/màu cứng", () => {
    const source = read("src", "features", "studio", "media-card.tsx");
    expect(source).toContain('from "next/image"');
    expect(source).toContain("sizes={CARD_IMAGE_SIZES}");
    expect(source).toContain("unoptimized={svg}");
    expect(source).toContain("placeholder: \"blur\"");
    expect(source).not.toContain('"use client"');
    expect(source).not.toContain("new Date(");
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it("trang /studio/media: force-dynamic, guard 2 lớp, gọi listStudioMedia + view; CSS có khối media", () => {
    const page = read("src", "app", "studio", "media", "page.tsx");
    expect(page).toContain('export const dynamic = "force-dynamic"');
    expect(page).toContain("await requireStudioUser()");
    expect(page).toContain('requireStudioSection("media")');
    expect(page).toContain("guardStudioSection(actor, section.key)");
    expect(page).toContain("listStudioMedia(actor, params)");
    expect(page).toContain("getStudioMediaArchiveInfo");
    expect(page).toContain("<StudioMediaView");
    expect(page).not.toContain('"use client"');
    expect(page).not.toContain("getSession(");

    const css = read("src", "styles", "studio.css");
    expect(css).toContain(".studio-media-grid");
    expect(css).toContain(".studio-media-card");
    expect(css).toContain(".studio-media-badge");
    expect(css).toContain(".studio-media-upload");
    expect(css).toContain(".studio-media-actions");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\brgba?\(/);
    expect(css).not.toMatch(/\b\d+(?:\.\d+)?m?s\b/);
  });

  it("editor ImageDialog bỏ nhắc P3-05, có link mở /studio/media", () => {
    const source = read("src", "features", "studio", "editor-dialogs.tsx");
    expect(source).not.toContain("(P3-05)");
    expect(source).toContain("STUDIO_MEDIA_PATH");
    expect(source).toContain("Mở thư viện Media để tải ảnh lên");
  });
});

describe("Trang /studio/media — nối guard + query + view (mock session/queries)", () => {
  it("parse bộ lọc, gọi listStudioMedia, đọc ?luu-tru để lấy thông báo tham chiếu; metadata noindex", async () => {
    vi.resetModules();
    const calls: string[] = [];
    const user = {
      id: "u-editor",
      email: "editor@matchanews.example",
      profile: {
        id: "u-editor",
        role: "editor" as AuthActor["role"],
        username: "bien_tap",
        displayName: "Biên Tập Mẫu",
        slug: "bien-tap-mau",
      },
    };
    const data: StudioMediaListData = makeData({
      canViewAll: true,
      filters: { status: "archived", q: "trà" },
      items: [],
    });
    vi.doMock("@/features/auth/session", () => ({
      requireStudioUser: async () => user,
      toAuthActor: (value: typeof user) => ({ id: value.id, role: value.profile.role }),
    }));
    vi.doMock("@/features/studio/media-queries", () => ({
      listStudioMedia: async (actorArg: AuthActor, params: unknown) => {
        calls.push(`list:${actorArg.role}:${JSON.stringify(params)}`);
        return data;
      },
    }));
    vi.doMock("@/features/studio/media-mutations", () => ({
      getStudioMediaArchiveInfo: async (actorArg: AuthActor, mediaId: string) => {
        calls.push(`archiveInfo:${actorArg.role}:${mediaId}`);
        return {
          ok: true as const,
          inUse: true,
          references: [{ kind: "post" as const, label: "Bài viết “Trà xanh”" }],
        };
      },
    }));

    const pageModule = await import("@/app/studio/media/page");
    expect(pageModule.dynamic).toBe("force-dynamic");
    const meta = pageModule.generateMetadata();
    expect(meta.title).toBe("Media · Studio");
    expect(meta.robots).toMatchObject({ index: false, follow: false });

    const element = await pageModule.default({
      searchParams: Promise.resolve({
        status: "archived",
        q: "  trà  ",
        page: "2",
        "luu-tru": MEDIA_ID,
      }),
    });
    const html = renderToStaticMarkup(element);
    expect(calls).toEqual([
      'list:editor:{"status":"archived","q":"trà","page":2}',
      `archiveInfo:editor:${MEDIA_ID}`,
    ]);
    expect(html).toContain("Thư viện ảnh dùng chung của tòa soạn");
    expect(html).toContain("đang được dùng ở 1 nơi");
    expect(html).toContain("Bài viết “Trà xanh”");
  });
});
