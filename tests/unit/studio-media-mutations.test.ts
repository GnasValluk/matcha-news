import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import { formatDateTime, toSiteIsoString } from "@/lib/date";

const MEDIA_ID = "33333333-3333-4333-8333-333333333333";
const CREATED_AT = new Date("2026-12-20T03:30:00.000Z");
const MEDIA_URL = `https://abc.supabase.co/storage/v1/object/public/media/uploads/${MEDIA_ID}.webp`;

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

type ExistingRow = {
  id: string;
  uploaderId: string;
  url: string;
  status: string;
};

interface MutationSetupOptions {
  existing?: ExistingRow[];
  metadataExisting?: Array<{ id: string; uploaderId: string }>;
  returningRows?: unknown[] | null;
  posts?: unknown[];
  categories?: unknown[];
  profiles?: unknown[];
  revisions?: unknown[];
  failInsert?: boolean;
  failLookup?: boolean;
  failUpdate?: boolean;
  failPosts?: boolean;
  failCategories?: boolean;
  failProfiles?: boolean;
  failRevisions?: boolean;
  failGetDb?: boolean;
}

function setupMutationDb(options: MutationSetupOptions = {}) {
  const existingRow: ExistingRow = {
    id: MEDIA_ID,
    uploaderId: "u-ctv",
    url: MEDIA_URL,
    status: "active",
  };
  const state = {
    getDbCalls: 0,
    selectKinds: [] as string[],
    whereByKind: {} as Record<string, unknown>,
    limitByKind: {} as Record<string, number>,
    insertedValues: [] as Record<string, unknown>[],
    insertReturningCalls: 0,
    updateSets: [] as Record<string, unknown>[],
    updateWheres: [] as unknown[],
  };

  const insertChain = {
    values: (values: Record<string, unknown>) => {
      state.insertedValues.push(values);
      return insertChain;
    },
    returning: async () => {
      state.insertReturningCalls += 1;
      if (options.failInsert) throw secretError();
      if (options.returningRows === null) return [];
      if (options.returningRows) return options.returningRows;
      const values = state.insertedValues[state.insertedValues.length - 1] ?? {};
      return [
        {
          id: MEDIA_ID,
          url: values.url,
          storagePath: values.storagePath,
          width: values.width,
          height: values.height,
          sizeBytes: values.sizeBytes,
          mimeType: values.mimeType,
          altText: values.altText,
          caption: values.caption,
          credit: values.credit,
          blurDataUrl: values.blurDataUrl,
          status: values.status,
          createdAt: CREATED_AT,
        },
      ];
    },
  };

  const updateChain = {
    set: (values: Record<string, unknown>) => {
      state.updateSets.push(values);
      return updateChain;
    },
    where: async (where: unknown) => {
      state.updateWheres.push(where);
      if (options.failUpdate) throw secretError();
      return undefined;
    },
  };

  const select = (fields: Record<string, unknown>) => {
    const keys = Object.keys(fields);
    let kind: string;
    if (keys.includes("url")) kind = "existingFull";
    else if (keys.includes("uploaderId")) kind = "existingOwner";
    else if (keys.includes("title")) kind = "posts";
    else if (keys.includes("name")) kind = "categories";
    else if (keys.includes("displayName")) kind = "profiles";
    else if (keys.includes("postTitle")) kind = "revisions";
    else kind = "unknown";
    state.selectKinds.push(kind);

    const chain = {
      from: () => chain,
      leftJoin: () => chain,
      where: (where: unknown) => {
        state.whereByKind[kind] = where;
        return chain;
      },
      limit: async (limit: number) => {
        state.limitByKind[kind] = limit;
        if (kind === "existingFull") {
          if (options.failLookup) throw secretError();
          return options.existing ?? [existingRow];
        }
        if (kind === "existingOwner") {
          if (options.failLookup) throw secretError();
          return (
            options.metadataExisting ?? [
              { id: existingRow.id, uploaderId: existingRow.uploaderId },
            ]
          );
        }
        if (kind === "posts") {
          if (options.failPosts) throw secretError();
          return options.posts ?? [];
        }
        if (kind === "categories") {
          if (options.failCategories) throw secretError();
          return options.categories ?? [];
        }
        if (kind === "profiles") {
          if (options.failProfiles) throw secretError();
          return options.profiles ?? [];
        }
        if (kind === "revisions") {
          if (options.failRevisions) throw secretError();
          return options.revisions ?? [];
        }
        return [];
      },
    };
    return chain;
  };

  const getDb = () => {
    state.getDbCalls += 1;
    if (options.failGetDb) throw secretError();
    return { select, insert: () => insertChain, update: () => updateChain };
  };

  vi.doMock("@/db", () => ({ getDb }));
  return state;
}

