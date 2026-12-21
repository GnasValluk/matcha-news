# ADR-0004 — Domain, hosting, môi trường & cron

- **Trạng thái:** Accepted (chi tiết vận hành sẽ chốt ở Phase 0)
- **Ngày:** 21/12/2026
- **Người quyết định:** Chủ dự án (chốt D4)
- **Liên quan:** D4, `docs/03-ARCHITECTURE.md` mục 14–15

## Bối cảnh

Chủ dự án chưa có tên miền và tài khoản dịch vụ tại thời điểm lập kế hoạch. Cần một cấu hình đủ rõ để scaffold và phát triển local mà không bị chặn, đồng thời không đưa dữ liệu/URL giả lên production.

## Quyết định

1. **Domain:** dùng placeholder qua biến `NEXT_PUBLIC_SITE_URL` (ví dụ `http://localhost:3000` khi dev, `https://matchanews.example` trong tài liệu). **Chưa mua tên miền.** Chủ dự án sẽ chốt domain trước khi launch; mọi canonical/sitemap/OG/email dùng biến này, không hard-code.
2. **Hosting:** Vercel cho app (production + preview), Supabase cho Postgres/Auth/Storage (tách project staging và production khi có tài khoản), Cloudflare quản lý DNS khi có domain.
3. **Tài khoản dịch vụ:** tạo ở Phase 0 khi bắt đầu scaffold:
   - Supabase (project dev/staging; production tạo gần launch).
   - Vercel (import repo, cấu hình env theo môi trường).
   - Resend (email giao dịch/newsletter; domain gửi thư xác minh khi có domain thật).
   - Upstash Redis (dedupe/rate limit — bắt buộc cho Phase 4 nếu muốn trending chính xác).
   - Google Search Console + Bing Webmaster Tools (xác minh khi có domain).
4. **Preview/staging:** luôn `noindex, nofollow`; không gửi email thật, không ping IndexNow, không ghi dữ liệu trending production từ preview.
5. **Cron:** dùng Vercel Cron nếu gói cho phép tần suất 5 phút; nếu dùng Hobby, dùng GitHub Actions scheduled workflow gọi endpoint `/api/cron/*` có `CRON_SECRET` (hoặc Supabase `pg_cron` + `pg_net`). Chốt cụ thể khi tạo tài khoản Vercel (ADR-0008).
6. **Email gửi đi:** trước khi có domain, dùng địa chỉ test/`onboarding@resend.dev` cho môi trường dev; production bắt buộc domain đã xác minh SPF/DKIM/DMARC.

## Hệ quả

**Tích cực**
- Không bị chặn khi bắt đầu code; không có URL/domain giả bị index.
- Dễ đổi domain sau này vì chỉ phụ thuộc `NEXT_PUBLIC_SITE_URL` + cấu hình DNS.

**Đánh đổi / việc cần làm**
- Một số thứ chỉ kiểm chứng được khi có domain thật: OG debugger, GSC/Bing verification, email deliverability, IndexNow key host, HSTS.
- **Trước launch (bắt buộc):** mua domain, trỏ DNS Cloudflare, cấu hình HTTPS + redirect `www`/non-`www`, xác minh domain Resend, verify GSC/Bing, cập nhật `NEXT_PUBLIC_SITE_URL`, submit sitemap, kiểm tra lại toàn bộ canonical/OG.
- Không dùng placeholder trong production; kiểm tra env fail-fast.

## Phương án đã cân nhắc

- **Mua domain ngay:** tốt cho OG/email sớm nhưng không cần thiết để bắt đầu Phase 0–2; chủ dự án có thể cung cấp sau bất cứ lúc nào.
- **Dùng domain miễn phí của Vercel:** tránh được chi phí ban đầu nhưng không phù hợp thương hiệu dài hạn; chỉ dùng tạm cho staging.
