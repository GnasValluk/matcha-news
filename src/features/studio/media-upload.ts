/**
 * Route Handler `POST /api/studio/media/upload` (P3-05, Node runtime).
 *
 * - `/api/studio/*` không đi qua `src/proxy.ts` nên handler tự xác thực phiên
 *   (`getAuthenticatedUser`, fail closed 401 JSON), kiểm `media:upload` và rate
 *   limit theo actor. Không dùng `requireStudioUser()` vì redirect HTML không
 *   phù hợp với fetch JSON.
 * - Không tin Content-Type/tên tệp: đọc bytes, kiểm magic bytes + dung lượng
 *   8MB, đọc metadata ảnh bằng sharp (chặn animated/>6000px), re-encode WebP
 *   chất lượng 82 + blurDataUrl rồi mới upload Storage (service role, server).
 * - Upload Storage trước, ghi DB sau; ghi DB lỗi thì xoá object vừa upload.
 * - Lỗi luôn `{ error: { code, message } }` tiếng Việt thân thiện, không lộ
 *   stack/DSN/secret; `Cache-Control: no-store`.
 */
import { createHash, randomUUID } from "node:crypto";
import { can, type AuthActor } from "@/features/auth/permissions";
import {
  getAuthenticatedUser,
  toAuthActor,
  type AuthenticatedUser,
} from "@/features/auth/session";
import { SlidingWindowRateLimiter, type RateLimitRule } from "@/lib/rate-limit";
import { createSupabaseMediaStorage, type MediaStorage } from "@/lib/supabase/storage";
import {
  buildMediaStoragePath,
  mediaTooLargeMessage,
  validateMediaUploadBuffer,
} from "./media-model";
import { createMediaRecord, type CreateMediaRecordInput, type CreateMediaRecordResult } from "./media-mutations";
import { processMediaImage, type ProcessMediaResult } from "./media-process";
import { parseMediaUploadMetadata } from "./media-schemas";
import { STUDIO_MEDIA_MAX_BYTES } from "./types";

export const MEDIA_UPLOAD_RATE_LIMIT_RULE: RateLimitRule = {
  limit: 20,
  windowMs: 10 * 60_000,
};

/** Dung lượng tối đa cho phép của multipart (bytes ảnh + boundary/header) trước khi đọc formData. */
export const MEDIA_UPLOAD_MULTIPART_OVERHEAD_BYTES = 64 * 1024;

const MESSAGES = {
  unauthenticated: "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tải ảnh lên.",
  forbidden: "Bạn không đủ quyền tải ảnh lên thư viện media.",
  rateLimited: "Bạn tải ảnh hơi nhanh. Vui lòng thử lại sau ít phút.",
  invalidBody: "Dữ liệu tải lên không hợp lệ. Hãy chọn lại ảnh và thử lại.",
  missingFile: "Chưa chọn ảnh để tải lên.",
  invalidMetadata: "Thông tin ảnh không hợp lệ.",
  storageNotConfigured:
    "Chưa cấu hình kho lưu trữ ảnh cho Studio. Nhờ quản trị viên bật bucket media rồi thử lại.",
  storageFailed: "Chưa tải được ảnh lên kho lưu trữ. Bạn thử lại sau ít phút.",
  dbFailed: "Ảnh đã tải lên nhưng chưa lưu được vào thư viện. Bạn thử lại sau ít phút.",
  internal: "Chưa tải được ảnh lên. Bạn thử lại sau ít phút.",
} as const;

export interface MediaUploadDeps {
  getUser?: () => Promise<AuthenticatedUser | null>;
  rateLimiter?: SlidingWindowRateLimiter;
  storage?: MediaStorage;
  processImage?: (bytes: Uint8Array) => Promise<ProcessMediaResult>;
  createRecord?: (
    actor: AuthActor,
    input: CreateMediaRecordInput,
  ) => Promise<CreateMediaRecordResult>;
  generateId?: () => string;
}

interface UploadedFileLike {
  name: string;
  size: number;
  type: string;
  arrayBuffer(): Promise<ArrayBuffer>;
}

