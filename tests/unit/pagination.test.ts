import { describe, expect, it } from "vitest";
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  buildPageHref,
  buildPagination,
  normalizePage,
  normalizePageSize,
  paginateItems,
  parsePositiveInt,
} from "@/lib/pagination";

describe("Tiện ích phân trang (P2-06)", () => {
  it("chỉ chấp nhận số nguyên dương cho ?page và pageSize", () => {
    expect(parsePositiveInt("2")).toBe(2);
    expect(parsePositiveInt(3)).toBe(3);
    expect(parsePositiveInt(" 4 ")).toBe(4);
    for (const invalid of ["", "   ", "abc", "2.5", "0", "-1", null, undefined, Number.NaN]) {
      expect(parsePositiveInt(invalid), String(invalid)).toBeNull();
    }
  });

  it("chuẩn hoá trang: mặc định 1, kẹp về trang cuối khi vượt quá", () => {
    expect(normalizePage(undefined, 5)).toBe(1);
    expect(normalizePage("abc", 5)).toBe(1);
    expect(normalizePage("2", 5)).toBe(2);
    expect(normalizePage("999", 5)).toBe(5);
    expect(normalizePage(0, 5)).toBe(1);
    expect(normalizePage("3", 0)).toBe(1);
  });

  it("chuẩn hoá kích thước trang: mặc định 10, tối đa 50", () => {
    expect(normalizePageSize(null)).toBe(DEFAULT_PAGE_SIZE);
    expect(normalizePageSize(undefined)).toBe(DEFAULT_PAGE_SIZE);
    expect(normalizePageSize(0)).toBe(DEFAULT_PAGE_SIZE);
    expect(normalizePageSize(12)).toBe(12);
    expect(normalizePageSize(500)).toBe(MAX_PAGE_SIZE);
  });

  it("tính meta cho danh sách rỗng và danh sách có bài", () => {
    const empty = buildPagination(0, { page: "4", pageSize: 10 });
    expect(empty).toMatchObject({
      page: 1,
      pageSize: 10,
      offset: 0,
      totalItems: 0,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
      firstItem: 0,
      lastItem: 0,
    });

    const second = buildPagination(95, { page: "2", pageSize: 10 });
    expect(second).toMatchObject({
      page: 2,
      offset: 10,
      limit: 10,
      totalItems: 95,
      totalPages: 10,
      hasPrevious: true,
      hasNext: true,
      firstItem: 11,
      lastItem: 20,
    });

    const clamped = buildPagination(95, { page: "99", pageSize: 10 });
    expect(clamped).toMatchObject({
      page: 10,
      offset: 90,
      hasPrevious: true,
      hasNext: false,
      firstItem: 91,
      lastItem: 95,
    });

    expect(buildPagination(-5).totalItems).toBe(0);
    expect(buildPagination(124, { pageSize: 500 }).pageSize).toBe(MAX_PAGE_SIZE);
  });

  it("cắt mảng theo trang mà không mutate mảng gốc", () => {
    const items = Array.from({ length: 23 }, (_, index) => index + 1);
    const result = paginateItems(items, { page: "3", pageSize: 10 });
    expect(result.items).toEqual([21, 22, 23]);
    expect(result.meta.hasNext).toBe(false);
    expect(items).toHaveLength(23);
  });

  it("dựng href sạch cho trang 1, thêm ?page cho trang sau và giữ query/hash khác", () => {
    expect(buildPageHref("/chu-de/cong-nghe", 1)).toBe("/chu-de/cong-nghe");
    expect(buildPageHref("/chu-de/cong-nghe?page=2", 1)).toBe("/chu-de/cong-nghe");
    expect(buildPageHref("/chu-de/cong-nghe", 3)).toBe("/chu-de/cong-nghe?page=3");
    expect(buildPageHref("/chu-de/cong-nghe?sort=new", 2)).toBe(
      "/chu-de/cong-nghe?sort=new&page=2",
    );
    expect(buildPageHref("/chu-de/cong-nghe?page=4&sort=new#danh-sach", 2)).toBe(
      "/chu-de/cong-nghe?page=2&sort=new#danh-sach",
    );
    expect(() => buildPageHref("/chu-de/cong-nghe", 0)).toThrow(RangeError);
    expect(() => buildPageHref("/chu-de/cong-nghe", 1.5)).toThrow(RangeError);
  });
});
