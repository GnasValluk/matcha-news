import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAX_SLUG_ATTEMPTS,
  FALLBACK_SLUG,
  MAX_SLUG_LENGTH,
  ensureUniqueSlug,
  isValidSlug,
  normalizeSlug,
  toSlug,
  truncateSlug,
  withSlugSuffix,
} from "@/lib/slug";

describe("Slug — tạo và chuẩn hoá (SEO §1.2)", () => {
  it("tạo ASCII kebab-case từ tiêu đề tiếng Việt, bỏ dấu và ký tự đặc biệt", () => {
    expect(toSlug("Vì sao Matcha lên ngôi mùa hè 2026?")).toBe(
      "vi-sao-matcha-len-ngoi-mua-he-2026",
    );
    expect(toSlug("Đổi mới — Công nghệ & Đời sống")).toBe("doi-moi-cong-nghe-doi-song");
    expect(toSlug("  ***  ")).toBe("");
    expect(normalizeSlug("/Bai-Viet//Cong Nghe/")).toBe("bai-viet-cong-nghe");
  });

  it("giới hạn 70 ký tự, cắt tại ranh giới từ và không để gạch nối thừa", () => {
    expect(MAX_SLUG_LENGTH).toBe(70);
    const slug = toSlug("một hai ba bốn năm sáu bảy tám chín mười mười một mười hai");
    expect(slug.length).toBeLessThanOrEqual(MAX_SLUG_LENGTH);
    expect(slug.startsWith("mot-hai-ba")).toBe(true);
    expect(slug.endsWith("-")).toBe(false);
    expect(slug).not.toContain("--");

    expect(truncateSlug("mot-hai-ba", 7)).toBe("mot-hai");
    expect(truncateSlug("mot-hai-ba", 3)).toBe("mot");
    expect(truncateSlug("--mot-hai--", 20)).toBe("mot-hai");
    expect(toSlug("Công nghệ", { maxLength: 6 })).toBe("cong");
  });

  it("báo lỗi với độ dài hoặc kiểu đầu vào không hợp lệ", () => {
    for (const maxLength of [0, -1, 1.5, Number.NaN]) {
      expect(() => toSlug("abc", { maxLength }), String(maxLength)).toThrow(RangeError);
    }
    expect(() => normalizeSlug(123 as never)).toThrow(TypeError);
    expect(() => truncateSlug("abc", 0)).toThrow(RangeError);
  });
});

describe("Slug — kiểm tra và xử lý trùng", () => {
  it("chỉ chấp nhận slug ASCII kebab-case đúng chuẩn", () => {
    for (const valid of ["bai-viet", "matcha-2026", "a", "mot-hai-ba"]) {
      expect(isValidSlug(valid), valid).toBe(true);
    }
    for (const invalid of [
      "",
      "Bai-Viet",
      "bai_viet",
      "-bai-viet",
      "bai-viet-",
      "bai--viet",
      "bài-viết",
      "bai viet",
    ]) {
      expect(isValidSlug(invalid), invalid).toBe(false);
    }
    expect(isValidSlug("mot-hai-ba", { maxLength: 5 })).toBe(false);
    expect(isValidSlug("mot-hai", { maxLength: 7 })).toBe(true);
    expect(() => isValidSlug("abc", { maxLength: 0 })).toThrow(RangeError);
  });

  it("thêm hậu tố và cắt gốc để không vượt giới hạn", () => {
    expect(withSlugSuffix("bai-viet", 2)).toBe("bai-viet-2");
    expect(withSlugSuffix("Bai Viet", 3)).toBe("bai-viet-3");
    expect(withSlugSuffix("", 2)).toBe(`${FALLBACK_SLUG}-2`);

    const suffixed = withSlugSuffix("mot-hai-ba-bon-nam", 12, { maxLength: 12 });
    expect(suffixed.length).toBeLessThanOrEqual(12);
    expect(suffixed.endsWith("-12")).toBe(true);
    expect(suffixed).not.toContain("--");

    expect(() => withSlugSuffix("abc", 0)).toThrow(RangeError);
    expect(() => withSlugSuffix("abc", 2, { maxLength: 2 })).toThrow(RangeError);
  });

  it("chọn slug trống tất định: gốc → -2 → -3, có fallback và giới hạn số lần thử", () => {
    const taken = new Set(["bai-viet", "bai-viet-2", "bai-viet-3"]);
    expect(ensureUniqueSlug("Bài viết", (slug) => taken.has(slug))).toBe("bai-viet-4");

    expect(ensureUniqueSlug("!!!", () => false)).toBe(FALLBACK_SLUG);
    expect(ensureUniqueSlug("!!!", (slug) => slug === FALLBACK_SLUG)).toBe(`${FALLBACK_SLUG}-2`);
    expect(ensureUniqueSlug("", () => false, { fallback: "Tác giả" })).toBe("tac-gia");

    expect(DEFAULT_MAX_SLUG_ATTEMPTS).toBe(1_000);
    expect(() => ensureUniqueSlug("bai-viet", () => true, { maxAttempts: 2 })).toThrow(RangeError);
    expect(() => ensureUniqueSlug("bai-viet", () => false, { maxAttempts: 0 })).toThrow(RangeError);
  });
});