function isUploadedFileLike(value: unknown): value is UploadedFileLike {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<UploadedFileLike>;
  return (
    typeof candidate.size === "number" &&
    typeof candidate.type === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.arrayBuffer === "function"
  );
}

function hashActorId(actorId: string): string {
  return createHash("sha256").update(actorId).digest("hex").slice(0, 32);
}

type HeaderMap = Record<string, string>;

function jsonResponse(body: unknown, status: number, headers: HeaderMap): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

function errorResponse(status: number, code: string, message: string, headers: HeaderMap = {}): Response {
  return jsonResponse({ error: { code, message } }, status, headers);
}

const defaultMediaUploadRateLimiter = new SlidingWindowRateLimiter();

const REJECT_STATUS: Readonly<Record<string, { status: number; code: string }>> = {
  empty: { status: 400, code: "EMPTY_FILE" },
  too_large: { status: 413, code: "FILE_TOO_LARGE" },
  svg: { status: 400, code: "SVG_NOT_ALLOWED" },
  executable: { status: 400, code: "EXECUTABLE_NOT_ALLOWED" },
  unsupported: { status: 400, code: "UNSUPPORTED_FILE" },
};

const PROCESS_REJECT: Readonly<Record<string, string>> = {
  invalid_image: "INVALID_IMAGE",
  too_large_dimensions: "IMAGE_TOO_LARGE_DIMENSIONS",
  animated_unsupported: "ANIMATED_NOT_SUPPORTED",
};