function makeCreateInput(overrides: Record<string, unknown> = {}) {
  return {
    storagePath: `uploads/${MEDIA_ID}.webp`,
    url: MEDIA_URL,
    width: 1200,
    height: 800,
    sizeBytes: 204800,
    mimeType: "image/webp" as const,
    altText: "Ly trà xanh",
    caption: "",
    credit: "",
    blurDataUrl: "data:image/webp;base64,AAAA",
    ...overrides,
  };
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/db");
  vi.restoreAllMocks();
});

describe("canManageStudioMedia — chủ ảnh hoặc editor+ (P3-05)", () => {
  it("ma trận 5 vai trò", async () => {
    const { canManageStudioMedia } = await import("@/features/studio/media-mutations");
    expect(canManageStudioMedia(actor("contributor", "u-ctv"), "u-ctv")).toBe(true);
    expect(canManageStudioMedia(actor("author", "u-ctv"), "u-ctv")).toBe(true);
    expect(canManageStudioMedia(actor("contributor", "u-ctv"), "u-khac")).toBe(false);
    expect(canManageStudioMedia(actor("author", "u-ctv"), "u-khac")).toBe(false);
    expect(canManageStudioMedia(actor("editor", "u-ed"), "u-khac")).toBe(true);
    expect(canManageStudioMedia(actor("admin", "u-ad"), "u-khac")).toBe(true);
    expect(canManageStudioMedia(actor("reader", "u-rd"), "u-rd")).toBe(false);
  });
});

