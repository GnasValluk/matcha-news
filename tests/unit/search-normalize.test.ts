import { describe, expect, it } from "vitest";
import { normalizeSearchText, slugifyHeading } from "@/lib/search/normalize";

describe("normalizeSearchText", () => {
  it("strips Vietnamese diacritics and lowercases", () => {
    expect(normalizeSearchText("Công nghệ")).toBe("cong nghe");
    expect(normalizeSearchText("Tin tức ủ chậm")).toBe("tin tuc u cham");
    expect(normalizeSearchText("Đổi mới sáng tạo")).toBe("doi moi sang tao");
    expect(normalizeSearchText("Ủ Ư Ỡ Ợ Ắ Ằ Ẳ Ẵ Ặ Ệ Ổ Ự Ỹ")).toBe("u u o o a a a a a e o u y");
  });

  it("collapses punctuation, symbols and repeated whitespace", () => {
    expect(normalizeSearchText("  Matcha @ News — Tin-tức, 24h!  ")).toBe(
      "matcha news tin tuc 24h",
    );
    expect(normalizeSearchText("***")).toBe("");
    expect(normalizeSearchText("")).toBe("");
  });

  it("is idempotent", () => {
    const once = normalizeSearchText("Đọc báo cùng Matchi!");
    expect(normalizeSearchText(once)).toBe(once);
  });
});

describe("slugifyHeading", () => {
  it("creates ASCII kebab-case anchors", () => {
    expect(slugifyHeading("Công nghệ & Đời sống")).toBe("cong-nghe-doi-song");
    expect(slugifyHeading("  Vì sao?  ")).toBe("vi-sao");
  });

  it("returns an empty string when nothing ASCII remains", () => {
    expect(slugifyHeading("😀✨")).toBe("");
    expect(slugifyHeading("!!!")).toBe("");
  });

  it("truncates and trims trailing dashes", () => {
    const slug = slugifyHeading("một hai ba bốn năm sáu bảy tám chín mười", 16);
    expect(slug.length).toBeLessThanOrEqual(16);
    expect(slug.endsWith("-")).toBe(false);
  });
});
