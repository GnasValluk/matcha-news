import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import { formatDateTime, toSiteIsoString } from "@/lib/date";

const MEDIA_ID = "33333333-3333-4333-8333-333333333333";
const CREATED_AT = new Date("2026-12-20T03:30:00.000Z");

const actor = (role: AuthActor["role"], id = "user-1"): AuthActor => ({ id, role });

function secretError() {
  return new Error("postgres://user:secret@example.invalid/db");
}

/** Gom các tham số bind trong SQL của Drizzle để kiểm tra điều kiện WHERE thực tế. */
function collectParams(node: unknown, out: unknown[] = []): unknown[] {
  if (typeof node === "string" || typeof node === "number" || typeof node === "boolean") {
    out.push(node);
    return out;
  }
  if (!node || typeof node !== "object") return out;
  const record = node as { value?: unknown; queryChunks?: unknown[] };
  if (Array.isArray(record.queryChunks)) {
    for (const chunk of record.queryChunks) collectParams(chunk, out);
    return out;
  }
  if ("value" in record) collectParams(record.value, out);
  return out;
}

function makeMediaRow(overrides: Record<string, unknown> = {}) {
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
    createdAt: CREATED_AT,
    uploaderId: "u-ctv",
    uploaderName: "Cộng Tác Viên Mẫu",
    ...overrides,
  };
}

interface QuerySetupOptions {
  countRows?: unknown[];
  mediaRows?: unknown[];
  failAt?: "count" | "rows";
  failGetDb?: boolean;
}

function setupQueryDb(options: QuerySetupOptions = {}) {
  const state = {
    getDbCalls: 0,
    selectKinds: [] as string[],
    countWhere: null as unknown,
    rowsWhere: null as unknown,
    rowsLimit: null as number | null,
    rowsOffset: null as number | null,
    rowsOrderByCalls: 0,
  };

  const countChain = {
    from: () => countChain,
    where: (where: unknown) => {
      state.countWhere = where;
      return countChain;
    },
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => {
      if (options.failAt === "count") return Promise.reject(secretError()).then(resolve, reject);
      return Promise.resolve(options.countRows ?? []).then(resolve, reject);
    },
  };

  const rowsChain = {
    from: () => rowsChain,
    leftJoin: () => rowsChain,
    where: (where: unknown) => {
      state.rowsWhere = where;
      return rowsChain;
    },
    orderBy: () => {
      state.rowsOrderByCalls += 1;
      return rowsChain;
    },
    limit: (limit: number) => {
      state.rowsLimit = limit;
      return rowsChain;
    },
    offset: (offset: number) => {
      state.rowsOffset = offset;
      if (options.failAt === "rows") return Promise.reject(secretError());
      return Promise.resolve(options.mediaRows ?? []);
    },
  };

  const getDb = () => {
    state.getDbCalls += 1;
    if (options.failGetDb) throw secretError();
    return {
      select: (fields: Record<string, unknown>) => {
        const keys = Object.keys(fields);
        if (keys.includes("total")) {
          state.selectKinds.push("count");
          return countChain;
        }
        if (keys.includes("uploaderName")) {
          state.selectKinds.push("rows");
          return rowsChain;
        }
        state.selectKinds.push("other");
        return rowsChain;
      },
    };
  };

  vi.doMock("@/db", () => ({ getDb }));
  return state;
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/db");
  vi.restoreAllMocks();
});