describe("createMediaRecord — tạo bản ghi sau khi upload Storage (P3-05)", () => {
  it("reader bị chặn ở server, không chạm DB", async () => {
    const state = setupMutationDb();
    const { createMediaRecord } = await import("@/features/studio/media-mutations");
    const result = await createMediaRecord(actor("reader"), makeCreateInput());
    expect(result).toEqual({ ok: false, error: "forbidden" });
    expect(state.getDbCalls).toBe(0);
  });

  it("contributor: luôn gắn uploaderId=actor.id, status=active, caption/credit rỗng → null", async () => {
    const state = setupMutationDb();
    const { createMediaRecord } = await import("@/features/studio/media-mutations");
    const result = await createMediaRecord(
      actor("contributor", "u-ctv"),
      makeCreateInput({ caption: "", credit: "" }),
    );
    expect(state.insertedValues).toHaveLength(1);
    expect(state.insertedValues[0]).toMatchObject({
      uploaderId: "u-ctv",
      status: "active",
      storagePath: `uploads/${MEDIA_ID}.webp`,
      url: MEDIA_URL,
      width: 1200,
      height: 800,
      sizeBytes: 204800,
      mimeType: "image/webp",
      altText: "Ly trà xanh",
      caption: null,
      credit: null,
      blurDataUrl: "data:image/webp;base64,AAAA",
    });
    expect(state.insertedValues[0]?.createdAt).toBeInstanceOf(Date);
    expect(result).toEqual({
      ok: true,
      media: {
        id: MEDIA_ID,
        url: MEDIA_URL,
        storagePath: `uploads/${MEDIA_ID}.webp`,
        width: 1200,
        height: 800,
        sizeBytes: 204800,
        mimeType: "image/webp",
        altText: "Ly trà xanh",
        caption: "",
        credit: "",
        blurDataUrl: "data:image/webp;base64,AAAA",
        status: "active",
        createdAtLabel: formatDateTime(CREATED_AT),
        createdAtIso: toSiteIsoString(CREATED_AT),
        uploaderId: "u-ctv",
        uploaderName: null,
        canManage: true,
      },
    });
  });

  it("DB lỗi hoặc returning rỗng → db_error an toàn, chỉ log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    setupMutationDb({ failInsert: true });
    const { createMediaRecord } = await import("@/features/studio/media-mutations");
    expect(await createMediaRecord(actor("contributor", "u-ctv"), makeCreateInput())).toEqual({
      ok: false,
      error: "db_error",
    });

    vi.resetModules();
    setupMutationDb({ returningRows: null });
    const mod = await import("@/features/studio/media-mutations");
    expect(await mod.createMediaRecord(actor("contributor", "u-ctv"), makeCreateInput())).toEqual({
      ok: false,
      error: "db_error",
    });

    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] media create failed (Error); returning safe error.");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});

describe("updateMediaMetadata — chủ ảnh hoặc editor+ (P3-05)", () => {
  const input = {
    mediaId: MEDIA_ID,
    altText: "Mô tả mới",
    caption: "",
    credit: "Nguồn mới",
  };

  it("chủ ảnh (contributor) sửa được; trim theo schema, caption rỗng → null", async () => {
    const state = setupMutationDb();
    const { updateMediaMetadata } = await import("@/features/studio/media-mutations");
    const result = await updateMediaMetadata(actor("contributor", "u-ctv"), input);
    expect(result).toEqual({ ok: true });
    expect(state.selectKinds).toEqual(["existingOwner"]);
    expect(state.limitByKind.existingOwner).toBe(1);
    expect(collectParams(state.whereByKind.existingOwner)).toContain(MEDIA_ID);
    expect(state.updateSets).toEqual([
      { altText: "Mô tả mới", caption: null, credit: "Nguồn mới" },
    ]);
    expect(collectParams(state.updateWheres[0])).toContain(MEDIA_ID);
  });

  it("editor sửa được ảnh người khác; author khác chủ bị forbidden và không update", async () => {
    const editorState = setupMutationDb();
    const { updateMediaMetadata } = await import("@/features/studio/media-mutations");
    expect(await updateMediaMetadata(actor("editor", "u-editor"), input)).toEqual({ ok: true });
    expect(editorState.updateSets).toHaveLength(1);

    const authorState = setupMutationDb();
    expect(await updateMediaMetadata(actor("author", "u-other"), input)).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(authorState.updateSets).toHaveLength(0);
  });

  it("không tìm thấy ảnh → not_found; DB lỗi → db_error chỉ log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    setupMutationDb({ metadataExisting: [] });
    const { updateMediaMetadata } = await import("@/features/studio/media-mutations");
    expect(await updateMediaMetadata(actor("editor"), input)).toEqual({
      ok: false,
      error: "not_found",
    });

    vi.resetModules();
    setupMutationDb({ failUpdate: true });
    const mod = await import("@/features/studio/media-mutations");
    expect(await mod.updateMediaMetadata(actor("editor"), input)).toEqual({
      ok: false,
      error: "db_error",
    });

    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] media metadata update failed (Error); returning safe error.");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});

describe("archiveMedia — xoá mềm (archived), không xoá cứng, tra tham chiếu thật (P3-05)", () => {
  it("chủ ảnh, ảnh chưa được dùng: chuyển archived + quét đủ 4 nguồn tham chiếu", async () => {
    const state = setupMutationDb();
    const { archiveMedia } = await import("@/features/studio/media-mutations");
    const result = await archiveMedia(actor("contributor", "u-ctv"), MEDIA_ID);
    expect(result).toEqual({
      ok: true,
      alreadyArchived: false,
      inUse: false,
      references: [],
    });
    expect(state.selectKinds).toEqual([
      "existingFull",
      "posts",
      "categories",
      "profiles",
      "revisions",
    ]);
    expect(state.updateSets).toEqual([{ status: "archived" }]);
    expect(state.limitByKind.posts).toBe(20);
    expect(state.limitByKind.categories).toBe(20);
    expect(state.limitByKind.profiles).toBe(20);
    expect(state.limitByKind.revisions).toBe(20);

    expect(collectParams(state.whereByKind.posts)).toContain(MEDIA_ID);
    expect(collectParams(state.whereByKind.posts)).toContain(`%${MEDIA_URL}%`);
    expect(collectParams(state.whereByKind.categories)).toContain(MEDIA_ID);
    expect(collectParams(state.whereByKind.profiles)).toContain(MEDIA_ID);
    const revisionParams = collectParams(state.whereByKind.revisions);
    expect(revisionParams).toContain(MEDIA_ID);
    expect(revisionParams).toContain(`%${MEDIA_URL}%`);
  });

  it("editor lưu trữ ảnh người khác đang là cover/OG/nội dung/avatar/chuyên mục/bản cũ: inUse true + nhãn references", async () => {
    const state = setupMutationDb({
      posts: [{ id: "p1", title: "Bài A" }],
      categories: [{ id: "c1", name: "Công nghệ" }],
      profiles: [{ id: "u1", displayName: "Minh" }],
      revisions: [
        { id: "r1", postTitle: "Bài A" },
        { id: "r2", postTitle: null },
      ],
    });
    const { archiveMedia } = await import("@/features/studio/media-mutations");
    const result = await archiveMedia(actor("editor", "u-editor"), MEDIA_ID);
    expect(result).toEqual({
      ok: true,
      alreadyArchived: false,
      inUse: true,
      references: [
        { kind: "post", label: "Bài viết “Bài A”" },
        { kind: "category", label: "Chuyên mục “Công nghệ”" },
        { kind: "avatar", label: "Ảnh đại diện của Minh" },
        { kind: "revision", label: "Phiên bản cũ của bài “Bài A”" },
        { kind: "revision", label: "Phiên bản cũ của một bài viết đã xoá" },
      ],
    });
    expect(state.updateSets).toEqual([{ status: "archived" }]);
  });

  it("ảnh đã archived: không update lại nhưng vẫn báo alreadyArchived + tham chiếu", async () => {
    const state = setupMutationDb({
      existing: [{ id: MEDIA_ID, uploaderId: "u-ctv", url: MEDIA_URL, status: "archived" }],
      profiles: [{ id: "u1", displayName: "Minh" }],
    });
    const { archiveMedia } = await import("@/features/studio/media-mutations");
    const result = await archiveMedia(actor("editor", "u-editor"), MEDIA_ID);
    expect(result).toMatchObject({ ok: true, alreadyArchived: true, inUse: true });
    expect(state.updateSets).toHaveLength(0);
  });

  it("author khác chủ bị forbidden (không update, không quét tham chiếu); không tìm thấy → not_found", async () => {
    const forbiddenState = setupMutationDb();
    const { archiveMedia } = await import("@/features/studio/media-mutations");
    expect(await archiveMedia(actor("author", "u-other"), MEDIA_ID)).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(forbiddenState.updateSets).toHaveLength(0);
    expect(forbiddenState.selectKinds).toEqual(["existingFull"]);

    vi.resetModules();
    const missingState = setupMutationDb({ existing: [] });
    const missingMod = await import("@/features/studio/media-mutations");
    expect(await missingMod.archiveMedia(actor("editor"), MEDIA_ID)).toEqual({
      ok: false,
      error: "not_found",
    });
    expect(missingState.updateSets).toHaveLength(0);
  });

  it("DB lỗi ở bước tra cứu/update/tham chiếu → db_error an toàn, chỉ log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const options of [
      { failLookup: true },
      { failUpdate: true },
      { failPosts: true },
      { failCategories: true },
      { failProfiles: true },
      { failRevisions: true },
    ]) {
      vi.resetModules();
      setupMutationDb(options);
      const mod = await import("@/features/studio/media-mutations");
      expect(await mod.archiveMedia(actor("editor"), MEDIA_ID), JSON.stringify(options)).toEqual({
        ok: false,
        error: "db_error",
      });
    }
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] media archive failed (Error); returning safe error.");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});

describe("getStudioMediaArchiveInfo — thông báo tham chiếu sau lưu trữ (P3-05)", () => {
  it("chủ ảnh xem được thông tin tham chiếu của ảnh mình", async () => {
    setupMutationDb({ posts: [{ id: "p1", title: "Bài A" }] });
    const { getStudioMediaArchiveInfo } = await import("@/features/studio/media-mutations");
    const result = await getStudioMediaArchiveInfo(actor("contributor", "u-ctv"), MEDIA_ID);
    expect(result).toEqual({
      ok: true,
      inUse: true,
      references: [{ kind: "post", label: "Bài viết “Bài A”" }],
    });
  });

  it("contributor khác chủ bị forbidden; not_found; editor xem được ảnh người khác", async () => {
    const state = setupMutationDb({ posts: [{ id: "p1", title: "Bài A" }] });
    const { getStudioMediaArchiveInfo } = await import("@/features/studio/media-mutations");
    expect(await getStudioMediaArchiveInfo(actor("contributor", "u-other"), MEDIA_ID)).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(state.selectKinds).toEqual(["existingFull"]);

    vi.resetModules();
    setupMutationDb({ existing: [] });
    const mod = await import("@/features/studio/media-mutations");
    expect(await mod.getStudioMediaArchiveInfo(actor("editor"), MEDIA_ID)).toEqual({
      ok: false,
      error: "not_found",
    });

    vi.resetModules();
    setupMutationDb();
    const mod2 = await import("@/features/studio/media-mutations");
    expect(await mod2.getStudioMediaArchiveInfo(actor("editor", "u-editor"), MEDIA_ID)).toEqual({
      ok: true,
      inUse: false,
      references: [],
    });
  });

  it("DB lỗi → db_error, chỉ log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    setupMutationDb({ failPosts: true });
    const { getStudioMediaArchiveInfo } = await import("@/features/studio/media-mutations");
    expect(await getStudioMediaArchiveInfo(actor("editor"), MEDIA_ID)).toEqual({
      ok: false,
      error: "db_error",
    });
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] media archive info failed (Error); returning safe error.");
    expect(logged).not.toContain("secret");
  });
});
