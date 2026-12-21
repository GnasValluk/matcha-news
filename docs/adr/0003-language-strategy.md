# ADR-0003 — Ngôn ngữ: tiếng Việt trước, sẵn sàng cho `/en`

- **Trạng thái:** Accepted
- **Ngày:** 21/12/2026
- **Người quyết định:** Chủ dự án (chốt D3)
- **Liên quan:** D3, `docs/03-ARCHITECTURE.md`, `docs/04-SEO-TRENDING.md`

## Bối cảnh

Khán giả chính là người đọc tiếng Việt. Làm song ngữ ngay từ MVP sẽ tăng đáng kể khối lượng nội dung, kiểm duyệt, dịch thuật và cấu hình SEO (`hreflang`, sitemap theo ngôn ngữ) trong khi nguồn lực còn mỏng.

## Quyết định

- **MVP chỉ tiếng Việt:** URL không có prefix ngôn ngữ (`/bai-viet/...`, `/chu-de/...`); `<html lang="vi">`; `og:locale = vi_VN`; nội dung, email, thông báo lỗi, nhãn aria bằng tiếng Việt.
- **Sẵn sàng cho đa ngôn ngữ ở mức kiến trúc, không tự động hoá dịch:**
  - Nội dung bài viết tách khỏi giao diện; khi làm `/en` sẽ thêm bảng `post_translations` (hoặc cột `locale` qua migration mới) và route riêng, không đổi URL tiếng Việt.
  - Không hard-code chuỗi SEO/canonical theo host; `NEXT_PUBLIC_SITE_URL` là nguồn duy nhất.
  - Component không giả định ngôn ngữ trong logic; text UI gom theo module/feature để dễ trích xuất dictionary sau này.
- **Không dùng máy dịch tự động để tạo hàng loạt trang `/en`** khi chưa có biên tập viên tiếng Anh duyệt.
- Khi triển khai `/en`: chỉ dịch chọn lọc bài chất lượng; `hreflang` (`vi-VN`, `en`, `x-default`), sitemap riêng, canonical chéo đúng chuẩn.

## Hệ quả

**Tích cực**
- Tập trung 100% nguồn lực cho chất lượng nội dung tiếng Việt và SEO thị trường Việt Nam trong 3–6 tháng đầu.
- Giảm phức tạp cho schema, sitemap, OG, kiểm thử ở MVP.

**Đánh đổi**
- Chưa tiếp cận khán giả quốc tế ngay; một số cơ hội backlink quốc tế bị lùi lại.
- Cần kỷ luật không hard-code text rải rác để tránh nợ kỹ thuật khi làm i18n.

**Việc cần làm**
- [ ] Ghi rõ "không auto-dịch" trong Nguyên tắc biên tập.
- [ ] Khi làm `/en`: tạo ADR mới + migration + kế hoạch nội dung.

## Phương án đã cân nhắc

- **Song ngữ Việt–Anh ngay từ MVP:** lợi thế tiếp cận sớm nhưng tăng ~40–60% khối lượng nội dung/QA và dễ tạo trang tiếng Anh mỏng, chất lượng thấp — không phù hợp giai đoạn launch.
