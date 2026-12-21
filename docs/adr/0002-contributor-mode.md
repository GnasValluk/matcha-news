# ADR-0002 — Cơ chế cộng tác viên: đăng ký + duyệt (`apply`)

- **Trạng thái:** Accepted
- **Ngày:** 21/12/2026
- **Người quyết định:** Chủ dự án (chốt D2)
- **Liên quan:** D2, `docs/00-PROJECT-BRIEF.md`, `docs/03-ARCHITECTURE.md` mục 7, `docs/05-AGENTS.md`

## Bối cảnh

Dự án là blog đăng bài của chủ dự án, "hoặc cũng có thể đối với người ngoài". Cần quyết định mức mở cho người ngoài:
- Có cho đăng ký tài khoản và gửi bài không?
- Ai được tự xuất bản?
- Kiểm soát chất lượng, bản quyền, spam bằng cách nào?

## Quyết định

Bật cơ chế **`contributions.mode = apply`** (có feature flag `off | invite_only | apply`):
1. Người ngoài đăng ký tài khoản (`reader`).
2. Gửi đơn xin cộng tác (giới thiệu + bài mẫu/ý tưởng).
3. Editor/admin duyệt đơn → nâng lên `contributor` (có audit log, rate limit, email thông báo).
4. `contributor` viết bản nháp, gửi duyệt (`in_review`); **không được tự publish**, không sửa bài người khác, không xem số liệu nhạy cảm.
5. Editor duyệt → publish/schedule; hoặc yêu cầu sửa (`changes_requested`) → contributor sửa → gửi lại.
6. Chỉ **admin** có thể nâng một người đáng tin lên `author` (được tự publish/schedule **bài của mình**). `editor`/`admin` publish được mọi bài.

Nội dung của cộng tác viên vẫn đi qua đúng sanitizer, media library, SEO checklist và quy trình biên tập như bài của chủ dự án.

## Hệ quả

**Tích cực**
- Mở đường cho cộng tác viên bên ngoài ngay từ launch mà vẫn giữ chất lượng nhờ duyệt hai lớp (duyệt đơn + duyệt bài).
- Feature flag cho phép chuyển sang `invite_only`/`off` bất cứ lúc nào nếu bị spam hoặc chưa kịp vận hành.
- Có thể launch "soft" chỉ với chủ dự án, bật `apply` sau.

**Đánh đổi / rủi ro**
- Cần thêm thời gian xây đơn cộng tác, hàng chờ duyệt, email, kiểm duyệt và chống spam.
- Rủi ro nội dung kém/vi phạm bản quyền → phải có checklist nguồn, kiểm tra trùng lặp, điều khoản đóng góp bài, quyền gỡ bài.
- Không được để lọt đường vòng quyền (ví dụ contributor gọi thẳng API publish) → test ma trận quyền bắt buộc.

**Việc cần làm**
- [ ] P3-07/P3-08: workflow + đơn cộng tác + feature flag.
- [ ] Trang "Gửi bài cho Matcha @ News" (hướng dẫn, quyền lợi, quy trình duyệt, tiêu chí nội dung).
- [ ] Test bảo mật: contributor không thể publish/sửa bài người khác/xem cockpit.

## Phương án đã cân nhắc

- **`invite_only`:** kiểm soát tốt hơn nhưng bỏ lỡ cơ hội mở rộng cộng đồng; có thể bật bất cứ lúc nào nhờ feature flag.
- **`off`:** đơn giản nhất nhưng không đáp ứng định hướng "cho người ngoài" mà chủ dự án đã nêu.
