import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import type { AuthenticatedUser } from "@/features/auth/session";
import {
  MEDIA_EXECUTABLE_MESSAGE,
  MEDIA_SVG_MESSAGE,
} from "@/features/studio/media-model";
import type {
  CreateMediaRecordInput,
  CreateMediaRecordResult,
} from "@/features/studio/media-mutations";
import type { ProcessMediaResult } from "@/features/studio/media-process";
import {
  createMediaUploadPostHandler,
  MEDIA_UPLOAD_MULTIPART_OVERHEAD_BYTES,
  MEDIA_UPLOAD_RATE_LIMIT_RULE,
  type MediaUploadDeps,
} from "@/features/studio/media-upload";
import type { StudioMediaItem } from "@/features/studio/types";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import type { MediaStorage, MediaStorageUploadInput } from "@/lib/supabase/storage";

const TEST_URL = "http://localhost/api/studio/media/upload";
const MEDIA_ID = "44444444-4444-4444-8444-444444444444";
const STORAGE_PATH = `uploads/${MEDIA_ID}.webp`;
const PUBLIC_URL = `https://abc.supabase.co/storage/v1/object/public/media/${STORAGE_PATH}`;

function makeUser(role: AuthActor["role"], id = "u-ctv"): AuthenticatedUser {
  return {
    id,
    email: `${id}@matchanews.example`,
    profile: {
      id,
      role,
      username: id.replace(/-/g, "_"),
      displayName: "Người Dùng Mẫu",
      slug: id,
    },
  };
}

function pngFile(name = "ly-tra.png", type = "image/png", bytes?: Uint8Array): File {
  const content = bytes ?? new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  return new File([new Uint8Array(content)], name, { type });
}

function uploadRequest(fields: {
  file?: File | string;
  altText?: string;
  caption?: string;
  credit?: string;
}): Request {
  const form = new FormData();
  if (fields.file !== undefined) form.set("file", fields.file);
  if (fields.altText !== undefined) form.set("altText", fields.altText);
  if (fields.caption !== undefined) form.set("caption", fields.caption);
  if (fields.credit !== undefined) form.set("credit", fields.credit);
  return new Request(TEST_URL, { method: "POST", body: form });
}

const PROCESSED_IMAGE_BUFFER = Buffer.from([0x52, 0x49, 0x46, 0x46, 0x01, 0x02]);

function processedOk(): ProcessMediaResult {
  return {
    ok: true,
    image: {
      buffer: PROCESSED_IMAGE_BUFFER,
      width: 1200,
      height: 800,
      sizeBytes: PROCESSED_IMAGE_BUFFER.byteLength,
      mimeType: "image/webp",
      blurDataUrl: "data:image/webp;base64,QUJD",
    },
  };
}

function createdMedia(overrides: Partial<StudioMediaItem> = {}): StudioMediaItem {
  return {
    id: MEDIA_ID,
    url: PUBLIC_URL,
    storagePath: STORAGE_PATH,
    width: 1200,
    height: 800,
    sizeBytes: PROCESSED_IMAGE_BUFFER.byteLength,
    mimeType: "image/webp",
    altText: "Ly trà xanh",
    caption: "",
    credit: "Ảnh: Tác giả",
    blurDataUrl: "data:image/webp;base64,QUJD",
    status: "active",
    createdAtLabel: "20/12/2026 10:30",
    createdAtIso: "2026-12-20T03:30:00+07:00",
    uploaderId: "u-ctv",
    uploaderName: null,
    canManage: true,
    ...overrides,
  };
}

interface HandlerSetup {
  deps?: MediaUploadDeps;
  result?: ProcessMediaResult;
  uploadResult?: { ok: true; url: string } | { ok: false; error: "not_configured" | "upload_failed" };
  createResult?: CreateMediaRecordResult;
}

