/**
 * Kiểm tra URL an toàn cho nội dung render (allowlist protocol/host).
 * Mọi hàm trả `null` nếu URL không hợp lệ/không được phép — không bao giờ ném lỗi.
 */

const MAX_URL_LENGTH = 2048;
const CONTROL_OR_WHITESPACE = /[\u0000-\u001f\u007f\s]/;

/** Chỉ cho phép đường dẫn nội bộ `/...` (không phải `//host` hay chứa `\`). */
function isRootRelativePath(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\");
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** Link trong bài: http, https, mailto hoặc đường dẫn nội bộ `/...`. */
export function safeLinkHref(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > MAX_URL_LENGTH) return null;
  if (CONTROL_OR_WHITESPACE.test(value)) return null;
  if (isRootRelativePath(value)) return value;

  const url = parseUrl(value);
  if (!url) return null;
  if (url.protocol === "mailto:") {
    // mailto: có thể chứa nhiều địa chỉ; URL.href giữ nguyên phần sau scheme.
    return url.href;
  }
  if (url.protocol === "http:" || url.protocol === "https:") {
    if (url.username || url.password) return null;
    return url.href;
  }
  return null;
}

/** URL ảnh/nguồn: chỉ http(s) hoặc đường dẫn nội bộ; tuỳ chọn giới hạn host. */
export function safeHttpUrl(
  raw: unknown,
  options: { allowedHosts?: readonly string[] } = {},
): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > MAX_URL_LENGTH) return null;
  if (CONTROL_OR_WHITESPACE.test(value)) return null;
  if (isRootRelativePath(value)) return value;

  const url = parseUrl(value);
  if (!url) return null;
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;

  const allowed = options.allowedHosts;
  if (allowed && allowed.length > 0) {
    const hostname = url.hostname.toLowerCase();
    const hosts = allowed.map((host) => host.toLowerCase());
    if (!hosts.includes(hostname)) return null;
  }
  return url.href;
}

export type EmbedProvider = "youtube" | "vimeo";

export interface EmbedInfo {
  provider: EmbedProvider;
  id: string;
  /** URL chuẩn hoá tới domain privacy-enhanced. */
  src: string;
}

/**
 * Embed chỉ chấp nhận YouTube privacy-enhanced (`youtube-nocookie.com/embed/{id}`)
 * và Vimeo player (`player.vimeo.com/video/{id}`), bắt buộc HTTPS.
 */
export function parseEmbedUrl(raw: unknown): EmbedInfo | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > MAX_URL_LENGTH) return null;
  if (CONTROL_OR_WHITESPACE.test(value)) return null;

  const url = parseUrl(value);
  if (!url) return null;
  if (url.protocol !== "https:" || url.username || url.password) return null;
  // Chỉ nhận URL player sạch: query/hash/port lạ có thể bật autoplay hoặc trỏ sai dịch vụ.
  if (url.search || url.hash || url.port) return null;

  const host = url.hostname.toLowerCase();
  if (host === "www.youtube-nocookie.com" || host === "youtube-nocookie.com") {
    const match = /^\/embed\/([A-Za-z0-9_-]{6,32})\/?$/.exec(url.pathname);
    const id = match?.[1];
    if (id) {
      return {
        provider: "youtube",
        id,
        src: `https://www.youtube-nocookie.com/embed/${id}`,
      };
    }
    return null;
  }

  if (host === "player.vimeo.com") {
    const match = /^\/video\/([0-9]{6,12})\/?$/.exec(url.pathname);
    const id = match?.[1];
    if (id) {
      return { provider: "vimeo", id, src: `https://player.vimeo.com/video/${id}` };
    }
    return null;
  }

  return null;
}
