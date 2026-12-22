import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SITE_TIME_ZONE,
  SITE_UTC_OFFSET,
  formatDateLong,
  formatDateShort,
  formatDateTime,
  formatTime,
  getCurrentSiteYear,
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