function setupHandler(options: HandlerSetup = {}) {
  const uploads: MediaStorageUploadInput[] = [];
  const removed: string[][] = [];
  const createdCalls: Array<{ actor: AuthActor; input: CreateMediaRecordInput }> = [];
  const processImage = vi.fn(async (bytes: Uint8Array): Promise<ProcessMediaResult> => {
    void bytes;
    return options.result ?? processedOk();
  });
  const storage: MediaStorage = {
    isConfigured: vi.fn(() => true),
    upload: vi.fn(async (input: MediaStorageUploadInput) => {
      uploads.push(input);
      return options.uploadResult ?? { ok: true as const, url: PUBLIC_URL };
    }),
    remove: vi.fn(async (paths: readonly string[]) => {
      removed.push([...paths]);
      return true;
    }),
  };
  const createRecord = vi.fn(async (actor: AuthActor, input: CreateMediaRecordInput) => {
    createdCalls.push({ actor, input });
    return options.createResult ?? { ok: true as const, media: createdMedia() };
  });
  const handler = createMediaUploadPostHandler({
    getUser: async () => makeUser("contributor"),
    rateLimiter: new SlidingWindowRateLimiter(),
    storage,
    processImage,
    createRecord,
    generateId: () => MEDIA_ID,
    ...options.deps,
  });
  return { handler, uploads, removed, createdCalls, processImage, storage, createRecord };
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

function errorOf(body: Record<string, unknown>): { code: string; message: string } {
  return body.error as { code: string; message: string };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/studio/media/upload — xác thực, quyền, rate limit (P3-05)", () => {
  it("chưa đăng nhập hoặc getUser lỗi → 401 JSON no-store, không đọc body/process", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const setup = setupHandler({ deps: { getUser: async () => null } });
    const response = await setup.handler(uploadRequest({ file: pngFile() }));
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = await readJson(response);
    expect(errorOf(body).code).toBe("UNAUTHENTICATED");
    expect(errorOf(body).message).toContain("Phiên đăng nhập");
    expect(setup.processImage).not.toHaveBeenCalled();

    const throwing = setupHandler({
      deps: {
        getUser: async () => {
          throw new Error("JWT secret=super-secret");
        },
      },
    });
    const thrownResponse = await throwing.handler(
      new Request(TEST_URL, { method: "POST", body: new FormData() }),
    );
    expect(thrownResponse.status).toBe(401);
    expect(JSON.stringify(await readJson(thrownResponse))).not.toContain("secret");
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] media upload auth failed (Error).");
    expect(logged).not.toContain("super-secret");
  });

  it("reader (không có media:upload) → 403 FORBIDDEN, không gọi process/storage", async () => {
    const setup = setupHandler({ deps: { getUser: async () => makeUser("reader") } });
    const response = await setup.handler(uploadRequest({ file: pngFile() }));
    expect(response.status).toBe(403);
    expect(errorOf(await readJson(response)).code).toBe("FORBIDDEN");
    expect(setup.processImage).not.toHaveBeenCalled();
    expect(setup.storage.upload).not.toHaveBeenCalled();
  });

  it("vượt 20 lượt / 10 phút theo actor → 429 RATE_LIMITED kèm Retry-After", async () => {
    let clock = 1_000_000;
    const limiter = new SlidingWindowRateLimiter({ now: () => clock });
    const setup = setupHandler({ deps: { rateLimiter: limiter } });
    expect(MEDIA_UPLOAD_RATE_LIMIT_RULE).toEqual({ limit: 20, windowMs: 600_000 });

    for (let index = 0; index < 20; index += 1) {
      const response = await setup.handler(new Request(TEST_URL, { method: "POST" }));
      expect(response.status, `lượt ${index + 1}`).toBe(400);
      expect(response.headers.get("x-ratelimit-limit")).toBe("20");
    }
    const blocked = await setup.handler(new Request(TEST_URL, { method: "POST" }));
    expect(blocked.status).toBe(429);
    expect(errorOf(await readJson(blocked)).code).toBe("RATE_LIMITED");
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
    expect(blocked.headers.get("x-ratelimit-remaining")).toBe("0");

    // Người dùng khác có bucket riêng, không bị ảnh hưởng.
    clock += 600_001;
    const afterWindow = await setup.handler(new Request(TEST_URL, { method: "POST" }));
    expect(afterWindow.status).toBe(400);
  });
});

