# ADR-0001 — Tech stack: Next.js + Supabase + Drizzle + Vercel

- **Trạng thái:** Accepted
- **Ngày:** 21/12/2026
- **Người quyết định:** Chủ dự án (chốt D1 qua phiên làm việc với orchestrator)
- **Liên quan:** D1, `docs/03-ARCHITECTURE.md`

## Bối cảnh

Matcha @ News cần một nền tảng cho blog/tạp chí số có:
- SEO kỹ thuật mạnh (SSG/ISR, metadata, structured data, sitemap, OG động, Core Web Vitals tốt).
- Giao diện thủ công, giàu tính nghệ thuật (paper, cozy, mascot Matchi) — không bị giao diện template.
- Studio viết bài nhiều vai trò (chủ dự án + cộng tác viên ngoài), duyệt bài, lịch xuất bản, media library.
- Hệ thống trending minh bạch và SEO Cockpit (Search Console, Trend Radar).
- Chi phí khởi đầu thấp, một người + đội AI agent có thể vận hành.

## Quyết định

Chọn **Next.js (App Router, bản stable mới nhất khi scaffold) + React + TypeScript strict + Tailwind CSS + Radix Primitives**, triển khai trên **Vercel**; dữ liệu & auth & media dùng **Supabase** (Postgres, Auth, Storage) truy cập qua **Drizzle ORM**; editor dùng **Tiptap**; tìm kiếm dùng **Postgres FTS + pg_trgm**; cache/dedupe dùng **Upstash Redis** (khuyến nghị); email dùng **Resend**; analytics privacy-first (Plausible/Umami) + first-party events + Google Search Console.

Chi tiết: `docs/03-ARCHITECTURE.md`.

## Hệ quả

**Tích cực**
- Hệ sinh thái lớn, tài liệu phong phú, agent làm việc hiệu quả; nhiều pattern chuẩn cho SEO/ISR/auth.
- Supabase giảm công dựng auth/storage/DB; Drizzle giữ truy vấn SQL rõ ràng, dễ test.
- Vercel có preview deployment, image optimization, cron, dễ rollback.

**Đánh đổi / rủi ro cần quản lý**
- Phụ thuộc nhà cung cấp (Vercel/Supabase/Upstash/Resend); cần adapter cho search/email/analytics để dễ chuyển.
- Vercel Cron tần suất 5 phút phụ thuộc gói (Pro); fallback GitHub Actions (ADR-0008).
- Next.js thay đổi API cache theo phiên bản — chốt cách dùng cache tag khi scaffold theo bản stable và ghi lại.
- JS client phải được kiểm soát chặt (Tiptap/SearchDialog lazy-load) để giữ CWV trong ngân sách.

**Việc cần làm**
- [x] Phase 0: scaffold, khoá version, ghi version thực tế vào ADR này (xem mục dưới).
- [x] Tạo `.env.example`, validate env, CI skeleton.
- [ ] Tạo Supabase local + project dev; chạy baseline migration; bật RLS baseline (P2-01).

### Phiên bản đã khoá khi scaffold (21/12/2026)

| Gói / công cụ | Phiên bản | Ghi chú |
|---|---|---|
| Node.js | ≥ 24 (máy dev: 24.15.0) | `engines` trong `package.json` |
| pnpm | 12.30.1 | `packageManager`; cài global hoặc qua corepack |
| Next.js | 16.5.3 | App Router, Turbopack mặc định; CSS qua loader `@tailwindcss/turbopack` (không cần `postcss.config`) |
| React / React DOM | 19.3.1 | — |
| TypeScript | 6.0.3 | Bản 7.1.x mới nhất chưa dùng vì `eslint-config-next` yêu cầu peer `< 6.1.0`; sẽ nâng khi hệ sinh thái hỗ trợ |
| Tailwind CSS | 4.3.5 | `@theme inline` ánh xạ token; dark mode bằng `data-theme="dark"` |
| ESLint | 9.39.5 | ESLint 10 đã có nhưng các plugin mà `eslint-config-next` kéo theo chưa khai báo peer 10 → chọn 9 để `pnpm peers check` sạch |
| Prettier | 3.10.3 | + `prettier-plugin-tailwindcss` 0.8.1 |
| Zod | 4.6.7 | Validate env |
| Drizzle ORM / drizzle-kit | 0.45.4 / 0.31.11 | Driver `postgres` 4.3.0 |
| Vitest | 5.1.2 | Unit test (`tests/unit`) |
| Font | Fraunces, Newsreader, Be Vietnam Pro | `next/font/google`, Vietnamese + Latin subset; Be Vietnam Pro `preload: false` để giữ ngân sách font above-the-fold |

**Ghi chú triển khai:** `cacheComponents`/`partialPrefetching` chưa bật ở Phase 0 để giữ mô hình cache ISR/revalidateTag đơn giản theo `docs/03-ARCHITECTURE.md`; sẽ cân nhắc khi làm public site (Phase 2).

## Phương án đã cân nhắc

- **Astro + Sanity:** rất nhanh cho nội dung tĩnh, CMS mạnh; nhưng studio/auth/trending/SEO Cockpit tự xây phức tạp hơn, hệ sinh thái agent ít thuận lợi hơn.
- **Nuxt + Directus:** tốt nếu đội quen Vue; SEO/OG động và hệ sinh thái React/Next.js kém thuận tiện hơn cho mục tiêu này.
- **Self-host VPS + Docker:** kiểm soát chi phí nhưng tốn công vận hành CI/CD, backup, TLS, image optimization, cron — không phù hợp MVP.
