import { describe, expect, it } from "vitest";
import {
  absoluteSeoUrl,
  hasTrackingParams,
  isAbsoluteHttpUrl,
  normalizeCanonicalUrl,
  normalizeSiteOrigin,
} from "@/lib/seo/url";

const SITE = "https://matchanews.example";

describe("Chuẩn hoá URL canonical & tracking (P3-06)", () => {
  it("normalizeSiteOrigin trim khoảng trắng và bỏ dấu / cuối", () => {
    expect(normalizeSiteOrigin(" https://matchanews.example/// ")).toBe(SITE);
    expect(normalizeSiteOrigin("http://localhost:3000/")).toBe("http://localhost:3000");
    expect(normalizeSiteOrigin("")).toBe("");
    expect(normalizeSiteOrigin("   ")).toBe("");
  });

  it("hasTrackingParams nhận utm_*, fbclid, gclid… không phân biệt hoa thường", () => {
    for (const search of [
      "?utm_source=facebook",
      "?utm_medium=cpc&utm_campaign=launch",
      "?a=1&fbclid=xyz",
      "?UTM_Content=abc",
      "?gclid=1",
      "?msclkid=2",
      "?mc_cid=3&mc_eid=4",
      "?igshid=5",
      "?page=2&fbclid=abc",
    ]) {
      expect(hasTrackingParams(search), search).toBe(true);
    }
    for (const search of ["", "?", "?page=2", "?q=matcha", "?utm_=x", "?fbclid_extra=1"]) {
      expect(hasTrackingParams(search), search).toBe(false);
    }
  });

  it("normalizeCanonicalUrl làm sạch tracking/hash/dấu / cuối cho URL tuyệt đối", () => {
    expect(
      normalizeCanonicalUrl(
        "https://matchanews.example/bai-viet/tra-sua/?utm_source=x&fbclid=y&page=2#binh-luan",
      ),
    ).toBe(`${SITE}/bai-viet/tra-sua?page=2`);
    expect(normalizeCanonicalUrl("https://matchanews.example/")).toBe(`${SITE}/`);
    expect(normalizeCanonicalUrl("  https://matchanews.example/bai-viet/a/// ")).toBe(
      `${SITE}/bai-viet/a`,
    );
    expect(normalizeCanonicalUrl("http://localhost:3000/bai-viet/a/")).toBe(
      "http://localhost:3000/bai-viet/a",
    );
    expect(normalizeCanonicalUrl("https://matchanews.example:8443/a/")).toBe(
      "https://matchanews.example:8443/a",
    );
    expect(
      normalizeCanonicalUrl("https://matchanews.example/tim-kiem?q=matcha&utm_id=1&page=2"),
    ).toBe(`${SITE}/tim-kiem?q=matcha&page=2`);
    expect(normalizeCanonicalUrl("https://matchanews.example/tim-kiem?q=tr%C3%A0")).toBe(
      `${SITE}/tim-kiem?q=tr%C3%A0`,
    );
  });

  it("normalizeCanonicalUrl làm sạch đường dẫn nội bộ /…", () => {
    expect(normalizeCanonicalUrl("/bai-viet/tra-sua/?utm_source=fb&utm_medium=social")).toBe(
      "/bai-viet/tra-sua",
    );
    expect(normalizeCanonicalUrl(" /bai-viet/a#muc-2 ")).toBe("/bai-viet/a");
    expect(normalizeCanonicalUrl("/")).toBe("/");
    expect(normalizeCanonicalUrl("/chu-de/cong-nghe?page=2&fbclid=z")).toBe(
      "/chu-de/cong-nghe?page=2",
    );
  });

  it("normalizeCanonicalUrl từ chối giá trị rỗng/không hợp lệ thay vì ném lỗi", () => {
    for (const invalid of [
      "",
      "   ",
      "javascript:alert(1)",
      "mailto:toasoan@matchanews.example",
      "data:text/html,<script>",
      "ftp://matchanews.example/a",
      "//evil.example/a",
      "/\\evil.example",
      "/bai-viet/a b",
      "https://matchanews.example/a\nb",
      "https://matchanews.example/a b",
      "bai-viet/khong-co-goc",
      "https://",
      "not a url",
    ]) {
      expect(normalizeCanonicalUrl(invalid), JSON.stringify(invalid)).toBeNull();
    }
    expect(normalizeCanonicalUrl(null as unknown as string)).toBeNull();
    expect(normalizeCanonicalUrl(undefined as unknown as string)).toBeNull();
  });

  it("isAbsoluteHttpUrl chỉ nhận URL http(s) tuyệt đối", () => {
    expect(isAbsoluteHttpUrl(`${SITE}/bai-viet/a`)).toBe(true);
    expect(isAbsoluteHttpUrl("http://localhost:3000/a")).toBe(true);
    expect(isAbsoluteHttpUrl("  https://matchanews.example/a  ")).toBe(true);
    for (const invalid of [
      "",
      "/bai-viet/a",
      "//matchanews.example/a",
      "ftp://matchanews.example/a",
      "javascript:alert(1)",
      "https://",
      "khong-phai-url",
    ]) {
      expect(isAbsoluteHttpUrl(invalid), invalid).toBe(false);
    }
    expect(isAbsoluteHttpUrl(null as unknown as string)).toBe(false);
  });

  it("absoluteSeoUrl ghép origin, giữ URL tuyệt đối và làm sạch tracking", () => {
    expect(absoluteSeoUrl(SITE, "feed.json")).toBe(`${SITE}/feed.json`);
    expect(absoluteSeoUrl(`${SITE}/`, "/rss.xml")).toBe(`${SITE}/rss.xml`);
    expect(absoluteSeoUrl(SITE, "/bai-viet/a/?utm_source=x#top")).toBe(`${SITE}/bai-viet/a`);
    expect(absoluteSeoUrl(SITE, "https://other.example/a/?fbclid=1&keep=1")).toBe(
      "https://other.example/a?keep=1",
    );
    expect(absoluteSeoUrl("https://matchanews.example/", "/chu-de/cong-nghe?page=2")).toBe(
      `${SITE}/chu-de/cong-nghe?page=2`,
    );
  });
});
