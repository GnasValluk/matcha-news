/**
 * Adapter Supabase Storage cho media đã tối ưu (P3-05, server-only).
 *
 * - Dùng service role key đọc qua `getSupabaseStorageEnv()` (không lộ ra client,
 *   không log secret/URL đầy đủ); bucket public `media`, ghi/ xoá chỉ từ server.
 * - Thiếu env hoặc bucket chưa tạo → `isConfigured()`/`upload()` trả lỗi an toàn
 *   để caller hiển thị thông báo tiếng Việt thân thiện.
 * - Upload dùng tên UUID (`upsert: false`) nên object bất biến, cache dài hạn.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseStorageEnv } from "@/lib/env";
import { STUDIO_MEDIA_BUCKET } from "@/features/studio/types";

export interface MediaStorageUploadInput {
  path: string;
  body: Uint8Array;
  contentType: string;
}

export type MediaStorageUploadResult =
  | { ok: true; url: string }
  | { ok: false; error: "not_configured" | "upload_failed" };

export interface MediaStorage {
  isConfigured(): boolean;
  upload(input: MediaStorageUploadInput): Promise<MediaStorageUploadResult>;
  /** Xoá tối đa 100 object; trả `true` khi lệnh xoá thành công. */
  remove(paths: readonly string[]): Promise<boolean>;
}

export interface SupabaseStorageConfig {
  url: string;
  serviceRoleKey: string;
}

/** Parse thuần cấu hình Storage — dùng được trong unit test (không đọc env). */
export function parseSupabaseStorageConfig(input: {
  url?: string | null;
  serviceRoleKey?: string | null;
}): SupabaseStorageConfig | null {
  const rawUrl = input.url?.trim();
  const serviceRoleKey = input.serviceRoleKey?.trim();
  if (!rawUrl || !serviceRoleKey) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  } catch {
    return null;
  }
  return { url: rawUrl.replace(/\/+$/, ""), serviceRoleKey };
}

/** URL public chuẩn của Supabase Storage (path được encode từng đoạn). */
export function buildMediaPublicUrl(baseUrl: string, storagePath: string): string {
  const encodedPath = storagePath
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${baseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${STUDIO_MEDIA_BUCKET}/${encodedPath}`;
}

function errorName(error: unknown): string {
  if (error instanceof Error) return error.name;
  if (error && typeof error === "object" && "name" in error) {
    const name = (error as { name?: unknown }).name;
    return typeof name === "string" ? name : "unknown";
  }
  return "unknown";
}

/**
 * Client Storage service-role tạo lười theo nhu cầu. Mỗi adapter giữ một client
 * riêng (không persist session, không refresh token trình duyệt).
 */
export function createSupabaseMediaStorage(): MediaStorage {
  let client: SupabaseClient | null = null;
  let baseUrl: string | null = null;

  function ensureClient(): { client: SupabaseClient; baseUrl: string } | null {
    if (client && baseUrl) return { client, baseUrl };
    const env = getSupabaseStorageEnv();
    if (!env) return null;
    client = createClient(env.url, env.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    baseUrl = env.url;
    return { client, baseUrl };
  }

  return {
    isConfigured(): boolean {
      return getSupabaseStorageEnv() !== null;
    },

    async upload({ path, body, contentType }): Promise<MediaStorageUploadResult> {
      const current = ensureClient();
      if (!current) return { ok: false, error: "not_configured" };
      try {
        const { error } = await current.client.storage
          .from(STUDIO_MEDIA_BUCKET)
          .upload(path, body, { contentType, upsert: false, cacheControl: "31536000" });
        if (error) {
          console.error(`[studio] media storage upload failed (${errorName(error)}).`);
          return { ok: false, error: "upload_failed" };
        }
        return { ok: true, url: buildMediaPublicUrl(current.baseUrl, path) };
      } catch (error) {
        console.error(`[studio] media storage upload failed (${errorName(error)}).`);
        return { ok: false, error: "upload_failed" };
      }
    },

    async remove(paths): Promise<boolean> {
      if (paths.length === 0) return true;
      const current = ensureClient();
      if (!current) return false;
      try {
        const { error } = await current.client.storage
          .from(STUDIO_MEDIA_BUCKET)
          .remove([...paths]);
        if (error) {
          console.error(`[studio] media storage remove failed (${errorName(error)}).`);
          return false;
        }
        return true;
      } catch (error) {
        console.error(`[studio] media storage remove failed (${errorName(error)}).`);
        return false;
      }
    },
  };
}