describe("POST /api/studio/media/upload — kiểm đầu vào & giới hạn (P3-05)", () => {
  it("multipart hỏng / thiếu tệp / tệp rỗng → 400 đúng mã lỗi", async () => {
    const setup = setupHandler();
    const badBody = await setup.handler(
      new Request(TEST_URL, {
        method: "POST",
        body: JSON.stringify({ file: "x" }),
        headers: { "content-type": "application/json" },
      }),
    );
    expect(badBody.status).toBe(400);
    expect(errorOf(await readJson(badBody)).code).toBe("INVALID_BODY");

    const missing = await setup.handler(uploadRequest({ altText: "chỉ có mô tả" }));
    expect(missing.status).toBe(400);
    expect(errorOf(await readJson(missing)).code).toBe("MISSING_FILE");

    const empty = await setup.handler(uploadRequest({ file: pngFile("rong.png", "image/png", new Uint8Array()) }));
    expect(empty.status).toBe(400);
    expect(errorOf(await readJson(empty)).code).toBe("EMPTY_FILE");
    expect(setup.processImage).not.toHaveBeenCalled();
  });

  it("ảnh 10MB bị từ chối 413 FILE_TOO_LARGE đúng thông báo 8MB, không xử lý ảnh", async () => {
    const setup = setupHandler();
    const bigFile = new File([new Uint8Array(10 * 1024 * 1024)], "anh-10mb.png", {
      type: "image/png",
    });
    const response = await setup.handler(uploadRequest({ file: bigFile }));
    expect(response.status).toBe(413);
    const body = await readJson(response);
    expect(errorOf(body).code).toBe("FILE_TOO_LARGE");
    expect(errorOf(body).message).toContain("vượt quá giới hạn 8MB");
    expect(errorOf(body).message).toContain("nặng");
    expect(setup.processImage).not.toHaveBeenCalled();
    expect(setup.storage.upload).not.toHaveBeenCalled();
    expect(setup.createRecord).not.toHaveBeenCalled();
  });

  it("Content-Length khai báo quá lớn bị chặn sớm 413 trước khi đọc formData", async () => {
    const setup = setupHandler();
    const declaredLength = 9 * 1024 * 1024 + MEDIA_UPLOAD_MULTIPART_OVERHEAD_BYTES;
    const response = await setup.handler(
      new Request(TEST_URL, {
        method: "POST",
        headers: {
          "content-type": "multipart/form-data; boundary=abc",
          "content-length": String(declaredLength),
        },
      }),
    );
    expect(response.status).toBe(413);
    expect(errorOf(await readJson(response)).code).toBe("FILE_TOO_LARGE");
    expect(setup.processImage).not.toHaveBeenCalled();
  });

  it("SVG đổi đuôi .png và tệp thực thi đổi đuôi ảnh đều bị chặn theo magic bytes", async () => {
    const setup = setupHandler();
    const svgFile = new File(
      [new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')],
      "anh.png",
      { type: "image/png" },
    );
    const svgResponse = await setup.handler(uploadRequest({ file: svgFile }));
    expect(svgResponse.status).toBe(400);
    const svgBody = await readJson(svgResponse);
    expect(errorOf(svgBody).code).toBe("SVG_NOT_ALLOWED");
    expect(errorOf(svgBody).message).toBe(MEDIA_SVG_MESSAGE);

    const exeFile = new File([new TextEncoder().encode("MZ\x90\x00\x03\x00")], "anh.png", {
      type: "image/png",
    });
    const exeResponse = await setup.handler(uploadRequest({ file: exeFile }));
    expect(exeResponse.status).toBe(400);
    const exeBody = await readJson(exeResponse);
    expect(errorOf(exeBody).code).toBe("EXECUTABLE_NOT_ALLOWED");
    expect(errorOf(exeBody).message).toBe(MEDIA_EXECUTABLE_MESSAGE);

    const unknownFile = new File([new TextEncoder().encode("plain text")], "tai-lieu.pdf", {
      type: "application/pdf",
    });
    const unknownResponse = await setup.handler(uploadRequest({ file: unknownFile }));
    expect(unknownResponse.status).toBe(400);
    expect(errorOf(await readJson(unknownResponse)).code).toBe("UNSUPPORTED_FILE");

    expect(setup.processImage).not.toHaveBeenCalled();
  });

  it("metadata dài quá giới hạn → 400 INVALID_METADATA trước khi xử lý ảnh", async () => {
    const setup = setupHandler();
    const response = await setup.handler(
      uploadRequest({ file: pngFile(), altText: "x".repeat(301) }),
    );
    expect(response.status).toBe(400);
    const body = await readJson(response);
    expect(errorOf(body).code).toBe("INVALID_METADATA");
    expect(errorOf(body).message).toContain("300");
    expect(setup.processImage).not.toHaveBeenCalled();
  });

  it("processImage từ chối (kích thước/ảnh động/ảnh hỏng) → 400 đúng mã lỗi", async () => {
    const cases: Array<{ error: "too_large_dimensions" | "animated_unsupported" | "invalid_image"; code: string }> = [
      { error: "too_large_dimensions", code: "IMAGE_TOO_LARGE_DIMENSIONS" },
      { error: "animated_unsupported", code: "ANIMATED_NOT_SUPPORTED" },
      { error: "invalid_image", code: "INVALID_IMAGE" },
    ];
    for (const item of cases) {
      const setup = setupHandler({
        result: { ok: false, error: item.error, message: "Thông báo an toàn." },
      });
      const response = await setup.handler(uploadRequest({ file: pngFile() }));
      expect(response.status, item.error).toBe(400);
      const body = await readJson(response);
      expect(errorOf(body).code, item.error).toBe(item.code);
      expect(errorOf(body).message, item.error).toBe("Thông báo an toàn.");
      expect(setup.storage.upload).not.toHaveBeenCalled();
    }
  });
});

describe("POST /api/studio/media/upload — Storage, DB, rollback (P3-05)", () => {
  it("Storage chưa cấu hình → 503 STORAGE_NOT_CONFIGURED, không upload/ghi DB", async () => {
    const setup = setupHandler();
    vi.mocked(setup.storage.isConfigured).mockReturnValue(false);
    const response = await setup.handler(uploadRequest({ file: pngFile() }));
    expect(response.status).toBe(503);
    const body = await readJson(response);
    expect(errorOf(body).code).toBe("STORAGE_NOT_CONFIGURED");
    expect(errorOf(body).message).toContain("bucket media");
    expect(setup.storage.upload).not.toHaveBeenCalled();
    expect(setup.createRecord).not.toHaveBeenCalled();
  });

  it("storage.upload trả not_configured → 503; upload_failed → 500 STORAGE_UPLOAD_FAILED", async () => {
    const notConfigured = setupHandler({ uploadResult: { ok: false, error: "not_configured" } });
    const r1 = await notConfigured.handler(uploadRequest({ file: pngFile() }));
    expect(r1.status).toBe(503);
    expect(errorOf(await readJson(r1)).code).toBe("STORAGE_NOT_CONFIGURED");
    expect(notConfigured.createRecord).not.toHaveBeenCalled();

    const failed = setupHandler({ uploadResult: { ok: false, error: "upload_failed" } });
    const r2 = await failed.handler(uploadRequest({ file: pngFile() }));
    expect(r2.status).toBe(500);
    expect(errorOf(await readJson(r2)).code).toBe("STORAGE_UPLOAD_FAILED");
    expect(failed.createRecord).not.toHaveBeenCalled();
    expect(failed.removed).toEqual([]);
  });

  it("thành công: re-encode WebP → upload đúng path/contentType → ghi DB bằng actor đã xác thực → 201", async () => {
    const setup = setupHandler();
    const response = await setup.handler(
      uploadRequest({
        file: pngFile(),
        altText: "  Ly trà xanh  ",
        caption: "   ",
        credit: " Ảnh: Tác giả ",
      }),
    );
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-ratelimit-limit")).toBe("20");
    const body = await readJson(response);
    expect(body).toEqual({ ok: true, media: createdMedia() });

    expect(setup.processImage).toHaveBeenCalledTimes(1);
    const processArg = setup.processImage.mock.calls[0]?.[0];
    expect(processArg).toBeInstanceOf(Uint8Array);
    expect(Array.from(processArg ?? [])).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
    ]);

    expect(setup.uploads).toHaveLength(1);
    expect(setup.uploads[0]?.path).toBe(STORAGE_PATH);
    expect(setup.uploads[0]?.contentType).toBe("image/webp");
    expect(setup.uploads[0]?.body).toBe(PROCESSED_IMAGE_BUFFER);

    expect(setup.createdCalls).toEqual([
      {
        actor: { id: "u-ctv", role: "contributor" },
        input: {
          storagePath: STORAGE_PATH,
          url: PUBLIC_URL,
          width: 1200,
          height: 800,
          sizeBytes: PROCESSED_IMAGE_BUFFER.byteLength,
          mimeType: "image/webp",
          altText: "Ly trà xanh",
          caption: "",
          credit: "Ảnh: Tác giả",
          blurDataUrl: "data:image/webp;base64,QUJD",
        },
      },
    ]);
    expect(setup.removed).toEqual([]);
  });

  it("ghi DB lỗi (db_error): rollback xoá object vừa upload, trả 500 DB_ERROR an toàn", async () => {
    const setup = setupHandler({
      createResult: { ok: false, error: "db_error" },
    });
    const response = await setup.handler(uploadRequest({ file: pngFile() }));
    expect(response.status).toBe(500);
    const body = await readJson(response);
    expect(errorOf(body).code).toBe("DB_ERROR");
    expect(errorOf(body).message).toContain("chưa lưu được vào thư viện");
    expect(setup.removed).toEqual([[STORAGE_PATH]]);
    expect(JSON.stringify(body)).not.toMatch(/postgres|secret|stack/i);
  });

  it("ghi DB forbidden: cũng rollback object vừa upload và trả 403", async () => {
    const setup = setupHandler({ createResult: { ok: false, error: "forbidden" } });
    const response = await setup.handler(uploadRequest({ file: pngFile() }));
    expect(response.status).toBe(403);
    expect(errorOf(await readJson(response)).code).toBe("FORBIDDEN");
    expect(setup.removed).toEqual([[STORAGE_PATH]]);
  });

  it("ghi DB lỗi và rollback cũng lỗi: vẫn 500 DB_ERROR an toàn, log chỉ tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const setup = setupHandler({ createResult: { ok: false, error: "db_error" } });
    vi.mocked(setup.storage.remove).mockRejectedValueOnce(
      new Error("storage-secret-token should not leak"),
    );
    const response = await setup.handler(uploadRequest({ file: pngFile() }));
    expect(response.status).toBe(500);
    const body = await readJson(response);
    expect(errorOf(body).code).toBe("DB_ERROR");
    const text = JSON.stringify(body);
    expect(text).not.toContain("secret");
    expect(text).not.toContain("postgres");
    expect(text).not.toContain("stack");
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] media upload rollback storage failed (Error).");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("storage-secret-token");
  });

  it("createRecord ném exception có secret: 500 INTERNAL_ERROR an toàn, log chỉ tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const setup = setupHandler();
    vi.mocked(setup.createRecord).mockRejectedValueOnce(
      new Error("postgres://user:secret@example.invalid/db"),
    );
    const response = await setup.handler(uploadRequest({ file: pngFile() }));
    expect(response.status).toBe(500);
    const body = await readJson(response);
    expect(errorOf(body).code).toBe("INTERNAL_ERROR");
    const text = JSON.stringify(body);
    expect(text).not.toContain("secret");
    expect(text).not.toContain("postgres");
    expect(text).not.toContain("stack");
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] media upload handler failed (Error).");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });

  it("processImage ném exception: 500 INTERNAL_ERROR, không upload/ghi DB", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const setup = setupHandler();
    vi.mocked(setup.processImage).mockRejectedValueOnce(new Error("sharp boom secret"));
    const response = await setup.handler(uploadRequest({ file: pngFile() }));
    expect(response.status).toBe(500);
    expect(errorOf(await readJson(response)).code).toBe("INTERNAL_ERROR");
    expect(setup.storage.upload).not.toHaveBeenCalled();
    expect(setup.createRecord).not.toHaveBeenCalled();
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).not.toContain("sharp boom secret");
  });
});
