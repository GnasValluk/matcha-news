import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  buildMediaPublicUrl,
  parseSupabaseStorageConfig,
} from "@/lib/supabase/storage";
import {
  MEDIA_ANIMATED_MESSAGE,
  MEDIA_EMPTY_MESSAGE,
  MEDIA_EXECUTABLE_MESSAGE,
  MEDIA_INVALID_IMAGE_MESSAGE,
  MEDIA_SVG_MESSAGE,
  MEDIA_UNSUPPORTED_MESSAGE,
  buildMediaStoragePath,
  buildStudioMediaArchivedHref,
  buildStudioMediaListHref,
  formatMediaBytes,
  formatMediaMimeLabel,
  hasActiveStudioMediaFilters,
  isMediaStoragePath,
  isStudioMediaId,
  isSvgMediaUrl,
  looksLikeExecutableBytes,
  looksLikeSvgBytes,
  mediaTooLargeMessage,
  normalizeOptionalAltText,
  parseStudioMediaArchiveNoticeId,
  parseStudioMediaListParams,
  sniffRasterImageMime,
  validateInspectedImage,
  validateMediaUploadBuffer,
  validateSelectedMediaFile,
} from "@/features/studio/media-model";
import { processMediaImage } from "@/features/studio/media-process";
import {
  parseMediaArchiveInput,
  parseMediaMetadataInput,
  parseMediaUploadMetadata,
} from "@/features/studio/media-schemas";
import {
  STUDIO_MEDIA_ALT_MAX,
  STUDIO_MEDIA_MAX_BYTES,
  STUDIO_MEDIA_MAX_DIMENSION,
} from "@/features/studio/types";

const MEDIA_ID = "33333333-3333-4333-8333-333333333333";

const encoder = new TextEncoder();

function ascii(text: string): Uint8Array {
  return encoder.encode(text);
}

function pngHeader(extra: number[] = []): Uint8Array {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...extra]);
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

