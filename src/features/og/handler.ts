/**
 * Xử lý request ảnh OG động (P2-11) — tách khỏi route để test không cần Next runtime.
 *
 * Luồng:
 * 1. Kiểm tra kind/slug/version; nạp subject tối thiểu từ DB (loader có cache riêng).
 * 2. Version trong URL phải khớp version hiện tại (`content_version` bài viết hoặc
 *    hash nội dung category/author) → mới render và trả `Cache-Control: immutable`.
 * 3. Slug sai/không tìm thấy/version cũ/render lỗi/quá thời gian/quá 300KB → trả
 *    ảnh PNG tĩnh thương hiệu với cache ngắn (300s), không cache immutable.
 *
 * Header `X-OG-Source` (`dynamic` | `fallback`) + `X-OG-Reason` giúp kiểm thử vận hành.
 */
import {
  OG_CACHE_IMMUTABLE,
  OG_CACHE_SHORT,
  OG_MAX_BYTES,
  OG_RENDER_TIMEOUT_MS,
  buildOgModel,
  getOgSubjectVersion,
  isOgRouteKind,
  parseOgVersion,
} from "./model";
import { isValidSlug } from "@/lib/slug";
import { loadOgFallbackPng } from "./assets";
import { getOgSubject } from "./queries";
import { renderOgImage } from "./render";
import { OG_ROUTE_KINDS } from "./types";
import type {
  OgArticleSubject,
  OgAuthorSubject,
  OgCategorySubject,
  OgImageModel,
  OgKind,
  OgSubject,
} from "./types";

export type OgSubjectLoader = (kind: OgKind, slug: string) => Promise<OgSubject | null>;

export interface OgHandlerDeps {
  loadSubject: OgSubjectLoader;
  render: (model: OgImageModel) => Promise<Buffer>;
  loadFallback: () => Buffer;
  timeoutMs: number;
}

export type OgHandlerOverrides = Partial<OgHandlerDeps>;

export interface OgRequestTarget {
  kind: string;
  slug: string;
  version: string | null;
}

export type OgFallbackReason =
  | "invalid-kind"
  | "invalid-slug"
  | "invalid-version"
  | "not-found"
  | "version-mismatch"
  | "render-error"
  | "render-timeout"
  | "render-invalid";

class OgTimeoutError extends Error {
  constructor() {
    super("OG render timed out");
    this.name = "OgTimeoutError";
  }
}

async function defaultLoadSubject(kind: OgKind, slug: string): Promise<OgSubject | null> {
  if (kind === "article") return getOgSubject("article", slug);
  if (kind === "category") return getOgSubject("category", slug);
  return getOgSubject("author", slug);
}

const DEFAULT_DEPS: OgHandlerDeps = {
  loadSubject: defaultLoadSubject,
  render: renderOgImage,
  loadFallback: loadOgFallbackPng,
  timeoutMs: OG_RENDER_TIMEOUT_MS,
};

function normalizeTimeout(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : OG_RENDER_TIMEOUT_MS;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new OgTimeoutError()), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function pngResponse(
  bytes: Buffer,
  cacheControl: string,
  source: "dynamic" | "fallback",
  reason?: OgFallbackReason,
): Response {
  const headers = new Headers({
    "Content-Type": "image/png",
    "Content-Length": String(bytes.length),
    "Cache-Control": cacheControl,
    "X-OG-Source": source,
  });
  if (reason) headers.set("X-OG-Reason", reason);
  return new Response(new Uint8Array(bytes), { status: 200, headers });
}

function logRenderFailure(error: unknown): void {
  const code = error instanceof Error ? error.name : "unknown";
  console.error(`[og] render failed (${code}); serving static fallback.`);
}

/** Xử lý một request `/api/og/:kind/:slug?v=...`; mọi nhánh lỗi dữ liệu đều có ảnh fallback. */
export async function handleOgRequest(
  target: OgRequestTarget,
  overrides: OgHandlerOverrides = {},
): Promise<Response> {
  const deps: OgHandlerDeps = { ...DEFAULT_DEPS, ...overrides };
  const timeoutMs = normalizeTimeout(deps.timeoutMs);
  const fallback = (reason: OgFallbackReason): Response =>
    pngResponse(deps.loadFallback(), OG_CACHE_SHORT, "fallback", reason);

  if (!isOgRouteKind(target.kind)) return fallback("invalid-kind");
  const slug = target.slug.trim();
  const version = parseOgVersion(target.version);
  if (slug.length === 0) return fallback("invalid-slug");
  if (!isValidSlug(slug)) return fallback("invalid-slug");
  if (!version) return fallback("invalid-version");

  const kind = OG_ROUTE_KINDS[target.kind];
  let subject: OgSubject | null = null;
  try {
    subject = await deps.loadSubject(kind, slug);
  } catch (error) {
    logRenderFailure(error);
    subject = null;
  }
  if (!subject) return fallback("not-found");

  let model: OgImageModel;
  let currentVersion: string;
  if (kind === "article") {
    const article = subject as OgArticleSubject;
    currentVersion = getOgSubjectVersion("article", article);
    if (currentVersion !== version) return fallback("version-mismatch");
    if (article.slug !== slug) return fallback("not-found");
    model = buildOgModel("article", article);
  } else if (kind === "category") {
    const category = subject as OgCategorySubject;
    currentVersion = getOgSubjectVersion("category", category);
    if (currentVersion !== version) return fallback("version-mismatch");
    if (category.slug !== slug) return fallback("not-found");
    model = buildOgModel("category", category);
  } else {
    const author = subject as OgAuthorSubject;
    currentVersion = getOgSubjectVersion("author", author);
    if (currentVersion !== version) return fallback("version-mismatch");
    if (author.slug !== slug) return fallback("not-found");
    model = buildOgModel("author", author);
  }

  try {
    const bytes = await withTimeout(Promise.resolve().then(() => deps.render(model)), timeoutMs);
    if (!Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > OG_MAX_BYTES) {
      return fallback("render-invalid");
    }
    return pngResponse(bytes, OG_CACHE_IMMUTABLE, "dynamic");
  } catch (error) {
    if (error instanceof OgTimeoutError) {
      console.error("[og] render failed (timeout); serving static fallback.");
      return fallback("render-timeout");
    }
    logRenderFailure(error);
    return fallback("render-error");
  }
}
