import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SITE_TIME_ZONE,
  SITE_UTC_OFFSET,
  formatDateLong,
  formatDateShort,
  formatDateTime,
  formatSiteDateTimeLocal,
  formatTime,
  getCurrentSiteYear,
  parseDateOrNull,
  parseSiteDateOnly,
  parseSiteDateTimeLocal,
  toSiteIsoString,
  toUtcIsoString,
} from "@/lib/date";

describe("Tiện ích ngày giờ — UTC lưu, Asia/Ho_Chi_Minh hiển thị", () => {
  it("đổi múi giờ sang Asia/Ho_Chi_Minh (+07:00) và định dạng tiếng Việt", () => {
    expect(SITE_TIME_ZONE).toBe("Asia/Ho_Chi_Minh");
    expect(SITE_UTC_OFFSET).toBe("+07:00");
    // 18:30 UTC ngày 21/12 = 01:30 ngày 22/12 giờ Việt Nam
    const instant = "2026-12-21T18:30:00Z";
    expect(formatDateShort(instant)).toBe("22/12/2026");
    expect(formatDateLong(instant)).toBe("Thứ Ba, 22 tháng 12, 2026");
    expect(formatTime(instant)).toBe("01:30");
    expect(formatDateTime(instant)).toBe("22/12/2026 · 01:30");
  });

  it("xử lý mốc nửa đêm và chuyển năm đúng theo giờ Việt Nam", () => {
    // 16:59 UTC = 23:59 cùng ngày; 17:00 UTC = 00:00 ngày hôm sau
    expect(formatDateTime("2026-12-31T16:59:59Z")).toBe("31/12/2026 · 23:59");
    expect(formatDateShort("2026-12-31T17:00:00Z")).toBe("01/01/2027");
    expect(formatDateLong("2027-01-01T00:00:00Z")).toBe("Thứ Sáu, 1 tháng 1, 2027");
  });

  it("xuất ISO 8601 kèm offset +07:00 cho JSON-LD và ISO UTC cho DB", () => {
    const instant = new Date("2026-12-22T03:14:18.000Z");
    expect(toSiteIsoString(instant)).toBe("2026-12-22T10:14:18+07:00");
    expect(toUtcIsoString(instant)).toBe("2026-12-22T03:14:18.000Z");
    // Nhận cả chuỗi không có Z (giờ địa phương) lẫn timestamp số
    expect(toSiteIsoString("2026-12-22T10:14:18+07:00")).toBe("2026-12-22T10:14:18+07:00");
    expect(toSiteIsoString(Date.UTC(2026, 11, 22, 3, 14, 18))).toBe("2026-12-22T10:14:18+07:00");
  });

  it("báo lỗi rõ ràng với đầu vào không phải ngày hợp lệ", () => {
    expect(() => formatDateShort("khong-phai-ngay")).toThrow(RangeError);
    expect(() => toSiteIsoString(new Date("invalid"))).toThrow(RangeError);
  });

  describe("getCurrentSiteYear", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it("lấy năm theo giờ Việt Nam (đổi năm sớm hơn UTC 7 giờ)", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-12-31T16:59:59Z"));
      expect(getCurrentSiteYear()).toBe(2026);
      vi.setSystemTime(new Date("2026-12-31T17:00:00Z"));
      expect(getCurrentSiteYear()).toBe(2027);
      vi.setSystemTime(new Date("2027-01-01T03:00:00Z"));
      expect(getCurrentSiteYear()).toBe(2027);
    });
  });
});

describe("Ngày giờ cho lịch xuất bản & ngày truy cập nguồn (P3-06)", () => {
  it("formatSiteDateTimeLocal xuất YYYY-MM-DDTHH:mm theo giờ Việt Nam", () => {
    expect(formatSiteDateTimeLocal(new Date("2026-12-22T03:14:18.000Z"))).toBe("2026-12-22T10:14");
    expect(formatSiteDateTimeLocal("2026-12-31T17:00:00Z")).toBe("2027-01-01T00:00");
    expect(formatSiteDateTimeLocal("2026-12-21T18:30:00Z")).toBe("2026-12-22T01:30");
    expect(() => formatSiteDateTimeLocal("không-hợp-lệ")).toThrow(RangeError);
  });

  it("parseSiteDateTimeLocal đọc giờ Việt Nam → Date UTC và khứ hồi đúng", () => {
    const parsed = parseSiteDateTimeLocal("2026-12-22T10:14");
    expect(parsed).toBeInstanceOf(Date);
    expect(parsed?.toISOString()).toBe("2026-12-22T03:14:00.000Z");
    expect(formatSiteDateTimeLocal(parsed!)).toBe("2026-12-22T10:14");
    expect(parseSiteDateTimeLocal(" 2026-12-31T17:00 ")?.toISOString()).toBe("2026-12-31T10:00:00.000Z");
    expect(parseSiteDateTimeLocal("2027-01-01T00:00")?.toISOString()).toBe("2026-12-31T17:00:00.000Z");

    for (const invalid of [
      "",
      "   ",
      "2026-12-22",
      "2026-12-22 10:14",
      "2026-12-22T10:14:00",
      "2026-12-22T10:14:00+07:00",
      "22/12/2026 10:14",
      "2026-02-31T10:00",
      "2026-13-01T10:00",
      "2026-12-22T24:00",
      "2026-12-22T10:60",
      "2026-12-22T10:14Z",
      "not-a-date",
    ]) {
      expect(parseSiteDateTimeLocal(invalid), invalid).toBeNull();
    }
    expect(parseSiteDateTimeLocal(null as unknown as string)).toBeNull();
  });

  it("parseSiteDateOnly đọc YYYY-MM-DD là 00:00 giờ Việt Nam và chặn ngày ảo", () => {
    const parsed = parseSiteDateOnly("2026-12-22");
    expect(parsed?.toISOString()).toBe("2026-12-21T17:00:00.000Z");
    expect(toSiteIsoString(parsed!).slice(0, 10)).toBe("2026-12-22");
    expect(parseSiteDateOnly(" 2027-01-01 ")?.toISOString()).toBe("2026-12-31T17:00:00.000Z");
    expect(parseSiteDateOnly("2028-02-29")?.toISOString()).toBe("2028-02-28T17:00:00.000Z");

    for (const invalid of [
      "",
      "2026-12-22T00:00",
      "2026-2-3",
      "22/12/2026",
      "2026-02-29",
      "2026-02-31",
      "2026-04-31",
      "2026-13-01",
      "2026-00-10",
      "khong-phai-ngay",
    ]) {
      expect(parseSiteDateOnly(invalid), invalid).toBeNull();
    }
    expect(parseSiteDateOnly(undefined as unknown as string)).toBeNull();
  });

  it("parseDateOrNull nhận Date/chuỗi/số hợp lệ, trả null thay vì ném lỗi", () => {
    const date = new Date("2026-12-22T03:14:18.000Z");
    expect(parseDateOrNull(date)?.getTime()).toBe(date.getTime());
    expect(parseDateOrNull("2026-12-22T03:14:18.000Z")?.toISOString()).toBe("2026-12-22T03:14:18.000Z");
    expect(parseDateOrNull(date.getTime())?.toISOString()).toBe("2026-12-22T03:14:18.000Z");
    expect(parseDateOrNull("khong-phai-ngay")).toBeNull();
    expect(parseDateOrNull(new Date("invalid"))).toBeNull();
    expect(parseDateOrNull(Number.NaN)).toBeNull();
  });
});