describe("Magic bytes & kiểm tra tệp upload media (P3-05)", () => {
  it("nhận diện PNG, JPEG, GIF, WebP, AVIF theo magic bytes; trả null cho thứ khác", () => {
    expect(sniffRasterImageMime(pngHeader())).toBe("image/png");
    expect(sniffRasterImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffRasterImageMime(ascii("GIF89a...."))).toBe("image/gif");
    expect(sniffRasterImageMime(ascii("GIF87a...."))).toBe("image/gif");
    expect(sniffRasterImageMime(concatBytes(ascii("RIFF"), new Uint8Array(4), ascii("WEBP")))).toBe(
      "image/webp",
    );
    const avif = concatBytes(new Uint8Array([0, 0, 0, 0x1c]), ascii("ftypavif"), new Uint8Array(8));
    expect(sniffRasterImageMime(avif)).toBe("image/avif");
    const avisCompat = concatBytes(
      new Uint8Array([0, 0, 0, 0x1c]),
      ascii("ftypmif1"),
      new Uint8Array(4),
      ascii("avif"),
    );
    expect(sniffRasterImageMime(avisCompat)).toBe("image/avif");

    expect(sniffRasterImageMime(ascii("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).toBeNull();
    expect(sniffRasterImageMime(ascii("plain text"))).toBeNull();
    expect(sniffRasterImageMime(new Uint8Array())).toBeNull();
  });

  it("phát hiện SVG kể cả khi có BOM/khoảng trắng hoặc đổi đuôi thành .png", () => {
    expect(looksLikeSvgBytes(ascii("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBe(true);
    expect(looksLikeSvgBytes(ascii("  \n\t <svg viewBox='0 0 10 10'/>"))).toBe(true);
    expect(looksLikeSvgBytes(ascii('<?xml version="1.0"?><svg/>'))).toBe(true);
    expect(
      looksLikeSvgBytes(
        concatBytes(new Uint8Array([0xef, 0xbb, 0xbf]), ascii("<svg xmlns='x'/>")),
      ),
    ).toBe(true);
    // UTF-16 LE/BE BOM + `<svg` với byte NUL xen giữa vẫn bị nhận diện.
    expect(
      looksLikeSvgBytes(
        concatBytes(new Uint8Array([0xff, 0xfe]), ascii("<\0s\0v\0g\0")),
      ),
    ).toBe(true);
    expect(looksLikeSvgBytes(pngHeader())).toBe(false);
    expect(looksLikeSvgBytes(ascii("not svg"))).toBe(false);
  });

  it("phát hiện tệp thực thi/mã lệnh (MZ, ELF, Mach-O, Java class, shebang)", () => {
    expect(looksLikeExecutableBytes(ascii("MZ\x90\x00"))).toBe(true);
    expect(looksLikeExecutableBytes(new Uint8Array([0x7f, 0x45, 0x4c, 0x46]))).toBe(true);
    expect(looksLikeExecutableBytes(new Uint8Array([0xcf, 0xfa, 0xed, 0xfe]))).toBe(true);
    expect(looksLikeExecutableBytes(new Uint8Array([0xca, 0xfe, 0xba, 0xbe]))).toBe(true);
    expect(looksLikeExecutableBytes(ascii("#!/bin/sh\necho hi"))).toBe(true);
    expect(looksLikeExecutableBytes(pngHeader())).toBe(false);
  });

  it("validateMediaUploadBuffer: nhận ảnh hợp lệ, chặn đúng lý do + thông báo tiếng Việt", () => {
    const ok = validateMediaUploadBuffer({ bytes: pngHeader([1, 2, 3]), fileName: "anh.png" });
    expect(ok).toEqual({ ok: true, mime: "image/png" });

    // 10MB bị từ chối đúng thông báo 8MB.
    const tooLarge = validateMediaUploadBuffer({
      bytes: pngHeader(),
      size: 10 * 1024 * 1024,
      fileName: "anh.png",
    });
    expect(tooLarge.ok).toBe(false);
    if (!tooLarge.ok) {
      expect(tooLarge.reason).toBe("too_large");
      expect(tooLarge.message).toContain("vượt quá giới hạn 8MB");
      expect(tooLarge.message).toContain("10,0 MB");
      expect(tooLarge.message).toBe(mediaTooLargeMessage(10 * 1024 * 1024));
    }

    // SVG đổi đuôi .png vẫn bị chặn theo nội dung.
    const svgDisguised = validateMediaUploadBuffer({
      bytes: ascii("<svg xmlns='http://www.w3.org/2000/svg'></svg>"),
      fileName: "anh.png",
    });
    expect(svgDisguised).toEqual({ ok: false, reason: "svg", message: MEDIA_SVG_MESSAGE });
    expect(MEDIA_SVG_MESSAGE).toContain("SVG");

    // Đuôi .svg bị chặn kể cả khi nội dung là PNG.
    const svgExt = validateMediaUploadBuffer({ bytes: pngHeader(), fileName: "anh.SVG" });
    expect(svgExt).toEqual({ ok: false, reason: "svg", message: MEDIA_SVG_MESSAGE });

    // Tệp thực thi đổi đuôi ảnh.
    const exe = validateMediaUploadBuffer({
      bytes: ascii("MZ\x90\x00"),
      fileName: "anh.png",
    });
    expect(exe).toEqual({ ok: false, reason: "executable", message: MEDIA_EXECUTABLE_MESSAGE });
    const exeExt = validateMediaUploadBuffer({ bytes: pngHeader(), fileName: "chay.exe" });
    expect(exeExt).toEqual({ ok: false, reason: "executable", message: MEDIA_EXECUTABLE_MESSAGE });

    expect(
      validateMediaUploadBuffer({ bytes: new Uint8Array(), fileName: "rong.png" }),
    ).toEqual({ ok: false, reason: "empty", message: MEDIA_EMPTY_MESSAGE });

    const unknown = validateMediaUploadBuffer({
      bytes: ascii("khong phai anh"),
      fileName: "tai-lieu.pdf",
    });
    expect(unknown).toEqual({ ok: false, reason: "unsupported", message: MEDIA_UNSUPPORTED_MESSAGE });
  });

  it("validateSelectedMediaFile (client): 10MB, SVG, exe, rỗng, MIME lạ; hợp lệ trả null", () => {
    expect(
      validateSelectedMediaFile({ name: "to.png", size: 10 * 1024 * 1024, type: "image/png" }),
    ).toBe(mediaTooLargeMessage(10 * 1024 * 1024));
    expect(validateSelectedMediaFile({ name: "a.svg", size: 100, type: "image/svg+xml" })).toBe(
      MEDIA_SVG_MESSAGE,
    );
    // Đổi đuôi nhưng MIME khai SVG vẫn chặn.
    expect(validateSelectedMediaFile({ name: "a.png", size: 100, type: "image/svg+xml" })).toBe(
      MEDIA_SVG_MESSAGE,
    );
    expect(validateSelectedMediaFile({ name: "a.exe", size: 100, type: "" })).toBe(
      MEDIA_EXECUTABLE_MESSAGE,
    );
    expect(validateSelectedMediaFile({ name: "a.html", size: 100, type: "" })).toBe(
      MEDIA_EXECUTABLE_MESSAGE,
    );
    expect(validateSelectedMediaFile({ name: "a.png", size: 0, type: "image/png" })).toBe(
      MEDIA_EMPTY_MESSAGE,
    );
    expect(validateSelectedMediaFile({ name: "a.pdf", size: 100, type: "application/pdf" })).toBe(
      MEDIA_UNSUPPORTED_MESSAGE,
    );
    expect(validateSelectedMediaFile({ name: "a.png", size: 100, type: "image/png" })).toBeNull();
    expect(validateSelectedMediaFile({ name: "a.JPG", size: 100, type: "image/jpg" })).toBeNull();
    expect(validateSelectedMediaFile({ name: "a.webp", size: 100, type: "" })).toBeNull();
    expect(validateSelectedMediaFile({ name: "a.avif", size: 100, type: "image/avif" })).toBeNull();
    expect(validateSelectedMediaFile({ name: "a.gif", size: 100, type: "image/gif" })).toBeNull();
    expect(validateSelectedMediaFile({ name: "a.png", size: STUDIO_MEDIA_MAX_BYTES, type: "image/png" })).toBeNull();
  });

  it("validateInspectedImage: chặn ảnh > 6000px, ảnh động nhiều khung, format lạ", () => {
    expect(validateInspectedImage({ width: 1200, height: 800, pages: 1, format: "jpeg" })).toEqual({
      ok: true,
    });
    expect(validateInspectedImage({ width: 6000, height: 6000, format: "png" })).toEqual({ ok: true });

    const wide = validateInspectedImage({ width: 6001, height: 800, format: "png" });
    expect(wide.ok).toBe(false);
    if (!wide.ok) {
      expect(wide.error).toBe("too_large_dimensions");
      expect(wide.message).toContain("6001×800px");
      expect(wide.message).toContain(String(STUDIO_MEDIA_MAX_DIMENSION));
    }
    const tall = validateInspectedImage({ width: 800, height: 7000, format: "jpeg" });
    expect(tall.ok).toBe(false);
    if (!tall.ok) expect(tall.error).toBe("too_large_dimensions");

    const animated = validateInspectedImage({ width: 400, height: 400, pages: 4, format: "gif" });
    expect(animated).toEqual({
      ok: false,
      error: "animated_unsupported",
      message: MEDIA_ANIMATED_MESSAGE,
    });

    const svg = validateInspectedImage({ width: 100, height: 100, format: "svg" });
    expect(svg).toEqual({ ok: false, error: "invalid_image", message: MEDIA_UNSUPPORTED_MESSAGE });
    expect(validateInspectedImage({ format: "png" })).toEqual({
      ok: false,
      error: "invalid_image",
      message: MEDIA_INVALID_IMAGE_MESSAGE,
    });
    expect(validateInspectedImage({ width: 0, height: 100, format: "png" }).ok).toBe(false);
  });
});

describe("Helper hiển thị, URL & bộ lọc media (P3-05)", () => {
  it("formatMediaBytes / formatMediaMimeLabel / mediaTooLargeMessage", () => {
    expect(formatMediaBytes(0)).toBe("0 B");
    expect(formatMediaBytes(-5)).toBe("0 B");
    expect(formatMediaBytes(Number.NaN)).toBe("0 B");
    expect(formatMediaBytes(512)).toBe("512 B");
    expect(formatMediaBytes(1536)).toBe("1,5 KB");
    expect(formatMediaBytes(10 * 1024 * 1024)).toBe("10,0 MB");
    expect(formatMediaMimeLabel("image/webp")).toBe("WebP");
    expect(formatMediaMimeLabel("image/svg+xml")).toBe("SVG");
    expect(formatMediaMimeLabel("image/jpeg")).toBe("JPEG");
    expect(formatMediaMimeLabel("image/avif")).toBe("AVIF");
    expect(formatMediaMimeLabel("image/gif")).toBe("GIF");
    expect(formatMediaMimeLabel("image/heic")).toBe("HEIC");
    expect(formatMediaMimeLabel("")).toBe("Không rõ");
    expect(mediaTooLargeMessage(10 * 1024 * 1024)).toBe(
      "Ảnh vượt quá giới hạn 8MB (tệp của bạn nặng 10,0 MB). Hãy nén hoặc chọn ảnh nhỏ hơn.",
    );
  });

  it("isStudioMediaId / buildMediaStoragePath / isMediaStoragePath / isSvgMediaUrl", () => {
    expect(isStudioMediaId(MEDIA_ID)).toBe(true);
    expect(isStudioMediaId(MEDIA_ID.toUpperCase())).toBe(true);
    expect(isStudioMediaId("bad")).toBe(false);
    expect(isStudioMediaId(null)).toBe(false);

    expect(buildMediaStoragePath(MEDIA_ID)).toBe(`uploads/${MEDIA_ID}.webp`);
    expect(buildMediaStoragePath(MEDIA_ID.toUpperCase())).toBe(`uploads/${MEDIA_ID}.webp`);
    expect(() => buildMediaStoragePath("../../secret")).toThrow(RangeError);
    expect(isMediaStoragePath(`uploads/${MEDIA_ID}.webp`)).toBe(true);
    expect(isMediaStoragePath(`uploads/${MEDIA_ID}.png`)).toBe(false);
    expect(isMediaStoragePath(`../uploads/${MEDIA_ID}.webp`)).toBe(false);

    expect(isSvgMediaUrl("/illustrations/cover-ai.svg", "image/svg+xml")).toBe(true);
    expect(isSvgMediaUrl("/illustrations/cover-ai.svg?v=2", "image/png")).toBe(true);
    expect(
      isSvgMediaUrl(`https://p.supabase.co/storage/v1/object/public/media/uploads/${MEDIA_ID}.webp`, "image/webp"),
    ).toBe(false);
  });

  it("parseStudioMediaListParams đọc lenient; buildStudioMediaListHref giữ bộ lọc, bỏ page ở trang 1", () => {
    expect(parseStudioMediaListParams(undefined)).toEqual({ status: "active", q: "", page: 1 });
    expect(parseStudioMediaListParams({})).toEqual({ status: "active", q: "", page: 1 });
    expect(
      parseStudioMediaListParams({ status: "archived", q: "  Trà xanh  ", page: "3" }),
    ).toEqual({ status: "archived", q: "Trà xanh", page: 3 });
    expect(parseStudioMediaListParams({ status: "bogus", page: "-2" })).toEqual({
      status: "active",
      q: "",
      page: 1,
    });
    expect(parseStudioMediaListParams({ page: "abc" })).toEqual({ status: "active", q: "", page: 1 });
    expect(parseStudioMediaListParams({ page: "999999" }).page).toBeLessThanOrEqual(9999);
    expect(parseStudioMediaListParams({ status: ["archived", "active"] }).status).toBe("archived");
    expect(parseStudioMediaListParams({ q: "x".repeat(150) }).q).toHaveLength(100);

    expect(buildStudioMediaListHref({ status: "active", q: "" }, 1)).toBe("/studio/media");
    expect(buildStudioMediaListHref({ status: "active", q: "  trà  " }, 2)).toBe(
      "/studio/media?q=tr%C3%A0&page=2",
    );
    expect(buildStudioMediaListHref({ status: "archived", q: "ly trà" }, 3)).toBe(
      "/studio/media?status=archived&q=ly+tr%C3%A0&page=3",
    );
    expect(buildStudioMediaListHref({ status: "archived", q: "" }, 1)).toBe(
      "/studio/media?status=archived",
    );

    expect(hasActiveStudioMediaFilters({ status: "active", q: "" })).toBe(false);
    expect(hasActiveStudioMediaFilters({ status: "archived", q: "" })).toBe(true);
    expect(hasActiveStudioMediaFilters({ status: "active", q: "trà" })).toBe(true);
  });

  it("thông báo sau lưu trữ: đọc ?luu-tru=<uuid> và dựng href về tab Đã lưu trữ", () => {
    expect(parseStudioMediaArchiveNoticeId({ "luu-tru": MEDIA_ID })).toBe(MEDIA_ID);
    expect(parseStudioMediaArchiveNoticeId({ "luu-tru": "bad" })).toBeNull();
    expect(parseStudioMediaArchiveNoticeId(undefined)).toBeNull();
    expect(buildStudioMediaArchivedHref(MEDIA_ID)).toBe(
      `/studio/media?status=archived&luu-tru=${MEDIA_ID}`,
    );
    expect(buildStudioMediaArchivedHref("bad")).toBe("/studio/media?status=archived");
  });

  it("normalizeOptionalAltText cắt khoảng trắng và giới hạn độ dài", () => {
    expect(normalizeOptionalAltText(undefined)).toBe("");
    expect(normalizeOptionalAltText(42)).toBe("");
    expect(normalizeOptionalAltText("  ly trà  ")).toBe("ly trà");
    expect(normalizeOptionalAltText("x".repeat(STUDIO_MEDIA_ALT_MAX + 20))).toHaveLength(
      STUDIO_MEDIA_ALT_MAX,
    );
  });
});

describe("Zod schemas media Studio (P3-05)", () => {
  it("parseMediaMetadataInput: trim, strict bỏ trường lạ, báo lỗi theo ô", () => {
    const ok = parseMediaMetadataInput({
      mediaId: ` ${MEDIA_ID} `,
      altText: "  Ly trà xanh  ",
      caption: "  Chú thích  ",
      credit: " Ảnh: Tác giả ",
    });
    expect(ok).toEqual({
      ok: true,
      value: {
        mediaId: MEDIA_ID,
        altText: "Ly trà xanh",
        caption: "Chú thích",
        credit: "Ảnh: Tác giả",
      },
    });

    const extra = parseMediaMetadataInput({
      mediaId: MEDIA_ID,
      altText: "",
      caption: "",
      credit: "",
      uploaderId: "u-khac",
    });
    expect(extra.ok).toBe(false);
    if (!extra.ok) expect(extra.message).toBe("Dữ liệu ảnh không hợp lệ.");

    const tooLong = parseMediaMetadataInput({
      mediaId: MEDIA_ID,
      altText: "x".repeat(STUDIO_MEDIA_ALT_MAX + 1),
      caption: "",
      credit: "",
    });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) {
      expect(tooLong.message).toContain("chưa hợp lệ");
      expect(tooLong.fieldErrors?.altText).toContain(String(STUDIO_MEDIA_ALT_MAX));
      expect(tooLong.fieldErrors?.caption).toBeUndefined();
    }

    const badId = parseMediaMetadataInput({
      mediaId: "bad",
      altText: "",
      caption: "",
      credit: "",
    });
    expect(badId.ok).toBe(false);
    if (!badId.ok) {
      expect(badId.message).toBe("Dữ liệu ảnh không hợp lệ.");
      expect(badId.fieldErrors).toBeUndefined();
    }
    expect(parseMediaMetadataInput(null).ok).toBe(false);
  });

  it("parseMediaArchiveInput chỉ nhận mediaId UUID", () => {
    expect(parseMediaArchiveInput({ mediaId: ` ${MEDIA_ID} ` })).toEqual({
      ok: true,
      value: { mediaId: MEDIA_ID },
    });
    expect(parseMediaArchiveInput({ mediaId: MEDIA_ID, status: "active" })).toEqual({
      ok: false,
      message: "Mã ảnh không hợp lệ.",
    });
    expect(parseMediaArchiveInput({ mediaId: "xyz" }).ok).toBe(false);
    expect(parseMediaArchiveInput("string").ok).toBe(false);
  });

  it("parseMediaUploadMetadata: tuỳ chọn, trim, vượt độ dài bị từ chối rõ ràng", () => {
    expect(parseMediaUploadMetadata({})).toEqual({
      ok: true,
      value: { altText: "", caption: "", credit: "" },
    });
    expect(parseMediaUploadMetadata({ altText: null, caption: undefined, credit: "  Nguồn  " })).toEqual({
      ok: true,
      value: { altText: "", caption: "", credit: "Nguồn" },
    });
    const tooLong = parseMediaUploadMetadata({ altText: "x".repeat(STUDIO_MEDIA_ALT_MAX + 1) });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.message).toContain(String(STUDIO_MEDIA_ALT_MAX));
    expect(parseMediaUploadMetadata({ caption: 123 }).ok).toBe(false);
  });
});

describe("Adapter Supabase Storage (P3-05)", () => {
  it("parseSupabaseStorageConfig chỉ nhận http(s) đủ cặp, bỏ '/' cuối", () => {
    expect(
      parseSupabaseStorageConfig({
        url: " https://abc.supabase.co/ ",
        serviceRoleKey: "  sb_secret_x  ",
      }),
    ).toEqual({ url: "https://abc.supabase.co", serviceRoleKey: "sb_secret_x" });
    expect(parseSupabaseStorageConfig({ url: "not-a-url", serviceRoleKey: "key" })).toBeNull();
    expect(parseSupabaseStorageConfig({ url: "ftp://abc.supabase.co", serviceRoleKey: "key" })).toBeNull();
    expect(parseSupabaseStorageConfig({ url: "https://abc.supabase.co", serviceRoleKey: "" })).toBeNull();
    expect(parseSupabaseStorageConfig({})).toBeNull();
  });

  it("buildMediaPublicUrl trỏ đúng bucket public media và encode từng đoạn path", () => {
    expect(buildMediaPublicUrl("https://abc.supabase.co/", `uploads/${MEDIA_ID}.webp`)).toBe(
      `https://abc.supabase.co/storage/v1/object/public/media/uploads/${MEDIA_ID}.webp`,
    );
    expect(buildMediaPublicUrl("https://abc.supabase.co", "/uploads/a b.webp")).toBe(
      "https://abc.supabase.co/storage/v1/object/public/media/uploads/a%20b.webp",
    );
  });
});

describe("Tiền xử lý ảnh bằng sharp thật (P3-05)", () => {
  async function solidPng(width: number, height: number): Promise<Buffer> {
    return sharp({
      create: { width, height, channels: 3, background: { r: 48, g: 110, b: 82 } },
    })
      .png()
      .toBuffer();
  }

  it("ảnh 3000×1000 → WebP ≤ 2400px giữ tỉ lệ, có blurDataUrl data:image/webp", async () => {
    const source = await solidPng(3000, 1000);
    const result = await processMediaImage(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.image.mimeType).toBe("image/webp");
    expect(result.image.width).toBe(2400);
    expect(result.image.height).toBe(800);
    expect(result.image.sizeBytes).toBe(result.image.buffer.byteLength);
    expect(result.image.blurDataUrl.startsWith("data:image/webp;base64,")).toBe(true);
    const meta = await sharp(result.image.buffer).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(2400);
  });

  it("ảnh nhỏ 320×200 không bị phóng to; JPEG đầu vào cũng ra WebP", async () => {
    const source = await sharp({
      create: { width: 320, height: 200, channels: 3, background: { r: 200, g: 120, b: 40 } },
    })
      .jpeg()
      .toBuffer();
    const result = await processMediaImage(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.image.width).toBe(320);
    expect(result.image.height).toBe(200);
    const meta = await sharp(result.image.buffer).metadata();
    expect(meta.format).toBe("webp");
  });

  it("ảnh 7000px bị chặn trước khi re-encode (too_large_dimensions)", async () => {
    const source = await solidPng(7000, 100);
    const result = await processMediaImage(source);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("too_large_dimensions");
      expect(result.message).toContain("7000");
      expect(result.message).toContain("6000");
    }
  });

  it("ảnh động nhiều khung (animated WebP) bị chặn (animated_unsupported)", async () => {
    const frame = await sharp({
      create: { width: 40, height: 40, channels: 3, background: { r: 10, g: 80, b: 60 } },
    })
      .png()
      .toBuffer();
    const second = await sharp({
      create: { width: 40, height: 40, channels: 3, background: { r: 200, g: 220, b: 100 } },
    })
      .png()
      .toBuffer();
    const animated = await sharp([frame, second], { join: { animated: true } })
      .webp()
      .toBuffer();
    const meta = await sharp(animated, { animated: true }).metadata();
    expect(meta.pages).toBeGreaterThan(1);

    const result = await processMediaImage(animated);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("animated_unsupported");
  });

  it("bytes rác báo invalid_image với thông báo tiếng Việt an toàn", async () => {
    const result = await processMediaImage(ascii("khong phai anh"));
    expect(result).toEqual({
      ok: false,
      error: "invalid_image",
      message: MEDIA_INVALID_IMAGE_MESSAGE,
    });
  });
});