function logUploadError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] media upload ${scope} failed (${name}).`);
}

export function createMediaUploadPostHandler(
  deps: MediaUploadDeps = {},
): (request: Request) => Promise<Response> {
  const getUser = deps.getUser ?? getAuthenticatedUser;
  const rateLimiter = deps.rateLimiter ?? defaultMediaUploadRateLimiter;
  const storage = deps.storage ?? createSupabaseMediaStorage();
  const processImage = deps.processImage ?? processMediaImage;
  const createRecord = deps.createRecord ?? createMediaRecord;
  const generateId = deps.generateId ?? randomUUID;

  return async function handleMediaUploadPost(request: Request): Promise<Response> {
    let user: AuthenticatedUser | null;
    try {
      user = await getUser();
    } catch (error) {
      logUploadError("auth", error);
      user = null;
    }
    if (!user) return errorResponse(401, "UNAUTHENTICATED", MESSAGES.unauthenticated);
    const actor = toAuthActor(user);
    if (!can(actor, "media:upload")) {
      return errorResponse(403, "FORBIDDEN", MESSAGES.forbidden);
    }

    const rate = rateLimiter.consume(`media-upload:${hashActorId(actor.id)}`, MEDIA_UPLOAD_RATE_LIMIT_RULE);
    const rateHeaders: HeaderMap = {
      "X-RateLimit-Limit": String(rate.limit),
      "X-RateLimit-Remaining": String(rate.remaining),
      "X-RateLimit-Reset": String(Math.ceil(rate.resetAt / 1000)),
    };
    if (!rate.allowed) {
      const retryAfterSeconds = Math.max(1, Math.ceil(rate.retryAfterMs / 1000));
      return errorResponse(429, "RATE_LIMITED", MESSAGES.rateLimited, {
        ...rateHeaders,
        "Retry-After": String(retryAfterSeconds),
      });
    }

    try {
      // Chặn sớm theo Content-Length trước khi đọc multipart vào bộ nhớ.
      const rawLength = request.headers.get("content-length");
      const declaredLength = rawLength ? Number(rawLength) : Number.NaN;
      if (Number.isFinite(declaredLength) && declaredLength > 0) {
        const declaredFileBytes = Math.max(0, Math.floor(declaredLength) - MEDIA_UPLOAD_MULTIPART_OVERHEAD_BYTES);
        if (declaredFileBytes > STUDIO_MEDIA_MAX_BYTES) {
          return errorResponse(
            413,
            "FILE_TOO_LARGE",
            mediaTooLargeMessage(declaredFileBytes),
            rateHeaders,
          );
        }
      }

      let formData: FormData;
      try {
        formData = await request.formData();
      } catch {
        return errorResponse(400, "INVALID_BODY", MESSAGES.invalidBody, rateHeaders);
      }

      const file = formData.get("file");
      if (!isUploadedFileLike(file)) {
        return errorResponse(400, "MISSING_FILE", MESSAGES.missingFile, rateHeaders);
      }
      if (!Number.isFinite(file.size) || file.size <= 0) {
        return errorResponse(400, "EMPTY_FILE", "Tệp rỗng. Hãy chọn ảnh khác.", rateHeaders);
      }
      if (file.size > STUDIO_MEDIA_MAX_BYTES) {
        return errorResponse(413, "FILE_TOO_LARGE", mediaTooLargeMessage(file.size), rateHeaders);
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      if (bytes.byteLength > STUDIO_MEDIA_MAX_BYTES) {
        return errorResponse(413, "FILE_TOO_LARGE", mediaTooLargeMessage(bytes.byteLength), rateHeaders);
      }

      const validation = validateMediaUploadBuffer({
        bytes,
        size: bytes.byteLength,
        fileName: file.name,
      });
      if (!validation.ok) {
        const reject = REJECT_STATUS[validation.reason] ?? { status: 400, code: "UNSUPPORTED_FILE" };
        return errorResponse(reject.status, reject.code, validation.message, rateHeaders);
      }

      const metadata = parseMediaUploadMetadata({
        altText: formData.get("altText"),
        caption: formData.get("caption"),
        credit: formData.get("credit"),
      });
      if (!metadata.ok) {
        return errorResponse(400, "INVALID_METADATA", metadata.message, rateHeaders);
      }

      const processed = await processImage(bytes);
      if (!processed.ok) {
        return errorResponse(
          400,
          PROCESS_REJECT[processed.error] ?? "INVALID_IMAGE",
          processed.message,
          rateHeaders,
        );
      }

      if (!storage.isConfigured()) {
        return errorResponse(503, "STORAGE_NOT_CONFIGURED", MESSAGES.storageNotConfigured, rateHeaders);
      }

      const mediaId = generateId();
      const storagePath = buildMediaStoragePath(mediaId);
      const uploaded = await storage.upload({
        path: storagePath,
        body: processed.image.buffer,
        contentType: processed.image.mimeType,
      });
      if (!uploaded.ok) {
        const status = uploaded.error === "not_configured" ? 503 : 500;
        const code = uploaded.error === "not_configured" ? "STORAGE_NOT_CONFIGURED" : "STORAGE_UPLOAD_FAILED";
        const message =
          uploaded.error === "not_configured" ? MESSAGES.storageNotConfigured : MESSAGES.storageFailed;
        return errorResponse(status, code, message, rateHeaders);
      }

      const created = await createRecord(actor, {
        storagePath,
        url: uploaded.url,
        width: processed.image.width,
        height: processed.image.height,
        sizeBytes: processed.image.sizeBytes,
        mimeType: processed.image.mimeType,
        altText: metadata.value.altText,
        caption: metadata.value.caption,
        credit: metadata.value.credit,
        blurDataUrl: processed.image.blurDataUrl,
      });
      if (!created.ok) {
        // Không để object mồ côi trong bucket nếu ghi DB thất bại.
        try {
          await storage.remove([storagePath]);
        } catch (error) {
          logUploadError("rollback storage", error);
        }
        if (created.error === "forbidden") {
          return errorResponse(403, "FORBIDDEN", MESSAGES.forbidden, rateHeaders);
        }
        return errorResponse(500, "DB_ERROR", MESSAGES.dbFailed, rateHeaders);
      }

      return jsonResponse({ ok: true, media: created.media }, 201, rateHeaders);
    } catch (error) {
      logUploadError("handler", error);
      return errorResponse(500, "INTERNAL_ERROR", MESSAGES.internal, rateHeaders);
    }
  };
}
