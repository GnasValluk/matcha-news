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
- [x] P3-07 (02/01/2027): workflow duyệt `draft → in_review → changes_requested → scheduled → published → archived` + revision + audit (xem `docs/03-ARCHITECTURE.md` §8.5).
- [x] P3-08 (02/01/2027): đơn cộng tác (`contributor_applications`), hàng chờ duyệt `/studio/don-cong-tac`, quản lý thành viên `/studio/thanh-vien`, feature flag `contributions.mode` đọc DB mỗi request, email thông báo Resend + rate limit + audit (xem `docs/03-ARCHITECTURE.md` §8.6).
- [x] Trang "Gửi bài cho Matcha @ News" tại `/cong-tac` (hướng dẫn, quy trình duyệt, checklist nội dung, form đơn cho `reader`, trạng thái đơn + rút đơn; route công khai `force-dynamic`).
- [x] Test bảo mật: contributor không thể publish/sửa bài người khác/xem cockpit (ma trận `can()` + test hồi quy trong `tests/unit/contributors*.test.*`, `auth*.test.*`).

## Ghi chú triển khai (02/01/2027 — P3-07/P3-08)

- **Cách đổi `contributions.mode` không cần deploy:** admin vào `/studio/don-cong-tac` (khối “Chế độ nhận cộng tác”) chọn `off` / `invite_only` / `apply` → Server Action `updateContributionsModeAction` cập nhật `site_settings.contributions_mode` (id=1) + audit `site.contributions_mode` + revalidate. Trang `/cong-tac` là `force-dynamic` và đọc mode từ DB theo từng request nên hiệu lực ngay; lỗi DB → fail-closed `off`.
- **Vai trò:** `reader` gửi đơn (1 đơn `pending` tại một thời điểm, partial unique index) → editor/admin duyệt → nâng `reader → contributor` (audit `application.approve` + `member.role_change`). Chỉ admin nâng lên `author`/`editor` hoặc hạ vai trò; editor chỉ được `reader → contributor`; không ai tự đổi role mình, không hạ được admin cuối cùng.
- **Còn lại trước khi bật thật:** chạy migration `drizzle/0003_absent_calypso.sql` + `0004_contributor_applications_rls.sql` lên Supabase Cloud (cần xác nhận), cấu hình `RESEND_API_KEY` + `NEWSLETTER_FROM_EMAIL` (nếu thiếu, email trả `skipped`), cấu hình Auth redirect/email template/Google và QA trình duyệt/đăng nhập thật.

## Phương án đã cân nhắc

- **`invite_only`:** kiểm soát tốt hơn nhưng bỏ lỡ cơ hội mở rộng cộng đồng; có thể bật bất cứ lúc nào nhờ feature flag.
- **`off`:** đơn giản nhất nhưng không đáp ứng định hướng "cho người ngoài" mà chủ dự án đã nêu.