describe("listStudioMedia — phạm vi quyền, lọc, phân trang, lỗi an toàn (P3-05)", () => {
  it("contributor: kẹp uploader_id = actor.id, 2 truy vấn tuần tự, tìm không dấu từng token", async () => {
    const state = setupQueryDb({
      countRows: [{ total: "13" }],
      mediaRows: [
        makeMediaRow(),
        makeMediaRow({ id: "other-media", uploaderId: "u-khac", altText: "Ảnh người khác" }),
      ],
    });
    const queries = await import("@/features/studio/media-queries");
    const data = await queries.listStudioMedia(actor("contributor", "u-ctv"), {
      status: "active",
      q: "Trà Sữa",
      page: 1,
    });

    expect(data.ok).toBe(true);
    expect(data.canViewAll).toBe(false);
    expect(data.canUpload).toBe(true);
    expect(data.filters).toEqual({ status: "active", q: "Trà Sữa" });
    expect(data.meta).toMatchObject({
      page: 1,
      totalPages: 2,
      totalItems: 13,
      limit: 12,
      offset: 0,
      firstItem: 1,
      lastItem: 12,
    });
    expect(data.items).toHaveLength(2);
    expect(data.items[0]).toMatchObject({
      id: MEDIA_ID,
      altText: "Ly trà xanh bên cửa sổ",
      caption: "Trà xanh pha lạnh",
      credit: "Ảnh: Matcha @ News",
      status: "active",
      width: 1200,
      height: 800,
      sizeBytes: 204800,
      mimeType: "image/webp",
      uploaderId: "u-ctv",
      uploaderName: "Cộng Tác Viên Mẫu",
      canManage: true,
      createdAtLabel: formatDateTime(CREATED_AT),
      createdAtIso: toSiteIsoString(CREATED_AT),
      blurDataUrl: "data:image/webp;base64,AAAA",
    });
    // Người khác tải nhưng contributor không được quản lý ảnh của người khác.
    expect(data.items[1]?.canManage).toBe(false);

    expect(state.selectKinds).toEqual(["count", "rows"]);
    expect(state.rowsLimit).toBe(12);
    expect(state.rowsOffset).toBe(0);
    expect(state.rowsOrderByCalls).toBe(1);

    const countParams = collectParams(state.countWhere);
    expect(countParams).toContain("active");
    expect(countParams).toContain("u-ctv");
    expect(countParams).toContain("%tra%");
    expect(countParams).toContain("%sua%");

    const rowsParams = collectParams(state.rowsWhere);
    expect(rowsParams).toContain("u-ctv");
    expect(rowsParams).toContain("%tra%");
  });

  it("author: thấy toàn bộ ảnh (không kẹp uploader_id), vẫn chỉ quản lý ảnh của mình; editor quản lý mọi ảnh", async () => {
    const authorState = setupQueryDb({
      countRows: [{ total: 1 }],
      mediaRows: [makeMediaRow({ uploaderId: "u-khac" })],
    });
    const authorData = await (await import("@/features/studio/media-queries")).listStudioMedia(
      actor("author", "u-author"),
      { status: "active", q: "", page: 1 },
    );
    expect(authorData.canViewAll).toBe(true);
    expect(authorData.items[0]?.canManage).toBe(false);
    const authorParams = collectParams(authorState.countWhere);
    expect(authorParams).toContain("active");
    expect(authorParams).not.toContain("u-author");

    vi.resetModules();
    const editorState = setupQueryDb({
      countRows: [{ total: 1 }],
      mediaRows: [makeMediaRow({ uploaderId: "u-khac" })],
    });
    const editorData = await (await import("@/features/studio/media-queries")).listStudioMedia(
      actor("editor", "u-editor"),
      { status: "active", q: "", page: 1 },
    );
    expect(editorData.canViewAll).toBe(true);
    expect(editorData.items[0]?.canManage).toBe(true);
    expect(collectParams(editorState.countWhere)).not.toContain("u-editor");
  });

  it("lọc status=archived, trang 2 (offset 12) và giới hạn tối đa 5 token tìm kiếm", async () => {
    const state = setupQueryDb({
      countRows: [{ total: 30 }],
      mediaRows: [makeMediaRow({ status: "archived" })],
    });
    const queries = await import("@/features/studio/media-queries");
    const data = await queries.listStudioMedia(actor("editor", "u-editor"), {
      status: "archived",
      q: "một hai ba bốn năm sáu bảy",
      page: 2,
    });
    expect(data.ok).toBe(true);
    expect(data.filters.status).toBe("archived");
    expect(data.items[0]?.status).toBe("archived");
    expect(data.meta).toMatchObject({
      page: 2,
      totalPages: 3,
      offset: 12,
      limit: 12,
      firstItem: 13,
      lastItem: 24,
    });
    expect(state.rowsOffset).toBe(12);
    const params = collectParams(state.countWhere);
    expect(params).toContain("archived");
    for (const token of ["%mot%", "%hai%", "%ba%", "%bon%", "%nam%"]) {
      expect(params).toContain(token);
    }
    expect(params).not.toContain("%sau%");
    expect(params).not.toContain("%bay%");
  });

  it("tổng 0 ảnh: chỉ 1 truy vấn count, không truy vấn rows", async () => {
    const state = setupQueryDb({ countRows: [{ total: 0 }], mediaRows: [makeMediaRow()] });
    const queries = await import("@/features/studio/media-queries");
    const data = await queries.listStudioMedia(actor("contributor", "u-ctv"), {
      status: "active",
      q: "khong khop",
      page: 1,
    });
    expect(data.ok).toBe(true);
    expect(data.items).toEqual([]);
    expect(data.meta).toMatchObject({ totalItems: 0, page: 1, totalPages: 1, firstItem: 0, lastItem: 0 });
    expect(state.selectKinds).toEqual(["count"]);
  });

  it("reader (không có media:view kể cả ảnh mình): không chạm DB, rỗng an toàn", async () => {
    const state = setupQueryDb({ countRows: [{ total: 5 }] });
    const queries = await import("@/features/studio/media-queries");
    const data = await queries.listStudioMedia(actor("reader", "u-reader"), {
      status: "active",
      q: "trà",
      page: 1,
    });
    expect(state.getDbCalls).toBe(0);
    expect(data).toMatchObject({
      ok: true,
      items: [],
      canViewAll: false,
      canUpload: false,
      filters: { status: "active", q: "trà" },
    });
  });

  it("row dị dạng: làm sạch số/kích thước/status/ngày, cột nullable → chuỗi rỗng", async () => {
    setupQueryDb({
      countRows: [{ total: 1 }],
      mediaRows: [
        makeMediaRow({
          width: 0,
          height: -5,
          sizeBytes: Number.NaN,
          status: "bogus",
          createdAt: "not-a-date",
          altText: null,
          caption: null,
          credit: null,
          blurDataUrl: null,
          uploaderName: null,
        }),
      ],
    });
    const queries = await import("@/features/studio/media-queries");
    const data = await queries.listStudioMedia(actor("editor", "u-editor"), {
      status: "active",
      q: "",
      page: 1,
    });
    expect(data.items[0]).toMatchObject({
      width: 1,
      height: 1,
      sizeBytes: 1,
      status: "active",
      altText: "",
      caption: "",
      credit: "",
      blurDataUrl: null,
      uploaderName: null,
      createdAtLabel: "—",
      createdAtIso: "",
    });
  });

  it("lỗi DB khi count/rows hoặc getDb: trả ok:false rỗng an toàn, chỉ log tên lỗi, không lộ DSN", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const options of [{ failAt: "count" as const }, { failAt: "rows" as const }, { failGetDb: true }]) {
      vi.resetModules();
      setupQueryDb({ ...options, countRows: [{ total: 3 }] });
      const queries = await import("@/features/studio/media-queries");
      const data = await queries.listStudioMedia(actor("editor", "u-editor"), {
        status: "archived",
        q: "trà",
        page: 2,
      });
      expect(data.ok, JSON.stringify(options)).toBe(false);
      expect(data.items).toEqual([]);
      expect(data.canViewAll).toBe(true);
      expect(data.canUpload).toBe(true);
      expect(data.meta).toMatchObject({ page: 1, totalItems: 0, totalPages: 1 });
      expect(data.filters).toEqual({ status: "archived", q: "trà" });
    }
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] media library unavailable (Error); using safe fallback.");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});
