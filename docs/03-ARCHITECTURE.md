# 03 — Kiến trúc hệ thống

**Dự án:** Matcha @ News
**Phiên bản:** 0.2 — Kiến trúc đã chốt D1–D4 ngày 21/12/2026
**Cập nhật:** 21/12/2026

---

## 1. Nguyên tắc kiến trúc

1. **Content-first, SEO-first, nhưng không over-engineer.** Một ứng dụng Next.js duy nhất (không monorepo) + Postgres/Supabase; chỉ thêm dịch vụ khi có lý do rõ ràng.
2. **Server mặc định.** Server Components, truy vấn DB trực tiếp ở server, ít JavaScript client. Client component chỉ cho nơi cần tương tác.
3. **Nội dung là dữ liệu có cấu trúc, không phải code.** Tiptap JSON + HTML đã sanitize; không render MDX/HTML thô từ người dùng.
4. **Mọi thứ publish được đều có thể được tìm thấy.** Publish/update kích hoạt revalidate, sitemap, RSS, IndexNow, OG image một cách nhất quán.
5. **Đo lường được và giải thích được.** Trending, SEO cockpit, event tracking đều có công thức và test; không "hộp đen".
6. **An toàn theo chiều sâu.** Phân quyền server-side + RLS + validate + rate limit + CSP + audit log.
7. **Thay thế được.** Search, analytics, email, trending buffer đều nằm sau interface/adapter để đổi nhà cung cấp không viết lại toàn bộ.

---

## 2. Tech stack đề xuất

| Lớp | Lựa chọn | Phương án thay thế | Lý do |
|---|---|---|---|
| Ngôn ngữ | **TypeScript strict** | — | An toàn kiểu cho schema, SEO builder, scoring |
| Framework | **Next.js (App Router, bản stable mới nhất khi scaffold) + React** | Astro + islands; Nuxt; SvelteKit | SSG/ISR + Server Actions + Metadata API + OG động + hệ sinh thái lớn |
| Styling | **Tailwind CSS (v4+) + CSS variables + Radix Primitives** | CSS Modules + Radix | Token nhất quán, accessibility chuẩn, không bị giao diện template |
| Database | **Postgres (Supabase)** | Neon; self-host Postgres | FTS tiếng Việt, JSONB, quan hệ, RLS, gói free/khởi đầu tốt |
| ORM / migration | **Drizzle ORM + drizzle-kit** | Prisma; SQL thuần | SQL-like, type-safe, migration rõ ràng, nhẹ |
| Auth | **Supabase Auth** (magic link/OTP + Google OAuth) + `@supabase/ssr` | Auth.js; Better Auth | Có sẵn email/OAuth, cookie SSR, bảo mật nền tảng |
| Lưu trữ ảnh | **Supabase Storage** (bucket public cho media đã tối ưu) | Cloudflare R2; UploadThing | Cùng hệ sinh thái, phân quyền upload qua server |
| Editor | **Tiptap** (bản stable mới nhất) | Lexical; Plate | JSON có cấu trúc, extension phong phú, UX tốt, dễ sanitize khi render |
| Tìm kiếm | **Postgres FTS (`simple` + normalized) + `pg_trgm`** | Meilisearch; Typesense; Algolia | Không thêm dịch vụ ở MVP; đủ tốt cho vài nghìn bài; có adapter nâng cấp |
| Cache / dedupe / rate limit | **Upstash Redis** (khuyến nghị; fallback Postgres cho dedupe) | Postgres-only | Serverless-friendly, TTL, đếm nguyên tử |
| Email | **Resend + React Email** | Postmark; Loops | Template bằng React, double opt-in, log giao dịch |
| Analytics | First-party events + **Plausible hoặc Umami** (privacy-first) + **Google Search Console** + Bing Webmaster | Vercel Analytics; PostHog | Không cookie xâm phạm; GSC là nguồn dữ liệu tìm kiếm chính |
| Deploy | **Vercel** + Supabase + Cloudflare DNS | Cloudflare Workers/Pages; VPS | ISR, image optimization, preview, cron |
| Test / chất lượng | **Vitest + Testing Library + Playwright + axe + Lighthouse CI** | Jest | Nhanh, hợp Next.js, kiểm tra được CWV/a11y |
| Package manager | **pnpm** | npm | Nhanh, tiết kiệm đĩa, workspace-ready |

**Nguyên tắc phiên bản:** khi scaffold, cài bản stable mới nhất của các gói trên và khoá version trong lockfile; không dùng bản canary/beta cho production. Ghi lại version thực tế vào ADR-0001.

### Phương án thay thế nếu chủ dự án muốn

- **Astro + Sanity:** cực nhanh cho nội dung tĩnh, nhưng studio/auth/trending phức tạp hơn khi tự xây; phù hợp nếu muốn dùng CMS ngoài.
- **Nuxt + Directus / Strapi:** tốt nếu đội quen Vue; hệ sinh thái SEO/OG động kém thuận tiện hơn Next.js một chút.
- **Self-host (VPS + Docker):** kiểm soát chi phí, nhưng phải tự lo CI/CD, backup, image optimization, cron, TLS — không khuyến nghị cho MVP.

---

## 3. Sơ đồ hệ thống

```
┌──────────────────────────── Trình duyệt ─────────────────────────────┐
│  Độc giả (public)          Cộng tác viên / Biên tập viên (studio)     │
│  · Trang chủ, bài viết     · Auth (magic link / Google)              │
│  · Tìm kiếm ⌘K             · Tiptap editor, media, SEO panel          │
│  · Trending, lưu bài       · Trend Radar, SEO Cockpit                 │
│  · Event beacon (ẩn danh)                                             │
└───────────────┬───────────────────────────────┬──────────────────────┘
                │ HTTPS (HTML, RSC, API)        │
                ▼                               ▼
┌──────────────────────────── Vercel / Next.js ─────────────────────────┐
│  App Router (RSC)                                                    │
│  ├─ Public pages: SSG/ISR + tag-based revalidation                   │
│  ├─ Studio (/studio): dynamic, auth guard, noindex                   │
│  ├─ Route Handlers: /api/search, /api/events, /api/newsletter,       │
│  │                  /api/revalidate, /api/cron/[job], /api/og       │
│  └─ SEO routes: sitemap index, news sitemap, RSS, JSON Feed, robots, │
│                 llms.txt                                             │
│  Cron (Vercel Cron hoặc GitHub Actions) → /api/cron/* (secret)       │
└───────┬───────────────────────┬───────────────────────┬──────────────┘
        │ Drizzle (pooled)      │ Supabase SDK          │ HTTP
        ▼                       ▼                       ▼
┌──────────────────┐   ┌──────────────────┐   ┌────────────────────────┐
│ Supabase Postgres│   │ Supabase Auth    │   │ Upstash Redis          │
│ · content        │   │ Supabase Storage │   │ · dedupe view          │
│ · revisions      │   └──────────────────┘   │ · rate limit           │
│ · stats/trending │                          │ · đếm event tạm        │
│ · GSC cache      │                          └────────────────────────┘
└────────┬─────────┘
         │
         ▼
┌──────────────────────── Dịch vụ ngoài ────────────────────────────────┐
│ Resend (email) · Google Search Console API · Google Trends RSS (VN)   │
│ IndexNow (Bing/Yandex/Naver/Seznam) · Plausible/Umami · Sentry (tùy chọn) │
└───────────────────────────────────────────────────────────────────────┘
```

---

## 4. Cấu trúc thư mục dự kiến

```
matcha-news/
├─ AGENTS.md
├─ README.md
├─ docs/
│  ├─ 00-PROJECT-BRIEF.md ... 05-AGENTS.md
│  ├─ adr/                       # quyết định kiến trúc (ADR)
│  └─ runbook.md                 # vận hành, sự cố, rollback (Phase 5)
├─ public/
│  ├─ mascot/                    # SVG/PNG linh vật
│  ├─ images/                    # ảnh tĩnh, cover mẫu
│  ├─ fonts/                     # font tĩnh cho OG (nếu cần)
│  └─ <indexnow-key>.txt
├─ src/
│  ├─ app/
│  │  ├─ (public)/               # route group công khai
│  │  │  ├─ page.tsx
│  │  │  ├─ bai-viet/[slug]/page.tsx + opengraph-image.tsx
│  │  │  ├─ chu-de/[slug]/page.tsx
│  │  │  ├─ tag/[slug]/page.tsx
│  │  │  ├─ tac-gia/[slug]/page.tsx
│  │  │  ├─ xu-huong/page.tsx
│  │  │  ├─ tim-kiem/page.tsx
│  │  │  ├─ gioi-thieu/page.tsx
│  │  │  ├─ nguyen-tac-bien-tap/page.tsx
│  │  │  ├─ lien-he/page.tsx
│  │  │  └─ ban-tin/page.tsx
│  │  ├─ (auth)/dang-nhap, dang-ky
│  │  ├─ studio/                 # CMS (noindex, dynamic)
│  │  │  ├─ layout.tsx, page.tsx
│  │  │  ├─ posts/, posts/new, posts/[id]
│  │  │  ├─ media/, contributions/, trends/, seo/, newsletter/, settings/
│  │  ├─ api/
│  │  │  ├─ search/route.ts
│  │  │  ├─ events/route.ts
│  │  │  ├─ newsletter/route.ts (+ confirm, unsubscribe)
│  │  │  ├─ revalidate/route.ts
│  │  │  └─ cron/[job]/route.ts
│  │  ├─ rss.xml/route.ts
│  │  ├─ feed.json/route.ts
│  │  ├─ sitemap.xml/route.ts
│  │  ├─ sitemaps/[name]/route.ts
│  │  ├─ news-sitemap.xml/route.ts
│  │  ├─ robots.ts
│  │  ├─ llms.txt/route.ts
│  │  ├─ lab/page.tsx            # styleguide (noindex)
│  │  ├─ not-found.tsx, error.tsx, global-error.tsx
│  │  ├─ layout.tsx, globals.css
│  │  └─ [...slug]/page.tsx      # fallback tra redirect 301 rồi notFound
│  ├─ components/{ui,editorial,article,mascot,seo,studio}/
│  ├─ features/
│  │  ├─ posts/ taxonomy/ search/ trending/ newsletter/
│  │  ├─ contributions/ seo/ analytics/ auth/ media/
│  ├─ db/
│  │  ├─ schema.ts, index.ts
│  │  ├─ queries/ (posts, taxonomy, stats, gsc, settings)
│  │  └─ seed.ts
│  ├─ lib/
│  │  ├─ auth/ (server client, guards, permissions)
│  │  ├─ seo/ (metadata, jsonld, sitemap, feeds, indexnow, gsc)
│  │  ├─ trending/ (score.ts — seo sở hữu; aggregate/snapshots — backend)
│  │  ├─ editor/ (tiptap config, render, sanitize, extract)
│  │  ├─ search/ (normalize, provider)
│  │  ├─ analytics/ (events, providers)
│  │  ├─ email/ (resend, templates)
│  │  ├─ date.ts, slug.ts, reading-time.ts, rate-limit.ts, env.ts, utils.ts
│  ├─ styles/{tokens.css, base.css, prose.css, paper.css}
│  └─ content/seed/               # markdown/JSON mẫu chuyển thành bài seed
├─ drizzle/                       # migrations + meta
├─ tests/{unit,integration,e2e}/
├─ .env.example
├─ next.config.ts, tailwind config, eslint, prettier, vitest, playwright
└─ package.json
```

> Đây là cấu trúc đích; agent nào tạo thư mục mới ngoài danh sách này phải ghi rõ trong handoff.

---

## 5. Routes, rendering & caching

### 5.1. Public routes

| Route | Nội dung | Rendering / cache | Index |
|---|---|---|---|
| `/` | Trang chủ: feature, trending top 5, bài mới, chủ đề, Matcha chọn, newsletter | ISR + tag `home`, `posts`, `trending`; fallback revalidate 300s | Index |
| `/bai-viet/[slug]` | Bài viết | SSG cho bài published + ISR; tag `post:{id}`, `posts`, `sitemap`; on-demand revalidate khi publish/update | Index |
| `/chu-de/[slug]` | Trang chủ đề + danh sách bài, phân trang `?page=` | ISR 300s; tag `category:{slug}` | Index khi có mô tả riêng và ≥ 2 bài published; chưa đủ → `noindex, follow` |
| `/tag/[slug]` | Danh sách theo tag | ISR 300s | Chỉ index khi ≥ 3 bài published **và** có mô tả riêng; ngược lại `noindex, follow` |
| `/tac-gia/[slug]` | Hồ sơ tác giả + bài viết | ISR 300s; tag `author:{slug}` | Index (ProfilePage) |
| `/xu-huong` | Trending 24h/7d/30d + giải thích + biên tập chọn | ISR 600s; tag `trending` | Index (CollectionPage/ItemList) |
| `/tim-kiem` | Tìm kiếm đầy đủ (`?q=&category=`) | Dynamic, cache kết quả 60s phía API | **`noindex, follow`** |
| `/gioi-thieu`, `/nguyen-tac-bien-tap`, `/lien-he`, `/ban-tin` | Trang tĩnh/nội dung biên tập | ISR 3600s hoặc static | Index |
| `/cong-tac` | Cổng cộng tác viên: quy trình, gửi đơn, trạng thái đơn, rút đơn | Dynamic (`force-dynamic`; đọc phiên + `contributions.mode` từ DB mỗi request, bật/tắt không cần deploy) | Index ở production thật (`siteIsIndexable`); non-production **`noindex, nofollow`** |
| `/lab` | Styleguide nội bộ | Chỉ bật ngoài production hoặc yêu cầu đăng nhập | **`noindex, nofollow`** |
| `/dang-nhap`, `/dang-ky` | Auth | Dynamic | **`noindex, nofollow`** |
| `/studio/*` | CMS | Dynamic, `no-store`, auth guard | **`noindex, nofollow`** |

- **Chi tiết bài viết:** dùng `generateStaticParams` cho các bài published phổ biến (hoặc toàn bộ nếu < 1000 bài) + `dynamicParams = true` để bài mới vẫn SSR/ISR được; `notFound()` nếu không tồn tại/không public.
- **Revalidate:** sau khi publish/update/delete, gọi nội bộ `revalidateTag('posts')`, `revalidateTag('post:{id}')`, `revalidatePath('/bai-viet/{slug}')`, `revalidateTag('sitemap')`, `revalidateTag('feed')`; với trang chủ thêm `revalidateTag('home')`.
- **Chống cache dữ liệu nháp:** mọi truy vấn public lọc `status = 'published' AND visibility = 'public' AND published_at <= now()`; preview dùng route riêng có token, `noindex`, không cache.
- **Giờ đăng bài:** lưu UTC; hiển thị `Asia/Ho_Chi_Minh`; `published_at` là thời điểm publish thực tế (với bài scheduled = `scheduled_for`).

### 5.2. SEO routes

| Route | Nội dung | Cache |
|---|---|---|
| `/sitemap.xml` | Sitemap index trỏ tới các sitemap con | 300s, revalidate tag `sitemap` |
| `/sitemaps/pages.xml` | Trang tĩnh quan trọng | 300s |
| `/sitemaps/posts.xml` | Tất cả bài published public (kèm `lastmod` = `content_updated_at`) | 300s |
| `/sitemaps/categories.xml`, `/sitemaps/authors.xml` | Chủ đề, tác giả có bài | 300s |
| `/sitemaps/news.xml` | **News sitemap**: bài publish trong 48 giờ qua, tối đa 1.000 URL | 300s |
| `/news-sitemap.xml` | Alias công khai trỏ cùng nội dung news (nếu cần cho công cụ) | 300s |
| `/rss.xml` | RSS 2.0, 50 bài mới nhất (full content hoặc excerpt — chốt ở Phase 2, mặc định full content + link canonical) | 300s |
| `/feed.json` | JSON Feed 1.1 | 300s |
| `/robots.txt` | Allow public; disallow `/studio`, `/api`, `/tim-kiem`, `/dang-nhap`, `/dang-ky`; trỏ sitemap index; khai báo AI crawler rõ ràng | static |
| `/llms.txt` | Tóm tắt site + link trụ cột/bài tiêu biểu (không phải yếu tố xếp hạng, chỉ hỗ trợ AI đọc đúng) | 3600s |

### 5.3. API routes

| Route | Method | Mục đích | Bảo vệ |
|---|---|---|---|
| `/api/search` | GET | Tìm kiếm (q, category, limit, cursor) | Rate limit theo IP hash; validate Zod |
| `/api/events` | POST | Ghi nhận event ẩn danh cho trending | Rate limit; validate; chỉ bài published; dedupe |
| `/api/newsletter` | POST | Đăng ký nhận bản tin (gửi email xác nhận) | Honeypot + rate limit + double opt-in |
| `/api/newsletter/confirm` | GET | Xác nhận email | Token một lần, hết hạn |
| `/api/newsletter/unsubscribe` | GET/POST | Huỷ nhận | Token ký, không cần đăng nhập |
| `/api/revalidate` | POST | Revalidate tag/path nội bộ (gọi từ publish hooks) | `REVALIDATE_SECRET` + origin check |
| `/api/cron/[job]` | GET/POST | `publish-scheduled`, `trending-hourly`, `rollup-daily`, `gsc-sync`, `trend-radar`, `cleanup` | `CRON_SECRET` (header `Authorization: Bearer ...`) |
| `/api/og/...` (hoặc `opengraph-image.tsx`) | GET | Render OG image động | Public, cache immutable |

> Mọi response lỗi dùng cấu trúc `{ error: { code, message } }`; không lộ stack trace/chi tiết DB ra client.

---

## 6. Data model

### 6.1. Enum

```
user_role:              reader | contributor | author | editor | admin
post_status:            draft | in_review | changes_requested | scheduled | published | archived
post_visibility:        public | unlisted | private
article_type:           news | explainer | feature | opinion | radar | evergreen
trending_window:        24h | 7d | 30d
contributions_mode:     off | invite_only | apply
application_status:     pending | approved | rejected | withdrawn
subscriber_status:      pending | confirmed | unsubscribed | bounced
media_status:           active | archived
redirect_status:        301 | 308
```

### 6.2. Bảng Phase 2 (core content)

**`profiles`** — hồ sơ người dùng, 1-1 với `auth.users`

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id` | uuid PK | FK → `auth.users(id)` on delete cascade |
| `username` | text unique | handle nội bộ |
| `display_name` | text | Tên hiển thị |
| `slug` | text unique | ASCII kebab-case cho `/tac-gia/[slug]` |
| `avatar_media_id` | uuid null | FK `media.id` |
| `bio` | text null | Bio ngắn |
| `role` | `user_role` default `reader` | Chỉ admin/server được đổi |
| `social_links` | jsonb default `{}` | `{ facebook, x, linkedin, website, threads, ... }` |
| `expertise` | text[] default `{}` | Lĩnh vực phụ trách |
| `created_at`, `updated_at` | timestamptz | UTC |

**`posts`**

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id` | uuid PK | `gen_random_uuid()` |
| `slug` | text unique | ASCII kebab-case; đổi sau publish phải tạo redirect |
| `title`, `dek`, `excerpt` | text | `dek` = đoạn dưới H1; `excerpt` = meta/summary |
| `content_json` | jsonb | Tiptap JSON (nguồn chính) |
| `content_html` | text | HTML đã render + sanitize (nguồn đọc/feed) |
| `content_text` | text | Plain text cho search/reading time |
| `toc` | jsonb default `[]` | `[{ id, text, level }]` trích từ heading |
| `reading_minutes` | smallint | Tính từ `content_text` |
| `article_type` | `article_type` default `explainer` | Chọn JSON-LD, template hiển thị |
| `status` | `post_status` default `draft` | State machine ở mục 8 |
| `visibility` | `post_visibility` default `public` | `private` không bao giờ public |
| `author_id` | uuid | FK `profiles.id` |
| `editor_id` | uuid null | Người duyệt/publish gần nhất |
| `primary_category_id` | uuid | FK `categories.id` |
| `cover_media_id`, `og_media_id` | uuid null | Ảnh bìa / ảnh OG tùy chỉnh |
| `published_at` | timestamptz null | Lần publish đầu tiên |
| `scheduled_for` | timestamptz null | Lịch đăng |
| `content_updated_at` | timestamptz null | Chỉ cập nhật khi nội dung thay đổi thực chất; dùng cho "Cập nhật" + `dateModified` |
| `is_featured`, `featured_rank` | boolean, int null | Feature trang chủ |
| `editorial_rank` | int null | "Matcha chọn" / biên tập ghim (tách khỏi trending) |
| `is_evergreen` | boolean default false | Bài pillar/cần làm mới định kỳ |
| `is_trend_eligible` | boolean default true | Cho phép vào trending |
| `quality_multiplier` | numeric(4,2) default 1.00 | 0.80–1.20, editorial |
| `seo_title`, `seo_description` | text null | Nếu trống fallback title/excerpt |
| `focus_keyword` | text null | Từ khóa chính |
| `secondary_keywords` | text[] default `{}` | Từ khóa phụ |
| `canonical_url` | text null | Chỉ đặt khi cần (syndication) |
| `noindex` | boolean default false | Chặn index thủ công |
| `key_takeaways` | jsonb default `[]` | `[{ text }]` |
| `faq` | jsonb default `[]` | `[{ question, answer }]` — chỉ khi có thật |
| `sources` | jsonb default `[]` | `[{ title, url, publisher, accessed_at }]` |
| `search_document` | tsvector | Generated/maintained on save |
| `search_text` | text | Bản chuẩn hoá không dấu |
| `content_version` | int default 1 | Tăng mỗi lần publish/update nội dung; dùng cho cache OG |
| `created_at`, `updated_at` | timestamptz | `updated_at` cho mọi thay đổi metadata |

Index: `(status, published_at desc)`, `(primary_category_id)`, `(author_id)`, GIN `search_document`, GIN `search_text gin_trgm_ops`, unique `slug`, partial index cho trending-eligible.

**`categories`**: `id`, `slug` unique, `name`, `description`, `seo_title`, `seo_description`, `cover_media_id`, `accent_token` (giới hạn trong `matcha-700`, `matcha-600`, `persimmon-600`, `hojicha-600`, `kinako`), `sort_order`, `created_at`, `updated_at`.

**`tags`**: `id`, `slug` unique, `name`, `description`, `created_at`. (Indexability tính động: `publishedCount >= 3 && description`.)

**`post_tags`**: `post_id`, `tag_id`, PK `(post_id, tag_id)`.

**`media`**: `id`, `uploader_id`, `storage_path` unique, `url`, `width`, `height`, `mime_type`, `size_bytes`, `alt_text`, `caption`, `credit`, `blur_data_url`, `status` (`active/archived`), `created_at`. Ràng buộc: `alt_text` bắt buộc khi gắn vào bài (có thể rỗng nếu ảnh trang trí thuần, nhưng phải xác nhận trong UI).

**`post_revisions`**: `id`, `post_id`, `editor_id`, `snapshot_json` (title, dek, content_json, seo fields, ...), `change_note`, `created_at`. Giữ tối thiểu 30 bản gần nhất hoặc 90 ngày; dọn bằng cron.

**`seo_redirects`**: `id`, `from_path` unique, `to_path`, `status_code` default 301, `created_by`, `created_at`, `note`.

**`site_settings`** (singleton, `id = 1`): `site_title`, `default_seo_description`, `social_links` jsonb, `organization_logo_url`, `trending_weights` jsonb, `contributions_mode` (`off|invite_only|apply`), `announcement` jsonb null, `contact_email`, `updated_at`.

**`audit_logs`**: `id`, `actor_id` null, `action`, `entity_type`, `entity_id`, `meta` jsonb, `ip_hash` text null, `created_at`.

### 6.3. Bảng Phase 3 (auth, cộng tác, newsletter)

**`contributor_applications`**: `id`, `user_id`, `message` (CHECK không rỗng), `sample_urls` text[] (tối đa 5 URL http/https do tầng ứng dụng kiểm), `status` (`pending/approved/rejected/withdrawn`, enum `application_status`, mặc định `pending`), `reviewed_by`, `review_note`, `created_at`, `reviewed_at`. FK `user_id → profiles.id` ON DELETE cascade, `reviewed_by → profiles.id` ON DELETE set null; CHECK trạng thái review khớp `reviewed_at` (`pending` ⇔ `reviewed_at IS NULL`); partial unique index `contributor_applications_one_pending_per_user_idx` trên `user_id WHERE status = 'pending'`; index `(status, created_at desc)` + `(user_id, created_at desc)`. Bật RLS, thu hồi quyền `anon`/`authenticated`, chỉ `service_role` ghi/đọc qua server (migration `0003_absent_calypso.sql` + `0004_contributor_applications_rls.sql`, **chưa chạy lên Supabase Cloud**).

**`newsletter_subscribers`**: `id`, `email` (citext unique), `status`, `source`, `confirm_token_hash`, `unsubscribe_token` (random, lưu hash hoặc mã hoá; dùng để tạo link huỷ), `confirm_expires_at`, `confirmed_at`, `unsubscribed_at`, `created_at`. Không lưu IP thô.

### 6.4. Bảng Phase 4 (discovery, trending, SEO)

**`post_stats_hourly`**: `post_id`, `bucket_start` timestamptz (tròn giờ UTC), `unique_views` int, `engaged_reads` int, `shares` int, `newsletter_clicks` int, `updated_at`; PK `(post_id, bucket_start)`.

**`post_stats_daily`**: `post_id`, `day` date (theo `Asia/Ho_Chi_Minh`), các cột tổng hợp như trên; PK `(post_id, day)`.

**`trending_snapshots`**: `id`, `window` (`trending_window`), `computed_at` timestamptz, `post_id`, `rank` int, `score` numeric(6,2), `views` int, `completion_rate` numeric(5,4), `shares` int, `breakdown` jsonb (các thành phần chuẩn hoá để giải thích), unique `(window, computed_at, post_id)`. Truy vấn bảng xếp hạng = batch `computed_at` mới nhất của mỗi `window`; cron dọn snapshot cũ > 90 ngày.

**`search_query_stats`**: `day` date, `query_norm` text, `results_count` int, `zero_result` boolean, `count` int; PK `(day, query_norm, zero_result)`.

**`gsc_query_stats`**: `date` date, `query` text, `page` text, `country` text, `device` text, `clicks` int, `impressions` int, `ctr` numeric, `position` numeric; unique `(date, query, page, country, device)`.

**`gsc_page_stats`**: `date`, `page`, `country`, `device`, `clicks`, `impressions`, `ctr`, `position`; unique tương tự.

**`trend_signals`**: `id`, `source` (`google_trends_rss | gsc_rising | internal_search | editorial`), `title`, `url`, `geo` default `VN`, `score` numeric, `payload` jsonb, `captured_at`, `expires_at`.

**`trend_opportunities`**: `id`, `title`, `angle`, `query_cluster` text[], `score` numeric, `rationale`, `status` (`new | shortlisted | brief_created | dismissed | published`), `brief_post_id` uuid null, `created_at`, `updated_at`.

**`indexnow_submissions`**: `id`, `url`, `status` (`pending | success | failed`), `response_code` int null, `submitted_at`, `error` text null.

### 6.5. Quan hệ chính

```
auth.users 1──1 profiles
profiles 1──N posts (author_id)        profiles 1──N posts (editor_id)
categories 1──N posts                  posts N──N tags (post_tags)
media 1──N posts (cover/og)            posts 1──N post_revisions
posts 1──N post_stats_hourly/daily     posts 1──N trending_snapshots
profiles 1──N contributor_applications profiles 1──N audit_logs
```

- **Xoá mềm:** bài viết dùng `archived`; media dùng `archived`; không xoá cứng nếu còn tham chiếu trong revision/stats. Xoá cứng chỉ qua script admin có audit log.
- **RLS baseline:** bật RLS trên toàn bộ bảng; policy `select` công khai chỉ cho bài `published + public + published_at <= now()`, category/tag/author công khai; mọi ghi dữ liệu đi qua server bằng role phù hợp; Storage bucket media cho phép đọc công khai, ghi qua server. Server-side authorization vẫn là lớp chính.

> **Đã hiện thực ở P2-01 (21/12/2026):** `src/db/schema.ts` (10 bảng + 7 enum + kiểu JSON), `drizzle/0001_fantastic_blob.sql` (bảng, FK, CHECK slug kebab-case, `quality_multiplier` 0.80–1.20, `published` phải có `published_at`, singleton `site_settings.id = 1`, `search_document` là cột generated STORED dùng `to_tsvector('simple', …)` + GIN, `search_text` GIN `extensions.gin_trgm_ops`, index trending/scheduled) và `drizzle/0002_rls_and_triggers.sql` (RLS trên 10 bảng; policy SELECT cho `posts` published + public + đến giờ, `categories`, `tags`, `post_tags`, `media` only active + được tham chiếu, `profiles` tác giả/biên tập/admin + chính chủ; thu hồi quyền ghi của `anon`/`authenticated`; trigger `handle_new_user` tạo `profiles` role `reader`, trigger `set_updated_at`, FK vòng `profiles.avatar_media_id → media.id` và `profiles.id → auth.users.id`). `post_revisions`, `seo_redirects`, `site_settings`, `audit_logs` chỉ server đọc/ghi. Storage bucket `media` (public, ghi qua service-role ở server) hiện thực ở P3-05 — xem §8.3.

---

## 7. Auth, vai trò & phân quyền

### 7.1. Cơ chế

- **Supabase Auth** với email magic link/OTP và Google OAuth; session cookie HTTP-only qua `@supabase/ssr`.
- Trigger `handle_new_user` tạo `profiles` với `role = 'reader'` khi user đăng ký. **Không bao giờ tin `role` từ client.**
- Bootstrap admin đầu tiên bằng script seed chạy local/production có kiểm soát (dùng email chủ dự án), không qua UI công khai.
- Route `/studio/*`: layout server check session + role; API/Server Action tự kiểm tra lại quyền (không chỉ dựa middleware).
- Helper trung tâm: `can(user, action, resource)` thuần TypeScript, có test ma trận quyền; dùng chung cho UI ẩn/hiện và server check.

### 7.2. Ma trận quyền (tóm tắt)

| Hành động | reader | contributor | author | editor | admin |
|---|---|---|---|---|---|
| Đọc bài public, tìm kiếm, lưu local | ✅ | ✅ | ✅ | ✅ | ✅ |
| Gửi đơn cộng tác | ✅ | — | — | — | — |
| Tạo bản nháp của mình | ❌ | ✅ | ✅ | ✅ | ✅ |
| Sửa bản nháp / `changes_requested` của mình | ❌ | ✅ | ✅ | ✅ | ✅ |
| Gửi duyệt (`in_review`) | ❌ | ✅ | ✅ | ✅ | ✅ |
| Sửa bài của người khác | ❌ | ❌ | ❌ | ✅ | ✅ |
| Publish / schedule bài của mình | ❌ | ❌ | ✅ | ✅ | ✅ |
| Publish / schedule bài bất kỳ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Xem/tải media library | ❌ | ✅ (upload của mình) | ✅ | ✅ | ✅ |
| Quản lý category/tag | ❌ | ❌ | ❌ | ✅ | ✅ |
| Duyệt đơn cộng tác, đổi role contributor | ❌ | ❌ | ❌ | ✅ (chỉ contributor) | ✅ |
| Đổi role author/editor/admin | ❌ | ❌ | ❌ | ❌ | ✅ |
| Xem SEO Cockpit, GSC, analytics tổng | ❌ | ❌ | Chỉ số liệu bài của mình | ✅ | ✅ |
| Quản lý newsletter | ❌ | ❌ | ❌ | ✅ (gửi campaign) | ✅ |
| Cấu hình site, tích hợp, xoá dữ liệu | ❌ | ❌ | ❌ | ❌ | ✅ |

> **Luồng người ngoài mặc định (`contributions.mode = apply`):** đăng ký (`reader`) → gửi đơn → editor duyệt → `contributor` → viết nháp → gửi duyệt → editor duyệt/publish (hoặc yêu cầu sửa). Chỉ admin mới có thể nâng một người đáng tin lên `author`; khi đó họ được tự publish bài của mình và được ghi rõ trong audit log.

> **Đã hiện thực ở P3-01 (27/12/2026):** thêm dependency `@supabase/ssr` 0.12.7 + `@supabase/supabase-js` 2.121.0 (chỉ import trong server/proxy; lý do: cookie session HTTP-only chuẩn Supabase Auth; phương án thay thế là tự ký/đọc JWT — không đáng và dễ sai; client bundle công khai không tăng vì `auth-form.tsx` là client lá chỉ gọi Server Actions). `src/lib/supabase/config.ts` (parse env public, cookie `httpOnly: true, sameSite: "lax", secure` khi production, `path: "/"`, `AUTH_NO_STORE_HEADERS`), `src/lib/supabase/server.ts` (`createSupabaseServerClient()` đọc/ghi cookie qua `cookies()` Next 16, thiếu/sai env trả `null`). `src/features/auth/`: `roles.ts` (5 role + rank/nhãn), `permissions.ts` (`can(user, action, resource)` + `canAccessStudio` theo bảng §7.2 — action `role:change` chặn tự đổi role, editor chỉ `reader → contributor`; `post:edit`/`post:submit_review`/`post:publish` kiểm owner/status; `data:delete` admin-only), `paths.ts` (`safeNextPath` chống open redirect/vòng lặp auth, `buildLoginHref`/`buildAuthPageHref`/`buildAuthCallbackUrl`), `schemas.ts` (`parseAuthEmail`/`parseAuthOtp` 6 số), `errors.ts` (`mapAuthError` không lộ message thô), `rate-limit.ts` (10 lượt/phút/IP hash qua `SlidingWindowRateLimiter` trong bộ nhớ — thay bằng Upstash ở Phase 4), `guard.ts` (`decideStudioGuard`, allowlist `type` callback `magiclink|signup|email`), `session.ts` (`getAuthenticatedUser` dùng `auth.getUser()` + Drizzle `profiles`, fail closed `null`; `requireUser`/`requireStudioUser`), `callback.ts` + route `src/app/auth/callback/route.ts` (`?code=` → `exchangeCodeForSession`, `?token_hash=&type=` → `verifyOtp`, lỗi → `/dang-nhap?loi=callback&next=…`, no-store), `actions.ts` (`submitEmailAuth` gửi OTP/magic link `signInWithOtp` `shouldCreateUser: mode === "signup"` + xác thực `verifyOtp({ type: "email" })`, `startGoogleOAuth` kiểm same-origin, `signOutAction` — role không lấy từ form, trigger `handle_new_user` vẫn là nguồn duy nhất gán `reader`), `metadata.ts` (trang auth luôn `noindex, nofollow` mọi môi trường), `auth-page-view.tsx` + `auth-form.tsx` (client lá). Route `/dang-nhap`, `/dang-ky` ISR 3600s, `next`/`loi` đọc ở client và server kiểm lại bằng `safeNextPath`. `src/proxy.ts` thêm guard `/studio/:path*`: refresh cookie Supabase, `auth.getUser()`, đọc `profiles.role` qua REST (RLS self-read), `decideStudioGuard`, no-store, fail closed khi thiếu env/cấu hình/lỗi; giữ nguyên rewrite taxonomy. Lớp 2: `src/app/studio/layout.tsx` + `page.tsx` (`force-dynamic`, metadata `noindex`, `requireStudioUser()`, nút đăng xuất — shell đầy đủ ở P3-02). Bootstrap admin: `scripts/bootstrap-admin.mjs` + `pnpm auth:bootstrap -- --email <email> [--name <tên>] --yes` (tạo user qua Admin API nếu chưa có, upsert `profiles`, nâng `role = 'admin'`, ghi `audit_logs` `auth.bootstrap_admin`, idempotent, `--dry-run`, bắt buộc `--yes`). Trang auth + kiểm tra không có HTML tĩnh dưới `/studio` đã vào `scripts/audit-a11y.mjs`. Test: `tests/unit/auth.test.tsx`, `auth-session.test.ts`, `auth-proxy.test.ts`, `auth-studio.test.tsx`, `auth-bootstrap.test.ts`.

- **Đã hiện thực ở P3-02 (27/12/2026):** Studio shell + dashboard theo vai trò trong `src/features/studio/` (`types.ts` DTO thuần serialize, `status.ts` nhãn/guard trạng thái bài, `sections.ts` 11 mục × 3 nhóm lọc bằng `can(actor, …)` — contributor chỉ `overview`/`posts`/`new-post`/`media`, author thêm `analytics`, editor thêm `review`/`categories`/`applications`/`newsletter`/`members`, admin thêm `settings`, kèm `plannedPhase`/`placeholderNote`; `guard.ts` `guardStudioSection` chặn ở server từng route và chuyển về `/studio?loi=khong-du-quyen`; `nav-active.ts` active link khớp href dài nhất; `metadata.ts` luôn `noindex, nofollow`), `src/components/studio/` (`StudioSidebar` server cố định ≥768px, tablet 768–1023px icon-only qua CSS + `aria-label`, ẩn <768px, nền `--color-inverse-surface` + class `on-inverse`, `signOutAction`; `StudioMobileBar` client thanh trên + CTA viết bài khi `can(actor, "post:create")` + `StudioDrawer` `Sheet` lazy-load `next/dynamic({ ssr: false })`; `StudioNavList` client `usePathname`/`aria-current="page"`; `StatCard`, `StatusBadge`, `PostTable` cuộn ngang focus được, `NotificationPanel`, `StudioIcon`), `src/styles/studio.css` token thuần + `prefers-reduced-motion`, 12 icon mới trong `icons.tsx`, cặp contrast `--color-on-accent`/`--color-secondary`. `src/features/studio/{model,queries}.ts`: số liệu/thông báo suy từ dữ liệu thật (`posts` theo phạm vi quyền: editor+ thấy toàn tòa soạn, contributor/author chỉ `authorId = actor.id`; `site_settings.announcement` id=1), lỗi DB chỉ log tên lỗi → thẻ `null` hiện “—”, không bịa số/thông báo, không cache dùng chung. View: `src/features/studio/{dashboard-view,placeholder-view}.tsx`; `src/app/studio/layout.tsx` giữ lớp guard thứ hai `requireStudioUser(STUDIO_HOME_PATH)` (không đọc `cookies()`/`searchParams`/`headers()`), `page.tsx` dashboard + `loading.tsx` skeleton, 10 route placeholder `force-dynamic` + noindex (`bai-viet`, `bai-viet/moi`, `media`, `duyet-bai`, `chuyen-muc`, `don-cong-tac`, `phan-tich`, `ban-tin`, `thanh-vien`, `cai-dat`). E2E đăng nhập thật + dữ liệu vai trò trên cloud vẫn chờ cấu hình Supabase (P5-04). Test: `tests/unit/studio.test.tsx`, `studio-queries.test.ts`, cập nhật `auth-studio.test.tsx`.

- **Đã hiện thực ở P3-03 (27/12/2026):** Danh sách bài viết Studio `/studio/bai-viet` + tạo bản nháp `/studio/bai-viet/moi` (thay 2 route placeholder, còn 8 route placeholder). URL state thật `q`, `status`, `category` (slug), `author` (slug), `page` qua `src/features/studio/posts-model.ts` (`parseStudioPostListParams` lenient: giá trị lạ bị bỏ, `q` gộp khoảng trắng cắt 100 ký tự, `page` kẹp 1..9999; `buildStudioPostListHref` thứ tự query ổn định, trang 1 bỏ `page`; `resolveStudioPostScope` kẹp contributor/author về `ownerId = actor.id` và bỏ `?author=` bất kể URL, editor+ resolve slug chuyên mục/tác giả thật; `buildStudioPostListData`, `createFailedStudioPostListData`). `posts-queries.ts`: `listStudioPosts` Drizzle tuần tự tối đa 4 truy vấn cố định (categories → authors `selectDistinct` chỉ editor+ → `count()` → rows join category/profile với `limit/offset` sau khi `buildPagination` kẹp trang), không N+1, không cache dùng chung; tìm kiếm không dấu bằng `normalizedSql` (title/dek/slug) + LIKE từng token `normalizeSearchText`; lỗi DB → `ok:false` chỉ log tên lỗi; `getStudioNewPostOptions` trả chuyên mục thật/fallback an toàn. `post-schemas.ts`: Zod `parseNewStudioPostInput` (tiêu đề 3–180, slug rỗng hoặc kebab ≤ 70, chuyên mục UUID, mô tả ≤ 300, `fieldErrors`). `posts-mutations.ts`: `createStudioDraft` kiểm `post:create`, xác thực chuyên mục tồn tại, sinh slug từ slug nhập tay hoặc `toSlug(title)` fallback `bai-viet`, `like(slug, base%)` + `ensureUniqueSlug`, luôn ghi `status="draft"`, `authorId=actor.id`, `visibility="public"`, `articleType="explainer"`, `searchText=normalizeSearchText(title + dek)`, thử lại tối đa 3 lần khi unique violation `23505`; không nhận `status`/`authorId`/`publishedAt`/`editorId`/`noindex` từ client. `post-actions.ts` (`"use server"`): `createStudioPostAction(previousState, formData)` → `requireStudioUser()` + `can("post:create")` + Zod chỉ đọc 4 trường → `createStudioDraft` → redirect `/studio/bai-viet?tao=thanh-cong`; lỗi chuyên mục gắn field, lỗi DB thông báo chung không lộ chi tiết. View: `new-post-form.tsx` (client lá `useActionState`, không import DB/session/Supabase), `new-post-view.tsx` và `posts-view.tsx` (server view 1 `<h1>`/`main#main-content`, form GET thật, `PostTable` thêm props `regionLabel`/`captionText`, `Pagination` giữ query bộ lọc, `EmptyState` Matchi `search-empty` cho rỗng/lọc không khớp, lỗi DB không bịa empty state, cờ `?tao=thanh-cong` nói rõ bài đang Bản nháp và qua biên tập; contributor không thấy cột/bộ lọc tác giả). `sections.ts` bỏ `plannedPhase`/`placeholderNote` cho `posts`/`new-post`. Test: `tests/unit/studio-posts.test.tsx` (23), `studio-posts-queries.test.ts` (13), `studio-posts-actions.test.ts` (8), cập nhật `studio.test.tsx`.

- **Đã hiện thực ở P3-04 (28/12/2026):** Tiptap editor `/studio/bai-viet/[id]` + preview `/studio/bai-viet/[id]/xem-truoc`. Dependency mới: 7 package `@tiptap/core`, `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-link`, `@tiptap/extension-table`, `@tiptap/extension-list` **3.35.3** (lý do: D1 đã chốt Tiptap, renderer P2-03 theo schema Tiptap; phương án thay thế Lexical/Plate bị loại vì phải viết lại schema/renderer; bundle: `editor-loader.tsx` là client wrapper dùng `next/dynamic({ ssr: false })` nạp `editor-client.tsx` nên chunk Tiptap/ProseMirror tách khỏi HTML công khai — đo sau build: trang chủ 188.2KB / bài viết 185.0KB gzip, vẫn dưới 200KB). `next.config.ts` thêm `experimental.serverActions.bodySizeLimit: "2mb"` vì autosave JSON tối đa 200k ký tự tiếng Việt UTF-8 + 10k node vượt sát mặc định 1MB của Next 16. `src/features/studio/`: `editor-model.ts` (`isStudioPostId`, `buildStudioPostEditHref`/`buildStudioPostPreviewHref`, `sanitizeEditorDoc` làm sạch JSON về đúng allowlist P2-03 — bỏ node/mark/attr lạ, URL xấu, cắt giới hạn, `listItem`/ô bảng luôn có paragraph; `sanitizePastedHtml` làm sạch HTML clipboard không cần DOM — bỏ hẳn script/style/iframe/object/form/svg/noscript kèm nội dung, bỏ mọi `<img>`, chặn `javascript:`/`data:`/`//`, h1→h2, h5/h6→h4, chỉ giữ href/ol start ≤ 6 số/colspan-rowspan 2–10/code class `language-*`, `<` lẻ giữ làm text; `normalizeEmbedInput` nhận watch/youtu.be/shorts/embed YouTube + trang Vimeo → `https://www.youtube-nocookie.com/embed/{id}` hoặc `https://player.vimeo.com/video/{id}`, từ chối protocol/credential/port/ID lạ), `editor-extensions.ts` (override `addAttributes` cho Link/OrderedList/TableCell/TableHeader/Table để không sinh `target`/`rel`/`type`/`colwidth`/`align` trái schema strict; node tuỳ biến `image`/`callout`/`sidenote`/`embed`/`source`; `embed` chỉ render placeholder không iframe trong editor; `transformPastedHTML` lọc sạch HTML dán; `clipboardHasImage`), `editor-schemas.ts` (Zod strict `parseAutosaveStudioPostInput` chỉ nhận `postId`/`expectedVersion`/`title?`/`dek?`/`contentJson`; từ chối `contentHtml`/`status`/`authorId`/`slug`/`visibility`/`publishedAt`…), `editor-queries.ts` (`getStudioEditablePost` kiểm `post:edit` — editor+ mọi bài trừ `archived`, contributor/author chỉ bài mình `draft`/`changes_requested`; `listStudioMediaOptions` kiểm `media:view` — author+ toàn bộ, contributor lọc `uploaderId`, giới hạn 60 ảnh active `image/%`; `getStudioPreviewData` compile lại từ JSON ở server, lỗi validate → preview rỗng im lặng), `editor-mutations.ts` (`saveStudioPostDraft` kiểm UUID/quyền → `compileTiptapContent` → update `title`/`dek`/`excerpt`/`contentJson`/`contentHtml`/`contentText`/`toc`/`readingMinutes`/`searchText`/`contentUpdatedAt`/`updatedAt`/`contentVersion+1` với điều kiện `content_version = expectedVersion`; không khớp → đọc lại kiểm quyền rồi trả `conflict` + `currentVersion`, không ghi đè; bài `published` gọi `revalidateAfterPostChange`), `editor-actions.ts` (`"use server"` `autosaveStudioPostAction`: `requireStudioUser()` ngoài try để redirect không bị nuốt, `can("post:create")` → `forbidden`, parse strict → `invalid_input`, map mọi lỗi sang thông báo tiếng Việt), client leaf `editor-loader.tsx`/`editor-toolbar.tsx`/`editor-dialogs.tsx`/`editor-client.tsx` (autosave debounce 2500ms cho tiêu đề/dek/nội dung, gửi `sanitizeEditorDoc(editor.getJSON())` + `expectedVersion`, hiển thị “Đã lưu lúc HH:mm” + phiên bản + số từ/phút đọc, `beforeunload` khi còn thay đổi, conflict khoá editor + nút tải lại, lỗi mạng giữ nội dung + nút thử lại, dán/kéo ảnh bị chặn kèm thông báo dùng thư viện media, không import DB/session/Supabase). Server view `editor-view.tsx` + `preview-view.tsx` (1 `<h1>`/`main#main-content`, preview có TOC + ghi chú nội bộ + `Prose`), 2 route `[id]` + `[id]/xem-truoc` (`force-dynamic`, metadata noindex, guard 2 lớp, `isStudioPostId` → `notFound()`); `PostTable` thêm cột Thao tác/link “Sửa” theo `editHref` (`can("post:edit")`); 20 icon định dạng trong `icons.tsx`; `studio.css` thêm `.studio-editor-*`/`.studio-preview-*`/media grid token thuần + reduced motion. Test: `tests/unit/studio-editor.test.tsx` (26), `studio-editor-queries.test.ts` (23), `studio-editor-actions.test.ts` (8), `studio-editor-dom.test.tsx` (5 — Editor headless thật với extension, round-trip `compileTiptapContent`). Chưa QA trình duyệt thật/DB Cloud cho autosave (không có Playwright).

- **Đã hiện thực ở P3-08 (02/01/2026):** cổng cộng tác viên + duyệt đơn + quản lý thành viên + feature flag `contributions.mode` — chi tiết §8.6. Ma trận §7.2 được áp dụng nguyên trạng: `contributor:apply` chỉ `reader`, `application:review` editor+ (editor chỉ duyệt/nâng `reader → contributor`), `role:change` admin mọi role khác mình (editor chỉ `reader → contributor`), `site:configure` chỉ admin đổi mode; chặn tự đổi role (`role_forbidden`), chặn hạ admin cuối cùng (`last_admin`); mọi mutation ghi `audit_logs` (`application.submit|withdraw|approve|reject`, `member.role_change`, `site.contributions_mode`). Test hồi quy bảo mật contributor (không publish/sửa bài người khác/xem cockpit) đã bổ sung trong `tests/unit/contributors*.test.*`.

---

## 8. Editor, nội dung & media

### 8.1. Luồng nội dung

```
draft ──submit──► in_review ──approve──► scheduled ──(đến giờ)──► published ──archive──► archived
  ▲                    │                      │                         │
  │                    ├──request_changes──► changes_requested ──resubmit──┘
  │                    └──reject/archive──► archived
  └──────────────────────────(author/editor tạo mới hoặc khôi phục từ revision)
```

- **Ai được chuyển trạng thái:** contributor chỉ `draft → in_review` (và `changes_requested → in_review`); editor/admin chuyển được mọi bước; author tự publish/schedule bài của mình; `published → draft` chỉ editor/admin (gỡ bài khỏi public ngay + revalidate).
- **Schedule:** `status = scheduled`, `scheduled_for` ở tương lai; cron `publish-scheduled` chạy mỗi 5 phút, idempotent: tìm bài `scheduled` có `scheduled_for <= now()`, publish, set `published_at = scheduled_for`, `content_updated_at = now()`, revalidate, IndexNow. Nếu lỗi, bài vẫn ở `scheduled` và được thử lại lần chạy kế tiếp; 3 lần lỗi liên tiếp → alert.
- **Revision:** snapshot tự động khi gửi duyệt, yêu cầu sửa, publish, archive, và khi bấm "Lưu phiên bản"; autosave chỉ cập nhật bản nháp hiện tại (không tạo snapshot mỗi lần gõ). Có thể xem diff/xem lại và khôi phục (khôi phục tạo bản mới, không ghi đè lịch sử).
- **Audit log:** ghi các hành động publish/unpublish/delete/role change/application review/login admin.
- **Đã hiện thực ở P3-07 (02/01/2027):** ma trận chuyển trạng thái + quyền + snapshot + audit ở `src/features/studio/workflow-model.ts` / `workflow-mutations.ts` / `workflow-actions.ts`; panel workflow trong editor và hàng đợi `/studio/duyet-bai` — chi tiết §8.5. Cron `publish-scheduled` và IndexNow vẫn thuộc P3-09.

### 8.2. Pipeline render an toàn

```
Tiptap JSON (client)
  → Zod/schema validate cấu trúc node + attribute
  → server-side generateHTML với allowlist extension cố định
  → sanitize-html allowlist (tag, attr, protocol; iframe chỉ youtube-nocookie.com/vimeo)
  → lưu content_json + content_html + content_text + toc + reading_minutes
```

- **Extension cho phép:** paragraph, heading (H2–H4), bold, italic (hạn chế), strike, link (http/https/mailto), bullet/ordered list, blockquote, code, codeBlock, horizontalRule, hardBreak, image (chỉ URL từ media library), table (head/row/cell), callout/sidenote (custom node), embed (YouTube/Vimeo privacy-enhanced), footnote/source. **Không cho phép** `<script>`, `<style>`, `<object>`, `<embed>`, `<form>`, event handler attributes, `javascript:`/`data:` URL (trừ ảnh nội bộ đã kiểm soát), iframe ngoài allowlist.
- **Paste:** làm sạch HTML từ clipboard qua schema; dán ảnh từ clipboard → upload vào media library trước khi chèn.

> **Đã hiện thực ở P2-03 (22/12/2026):** `src/lib/editor/{url,schema,render,extract,compile,types}.ts` + `src/lib/search/normalize.ts`. Thay vì thêm `generateHTML` + `sanitize-html`, renderer tự dựng HTML từ cây node đã qua allowlist và escape mọi text/attr — không có đường nối HTML thô, không thêm dependency, bundle client không tăng. `validateTiptapDoc()` kiểm tra hình dạng Zod strict, node/mark/attr allowlist, độ sâu/node/tổng chữ; `renderTiptapDoc()` chỉ nhận link `http(s)`/`mailto`/đường dẫn nội bộ `/...`, ảnh `http(s)` (có thể giới hạn host media) hoặc đường dẫn nội bộ, embed chỉ HTTPS không query/hash/port từ `youtube-nocookie.com`/`player.vimeo.com`; `compileTiptapContent()` là đầu vào server duy nhất trả `{ doc, html, toc, contentText, autoExcerpt, searchText, readingMinutes, wordCount }`, TOC dùng cùng thuật toán id với heading trong HTML. Test XSS/validation/render/extract/normalize nằm trong `tests/unit/`. Khi làm editor (P3-04) giữ nguyên allowlist này và có thể bọc thêm sanitizer nếu cần.
- **Client không bao giờ gửi `content_html` để lưu.** Server luôn tự render lại từ JSON (trừ khi nhập từ seed nội bộ có kiểm duyệt).
- **Autosave:** debounce 2–3s sau khi ngừng gõ; lưu `content_json`, `title`, `dek`, ...; hiển thị "Đã lưu lúc HH:mm"; xung đột phiên bản → thông báo, không âm thầm ghi đè.
- **Đã hiện thực ở P3-04 (28/12/2026):** autosave debounce 2,5s phía client (`editor-client.tsx`) gửi lạc quan `expectedVersion` = `contentVersion`; server `saveStudioPostDraft` luôn tự compile lại HTML/TOC/searchText từ JSON và cập nhật có điều kiện `WHERE content_version = expectedVersion` — lệch phiên bản trả `conflict` + `currentVersion` để client khoá chỉnh sửa thay vì ghi đè; body giới hạn 2MB ở Server Action (`next.config.ts`); paste HTML làm sạch bằng `sanitizePastedHtml` không cần DOM trước khi ProseMirror nhận; dán/kéo ảnh bị chặn kèm thông báo (ảnh chỉ chọn từ bảng `media` qua dialog, phạm vi `media:view`); upload ảnh mới vẫn thuộc P3-05.

### 8.3. Media library

- Upload qua Server Action/Route Handler có auth; **kiểm tra MIME bằng magic bytes**, không tin phần mở rộng; chặn SVG và file thực thi.
- Giới hạn: ảnh ≤ 8MB, kích thước tối đa 6000px mỗi chiều; re-encode bằng `sharp` sang WebP (chất lượng ~82), resize bản gốc tối đa 2400px; tạo `blur_data_url`; tên file UUID.
- Hiển thị bằng `next/image` với `sizes` phù hợp (hoặc Supabase Image Transformations nếu bật); không dùng `unoptimized` bừa bãi.
- Bắt buộc nhập `alt` khi chèn vào bài (trừ khi đánh dấu ảnh trang trí thuần); khuyến khích `caption` + `credit`.
- Xoá: nếu media đang là cover/OG hoặc xuất hiện trong `content_json` của bài/revision → chuyển `archived`, không xoá cứng; cleanup định kỳ chỉ xoá media không tham chiếu quá 30 ngày.
- **Đã hiện thực ở P3-05 (28/12/2026):**
  - **Upload** qua Route Handler `POST /api/studio/media/upload` (`src/app/api/studio/media/upload/route.ts` + `src/features/studio/media-upload.ts`, Node runtime, `force-dynamic`, `multipart/form-data`, `no-store`) thay vì Server Action để không vướng `bodySizeLimit` 2MB. Route tự gọi `getAuthenticatedUser()` (không redirect; thiếu phiên/lỗi → `401 UNAUTHENTICATED`), kiểm `can("media:upload")` (`403 FORBIDDEN`), rate limit 20 lượt/10 phút theo hash actor (`429 RATE_LIMITED` + `Retry-After` + header `X-RateLimit-*`), chặn sớm `Content-Length > 8MB + 64KB` (`413 FILE_TOO_LARGE`). `createMediaUploadPostHandler(deps)` tiêm được `getUser`/`rateLimiter`/`storage`/`processImage`/`createRecord`/`generateId` để test.
  - **Kiểm tệp** (`media-model.ts`): magic bytes PNG/JPEG/GIF/WebP/AVIF — không tin MIME/đuôi; chặn SVG (nhận diện `<svg` sau khoảng trắng/BOM UTF-8, BOM UTF-16, XML prolog; đuôi `.svg` bị chặn cả khi nội dung là PNG) → `400 SVG_NOT_ALLOWED`; chặn tệp thực thi (MZ/ELF/Mach-O/Java class/shebang/đuôi `.exe`/`.html`…) → `400 EXECUTABLE_NOT_ALLOWED`; tệp rỗng/định dạng lạ → `400 EMPTY_FILE`/`UNSUPPORTED_FILE`; quá 8MB → `413 FILE_TOO_LARGE` kèm thông báo nêu rõ dung lượng (10MB → “Ảnh vượt quá giới hạn 8MB (tệp của bạn nặng 10,0 MB)…”).
  - **Tiền xử lý** (`media-process.ts`, `sharp` 0.35.6 — đã chuyển từ devDependencies sang dependencies, không thêm package mới; lý do: cần libvips native lúc chạy để decode/re-encode ảnh; phương án thay thế `@napi-rs/canvas`/ImageMagick bị loại vì sharp đã có sẵn trong repo và hỗ trợ WebP/AVIF): đọc `metadata()` với `limitInputPixels: 40_000_000`, `failOn: "error"`, `animated: true` → chặn ảnh > 6000px mỗi chiều (`IMAGE_TOO_LARGE_DIMENSIONS`), ảnh động nhiều khung (`ANIMATED_NOT_SUPPORTED`), ảnh hỏng/định dạng lạ (`INVALID_IMAGE`); `.rotate()` theo EXIF → resize inside tối đa 2400px (không phóng to) → WebP chất lượng 82 → `blurDataUrl` WebP rộng 16px chất lượng 40 (`data:image/webp;base64,...`); mọi lỗi trả thông báo tiếng Việt an toàn, không lộ stack.
  - **Lưu trữ** (`src/lib/supabase/storage.ts`): Supabase Storage bucket public `media` (`supabase/config.jsonc` local + `supabase/README.md` hướng dẫn tạo bucket trên Cloud với 8MiB/`image/webp`), ghi qua server bằng `SUPABASE_SERVICE_ROLE_KEY` (`@supabase/supabase-js` `createClient`, chỉ ở server; `getSupabaseStorageEnv()` trong `src/lib/env.ts`), object `uploads/{uuid}.webp`, `upsert:false`, `cacheControl` 1 năm; URL public `.../storage/v1/object/public/media/...`. Thiếu cấu hình → `503 STORAGE_NOT_CONFIGURED`; upload lỗi → `500 STORAGE_UPLOAD_FAILED`. Thứ tự: re-encode → upload Storage → ghi DB (`createMediaRecord`); DB lỗi/forbidden → `storage.remove([path])` rollback; mọi lỗi chỉ log tên lỗi.
  - **Dữ liệu & quyền** (`media-queries.ts`, `media-mutations.ts`, `media-schemas.ts`): upload ghi `uploaderId = actor.id`, `status:"active"`, ảnh WebP + kích thước/dung lượng sau tối ưu; `listStudioMedia` 2 truy vấn tuần tự (count → rows join uploader), `media:view` — author+ thấy toàn bộ, contributor chỉ ảnh `uploaderId = actor.id`; lọc `status` (`active`/`archived`) + `q` không dấu từng token; 12 ảnh/trang; lỗi DB → `ok:false` an toàn. Sửa metadata/lưu trữ: chủ ảnh (`uploaderId === actor.id`) hoặc `media:manage_any` (editor+); Zod strict chỉ nhận `mediaId`/`altText`/`caption`/`credit` (alt/caption 300, credit 200) — không nhận `uploaderId`/`status`/`url`; Server Action `updateStudioMediaAction`/`archiveStudioMediaAction` kiểm `requireStudioUser()` ngoài try + `can()` + Zod + map lỗi tiếng Việt.
  - **Xoá mềm:** `archiveMedia` luôn `status = "archived"` (idempotent: đã archived không update lại, vẫn trả `alreadyArchived`), không xoá cứng và chưa gọi `storage.remove`/cleanup (dọn hẳn sau 30 ngày thuộc script `cleanup` Phase 4+); trước khi trả kết quả quét tham chiếu thật trong `posts.cover_media_id`/`og_media_id`/`content_json`, `categories.cover_media_id`, `profiles.avatar_media_id`, `post_revisions.snapshot_json` → `inUse` + `references` nhãn tiếng Việt (`Bài viết “…”`, `Chuyên mục “…”`, `Ảnh đại diện của …`, `Phiên bản cũ của bài “…”`). Action redirect `/studio/media?status=archived&luu-tru=<uuid>`; trang đọc `?luu-tru=` qua `getStudioMediaArchiveInfo` (chỉ khi actor xem được ảnh) và hiện thông báo “đang được dùng ở N nơi…” hoặc “sẽ được dọn hẳn sau 30 ngày nếu không còn tham chiếu”.
  - **UI** (`/studio/media`, `force-dynamic`, noindex, guard 2 lớp): `media-view.tsx` server view 1 `<h1>`/`main#main-content`; `media-upload-panel.tsx` client lá gọi Route Handler (kiểm sớm client, `accept` allowlist, `role="alert"`/`status`, `router.refresh()`); `media-item-actions.tsx` client lá `useActionState` sửa mô tả + lưu trữ xác nhận 2 bước; `media-card.tsx` `next/image` với `sizes` theo lưới + blur khi có, chỉ `unoptimized` cho SVG nội bộ media mẫu; `next.config.ts` `images.remotePatterns` cho `https://*.supabase.co/storage/v1/object/public/media/**` + localhost; dialog chèn ảnh của editor thêm link mở thư viện. Media mẫu seed (URL nội bộ `/illustrations/*.svg`, `blur_data_url` null) hiển thị bình thường. Bắt buộc alt vẫn thực hiện ở dialog chèn ảnh của editor (trừ ảnh trang trí thuần); upload cho phép để trống rồi bổ sung sau trong thư viện.
  - **Kiểm chứng:** tests `studio-media.test.ts` (sharp thật: 3000×1000 → WebP 2400×800 + blur, ảnh nhỏ không phóng to, 7000px bị chặn, animated WebP bị chặn), `studio-media-queries.test.ts`, `studio-media-mutations.test.ts`, `studio-media-actions.test.ts`, `studio-media-upload.test.ts`, `studio-media-view.test.tsx` → tổng 63 file / 829 test; `pnpm check`, `pnpm build`, `pnpm audit:a11y`, `pnpm audit:perf` xanh. **Chưa có:** bucket `media` thật + upload thật trên Supabase Cloud (chưa ghi dữ liệu thật khi chưa được xác nhận), QA trình duyệt thật cho upload/ảnh lớn/SVG; cleanup xoá cứng media archived quá 30 ngày thuộc cron Phase 4+.

### 8.4. SEO panel & redirect 301 (P3-06)

- **Panel SEO trong editor** (`/studio/bai-viet/[id]`): `seo-model.ts` dựng checklist thuần từ dữ liệu bài + nội dung đang gõ, không gọi DB/mạng — HARD 13 mục (12 tự động + 1 manual “trùng ý định” luôn `warn`, không chặn) và SOFT 7 mục (6 tự động + 1 manual “cập nhật internal link cũ”), mỗi mục `pass | warn | fail` kèm lý do tiếng Việt; điểm 0–100 = HARD 80% + SOFT 20%; `publishReady = blocking.length === 0` để P3-07 dùng lại trước khi cho publish. Preview SERP mô phỏng kết quả tìm kiếm (`title | Matcha @ News`, meta description, URL canonical/host) và preview OG 1200×630 (ảnh OG đã chọn nếu hợp lệ, nếu không dùng `/api/og/bai-viet/{slug}?v={contentVersion}`).
- **Lưu tách khỏi autosave:** `saveStudioSeoAction` (`"use server"`, `requireStudioUser()` ngoài try, Zod `.strict()` ở `seo-schemas.ts`) chỉ nhận `postId`/slug/title SEO/meta/keyword phụ/takeaways/nguồn/FAQ/canonical/noindex/cover/OG/lịch — không nhận `status`/`authorId`/`contentJson`/`contentVersion` và không đụng `content_version`, `content_json`, `content_html`, `published_at`. `seo-mutations.ts` kiểm `post:edit`, kiểm trùng slug (unique violation `23505` → `slug_taken`), canonical/ngày nguồn/FAQ hợp lệ, giới hạn 10 nguồn/10 FAQ/10 keyword phụ (dedupe không phân biệt hoa thường), `sources.accessed_at` lưu ISO `+07:00` từ ngày `YYYY-MM-DD`.
- **Đổi slug sau publish:** nếu bài đã `published` hoặc có `publishedAt`, transaction xoá redirect trùng đích cũ → cập nhật redirect cũ trỏ sang slug mới (hoặc chèn mới `status_code = 301`) → cập nhật bài → audit `post.seo_update` → `revalidateAfterPostChange` cho slug mới và slug cũ. Không có migration mới (dùng bảng/cột sẵn có: `seo_redirects`, `posts.scheduled_for`, `posts.sources`, `posts.faq`, …).
- **Lịch xuất bản:** chỉ lưu `scheduled_for` (chưa đổi `status`, chưa tự đăng — thuộc P3-07/P3-09). Yêu cầu quyền `post:publish`, bài chưa published, ngày tương lai trong 730 ngày, checklist `publishReady`; contributor/không đủ quyền hoặc chưa đạt checklist bị khoá kèm lý do trên UI và bị từ chối lại ở server.
- **Redirect 301 thật:** `src/lib/seo/redirects.ts` tra `seo_redirects` qua REST Supabase bằng service-role (`getSupabaseServiceEnv()` ở `src/lib/env.ts`, không đưa khoá ra client/log), cache in-memory LRU 500 mục (dương 60s, âm 15s), timeout 1,5s, gộp tối đa 3 bước, chống vòng lặp, chỉ nhận đích nội bộ `/...` an toàn; lỗi/thiếu env trả `null`. `src/proxy.ts` gọi trên `/bai-viet/:path*` và trả **301** thật bằng `NextResponse.redirect(url, 301)` (không dùng `redirect()`/`permanentRedirect()` vì Next trả 307/308).
- **Canonical sạch:** `src/lib/seo/url.ts` `normalizeCanonicalUrl` bỏ query tracking (`utm_*`, `fbclid`, `gclid`, `msclkid`, `mc_cid`, `mc_eid`, `igshid`), hash, dấu `/` thừa; chỉ nhận URL http(s) hoặc đường dẫn nội bộ `/...`; `article/model.ts` + route bài viết dùng canonical sạch cho `alternates.canonical` và OG. `src/lib/date.ts` thêm parse/format ngày giờ theo `+07:00` (`YYYY-MM-DDTHH:mm`, `YYYY-MM-DD`) chặn ngày ảo.
- **Kiểm chứng P3-06:** tests mới `seo-url`, `seo-redirects`, `studio-seo-model`, `studio-seo-schemas`, `studio-seo-actions`, `studio-seo-mutations`, `studio-seo-panel.dom` (97 test) + cập nhật `article`/`auth-proxy`/`auth-studio`/`studio-editor` → tổng 70 file / 933 test; `pnpm check`, `pnpm build`, `pnpm audit:a11y`, `pnpm audit:perf` xanh. **Chưa có:** nút publish/workflow duyệt/cron đăng lịch (P3-07/P3-09), test lưu SEO/redirect 301 trên DB Supabase Cloud thật, QA trình duyệt thật. (P3-07 bổ sung nút publish/workflow duyệt — xem §8.5; cron đăng lịch vẫn thuộc P3-09.)

### 8.5. Workflow duyệt, revision & audit (P3-07)

- **Ma trận trạng thái (`workflow-model.ts`, thuần, không DB/next/DOM):** `draft → submit_review|schedule|archive`; `in_review → request_changes|schedule|publish|archive`; `changes_requested → submit_review|archive`; `scheduled → publish|archive`; `published → unpublish(draft)|archive`; `archived` không có bước đi. `resolveWorkflowTransition` chặn bước sai trước, rồi mới `canPerformWorkflowTransition`: contributor chỉ `post:submit_review` bài của mình ở `draft`/`changes_requested`; author tự `publish`/`schedule` bài của mình (không `request_changes`/`unpublish`/`archive`); editor+ mọi bước kể cả `request_changes`/`unpublish`/`archive`. `buildWorkflowActionOptions` dùng chung server/UI để nút bị khoá luôn kèm lý do tiếng Việt; server vẫn kiểm lại toàn bộ.
- **Validate ở biên (`workflow-schemas.ts`):** Zod `.strict()` chỉ nhận `postId`, `action`, `note?`, `scheduledForLocal?`, `revisionId?` — từ chối `status`/`authorId`/`editorId`/`contentJson`/`contentVersion`/`role`/`redirectTo`…; `postId`/`revisionId` UUID; `note` ≤ 2000 ký tự; `save_revision` note ≤ 300 ký tự; `request_changes` bắt buộc note; `schedule` bắt buộc `scheduledForLocal` dạng `YYYY-MM-DDTHH:mm` giờ Việt Nam; `restore_revision` bắt buộc `revisionId`.
- **Thực thi (`workflow-mutations.ts` `executeStudioWorkflow`):** kiểm `postId` → đọc bài kèm author/category/cover/OG (không có hoặc status lạ → `not_found`) → nhánh `save_revision`/`restore_revision` kiểm `post:edit` → bước chuyển kiểm `resolveWorkflowTransition` (`invalid_transition`) rồi quyền (`forbidden`). `publish`/`schedule` đánh giá lại `evaluateRowReadiness` từ DB (dùng chung checklist P3-06, gồm title, lead 40–60 từ, 3 internal link, author + bio, meta, canonical, cover/OG, nguồn/FAQ nếu có…) → thiếu trả `not_ready` kèm `blocking` nhãn tiếng Việt; `schedule` kiểm `validateWorkflowSchedule` (tương lai, ≤ 730 ngày) → `invalid_schedule` + `fieldErrors.scheduledForLocal`.
- **Transaction nguyên tử:** snapshot `post_revisions` trước khi đổi trạng thái với `submit_review`/`request_changes`/`publish`/`archive` (ghi chú `Gửi duyệt`/`Yêu cầu chỉnh sửa`/`Xuất bản`/`Lưu trữ`; autosave không tạo snapshot); update `posts` có điều kiện `WHERE id = postId AND status = <status cũ>` — 0 dòng → `invalid_transition` với thông báo “Trạng thái bài đã thay đổi ở nơi khác. Tải lại trang rồi thử lại nhé.” và không ghi audit; ghi `audit_logs` (`actorId`, `action` `post.submit_review|post.request_changes|post.publish|post.schedule|post.unpublish|post.archive|post.save_revision|post.restore_revision`, `entityType:"post"`, `entityId`, `meta` gồm `from`/`to`, `note` khi có, `revisionId`, `scheduledFor` ISO `+07:00` khi lên lịch). Quy tắc cột: `publish` → `publishedAt = now`, `scheduledFor = null`, không đụng `contentUpdatedAt`; `unpublish` → `publishedAt = null`, `scheduledFor = null`, status `draft`; `submit_review`/`request_changes`/`archive` → `scheduledFor = null`; `schedule` → chỉ `status='scheduled'` + `scheduledFor` (chưa tự đăng — cron P3-09); `editorId = actor.id` khi `post:edit_any`. `redirectTo = /studio/bai-viet?cap-nhat=<action>` khi người thao tác không còn `post:edit` sau bước chuyển (contributor gửi duyệt → về danh sách bài; author publish/schedule → về danh sách; editor ở lại trang).
- **Revision tay & khôi phục:** `save_revision` chèn snapshot hiện tại (`changeNote` mặc định “Lưu phiên bản”, audit `post.save_revision`), không đổi trạng thái/version. `restore_revision` đọc snapshot theo `revisionId + postId`, compile lại Tiptap JSON qua `compileTiptapContent` (lỗi schema → `invalid_content`), lọc `cover_media_id`/`og_media_id` chỉ còn media `status = active`, giữ nguyên `slug` và `status` hiện tại, chèn 2 revision (`Tự động lưu trước khi khôi phục` + `Khôi phục phiên bản cũ`), cập nhật nội dung + SEO + `contentVersion + 1` + `contentUpdatedAt = now`, audit `post.restore_revision` meta `{fromStatus, restoredRevisionId, newRevisionId}`, revalidate nếu bài đang `published`. Khôi phục tạo bản mới, không ghi đè lịch sử.
- **Revalidate & lỗi:** `revalidateAfterPostChange` khi `currentStatus === "published" || nextStatus === "published"`; lỗi revalidate chỉ log `[studio] workflow revalidate failed (Error)` và không phá kết quả đã ghi. Lỗi DB bất kỳ chỉ log `[studio] workflow failed (Error)` → `{ ok:false, error:"db_error" }`, không lộ DSN/secret/stack. `workflow-actions.ts` `"use server"` `runStudioWorkflowAction` đặt `requireStudioUser()` ngoài `try`, parse Zod, map 9 mã lỗi (`invalid_input`, `forbidden`, `not_found`, `invalid_transition`, `not_ready`, `invalid_schedule`, `revision_not_found`, `invalid_content`, `db_error`) sang thông báo tiếng Việt; ngoại lệ ngoài dự kiến → `db_error` + log `[studio] workflow action failed (Error)`.
- **Truy vấn & UI:** `workflow-queries.ts` `getStudioPostWorkflowData` (checklist `publishReady`, actions, revision gần đây có người lưu + `isAuto`, phản hồi biên tập gần nhất lấy từ `audit_logs` `post.request_changes`, chịu lỗi từng khối) và `listStudioReviewQueue` (`/studio/duyet-bai`, chỉ `post:edit_any`, lọc `status` mặc định `in_review` ∈ `in_review|changes_requested|scheduled|draft`, `q` không dấu, 10 bài/trang, đếm theo tab). `workflow-panel.tsx` + `workflow-action-controls.tsx` client leaf: lưu phiên bản, khôi phục có xác nhận trong thẻ, chuyển trạng thái có xác nhận/ô phản hồi/ô giờ Việt Nam, nút khoá kèm lý do + `aria-describedby`, `role="alert"`; thành công gọi `router.refresh()` hoặc `window.location.assign(redirectTo)`. `editor-view.tsx` render panel cạnh editor; `editor-client.tsx` sync lại title/dek/content khi `contentVersion` server đổi (vd sau khôi phục) mà không xoá thông báo. `review-view.tsx` + `review-item-actions.tsx` thay placeholder `/studio/duyet-bai`; `posts-view.tsx` hiện banner `?cap-nhat=`; `seo-mutations.ts` không cho xoá trống lịch của bài `scheduled` (fieldError `scheduledFor`), `seo-panel.tsx` gọi `router.refresh()`. CSS `.studio-workflow-*`/`.studio-review-*` token thuần + `prefers-reduced-motion`.
- **Kiểm chứng P3-07:** tests mới `studio-workflow.test.tsx` (27), `studio-workflow-mutations.test.ts` (26), `studio-workflow-actions.test.ts` (6), `studio-workflow-panel.dom.test.tsx` (12) + cập nhật `studio`/`studio-editor`/`studio-seo-panel.dom` → tổng 74 file / 1004 test; `pnpm check`, `pnpm build`, `pnpm audit:a11y` (0 serious/critical), `pnpm audit:perf` (chủ 188.3KB / bài 185.1KB gzip, CSS 19.0KB, font 115.3KB, third-party 0) xanh. **Chưa có:** cron tự publish bài `scheduled` đúng giờ ± 5 phút + retry/IndexNow (P3-09), test workflow trên DB Supabase Cloud thật, QA trình duyệt thật (chưa có Playwright), user thật trên Cloud để thử đủ vai trò.

### 8.6. Cổng cộng tác viên & quản lý thành viên (P3-08)

- **Schema & migration:** bảng `contributor_applications` + enum `application_status` (`pending/approved/rejected/withdrawn`), migration `drizzle/0003_absent_calypso.sql` + `drizzle/0004_contributor_applications_rls.sql` (RLS bật, thu hồi `anon`/`authenticated`, cấp `service_role`) + snapshot 0003/0004; **chưa chạy lên Supabase Cloud** (cần xác nhận trước `pnpm db:migrate`). `src/db/seed.ts` bổ sung 4 cột token rỗng cho user mẫu `auth.users`.
- **Feature flag `contributions.mode`:** đọc trực tiếp `site_settings.contributions_mode` mỗi request qua `loadContributionsMode()` trong `src/features/contributors/queries.ts` (không cache; lỗi DB fail-closed `off`) để bật/tắt không cần deploy. Chỉ admin (`site:configure`) đổi qua `updateContributionsModeAction` (Zod strict, upsert `site_settings` id=1, audit `site.contributions_mode`, revalidate `/cong-tac` + `/studio/don-cong-tac`). `off`: không nhận đơn; `invite_only`: không có form công khai; `apply`: reader gửi đơn được.
- **Miền & schema (`src/features/contributors/`):** `types.ts` (nhãn/trạng thái/hằng), `model.ts` (parse URL lenient cho hàng chờ đơn/thành viên, `safeHttpUrl`/`parseSampleUrlsInput` tối đa 5 URL http(s), `canApproveApplication`/`getApproveBlockedReason`/`canRejectApplication`/`canManageMembers`/`getAllowedMemberRoleOptions`/`isMemberRoleChangeAllowed`, `canReaderReapply`/`resolvePublicCanApply`, copy công khai), `schemas.ts` Zod `.strict()` (gửi đơn: message 30–2000 ký tự, sample URL http(s) tối đa 5; duyệt đơn: approve/reject, note bắt buộc ≥ 3 khi reject, ≤ 500; đổi mode; đổi role), `queries.ts` (`getPublicContributorPageData`, `listStudioApplications` chỉ `application:review` lọc trạng thái/tìm không dấu/10 trang/đếm tab/join applicant+reviewer/tính quyền + kèm mode/`canConfigureSite`; `listStudioMembers` chỉ `canManageMembers`, lọc vai trò/tìm không dấu/10 trang, không đọc `site_settings`; lỗi DB `ok:false` chỉ log tên lỗi), `rate-limit.ts` (sliding window trong bộ nhớ, hash SHA-256 `contributors:{scope}:{userId}:{ip}`: gửi đơn 5/10 phút, rút đơn 10/10 phút — chuyển Upstash Phase 4).
- **Mutations (`mutations.ts`, server-only, kiểm quyền lại + transaction + audit):** `submitContributorApplication` (chỉ `contributor:apply` + mode `apply`, chống pending cũ + bắt `23505` → `already_pending`, insert `pending` + audit `application.submit`, email sau DB); `withdrawContributorApplication` (chỉ chủ đơn `pending` → `withdrawn`, `reviewed_by=null`, `review_note=null`, `reviewed_at=now`, audit `application.withdraw`); `reviewContributorApplication` (chỉ `application:review`; reject bắt buộc note; approve kiểm `canApproveApplication` → nâng `reader → contributor`; update điều kiện `id + status='pending'` 0 dòng → `already_reviewed`; audit `application.approve|reject` + `member.role_change` khi nâng role; email quyết định sau transaction); `updateContributionsMode` (chỉ `site:configure`, audit `site.contributions_mode`); `changeStudioMemberRole` (chặn tự đổi `role_forbidden`, `no_change`, kiểm `can("role:change")`, chặn hạ admin cuối `last_admin`, update điều kiện role cũ + audit `member.role_change`).
- **Server Actions & email:** `actions.ts` `"use server"` 5 action (`submitContributorApplicationAction`, `withdrawContributorApplicationAction`, `reviewContributorApplicationAction`, `updateContributionsModeAction`, `changeStudioMemberRoleAction`): `requireStudioUser()`/`getAuthenticatedUser()`, Zod strict, honeypot `website` + rate limit cho form công khai, map mã lỗi sang tiếng Việt, revalidate `/cong-tac`/`/studio/don-cong-tac`/`/studio/thanh-vien`/`/studio`. `email.ts` gửi qua Resend REST `fetch` (`https://api.resend.com/emails`, không thêm package) với `RESEND_API_KEY`/`NEWSLETTER_FROM_EMAIL`/`CONTACT_INBOX_EMAIL`; thiếu env → `skipped`, lỗi → `failed` (chỉ log tên lỗi/mã HTTP); `lookupAuthUserEmail` tra email ứng viên qua Supabase Admin API bằng service-role; lỗi gửi không phá kết quả DB.
- **UI & route:** `/cong-tac` (`src/app/cong-tac/page.tsx`, `force-dynamic`, metadata canonical self/OG tĩnh 1200×630/Twitter/robots `siteIsIndexable()`) — 1 `<h1>`, quy trình + checklist nội dung, form đơn cho `reader` khi mode `apply`, trạng thái đơn chờ/đã duyệt/từ chối kèm lý do, nút rút đơn, CTA đăng nhập/đăng ký, giải thích khi `off`/`invite_only`. `/studio/don-cong-tac` (hàng chờ duyệt tab trạng thái + tìm kiếm + phân trang, nút duyệt/từ chối có note, khối đổi mode chỉ admin) và `/studio/thanh-vien` (danh sách thành viên, lọc vai trò/tìm kiếm, đổi role có xác nhận + lý do khoá) thay 2 route placeholder; `sections.ts` còn 4 placeholder (`categories`/`analytics`/`newsletter`/`settings`); footer thêm link “Gửi bài cộng tác” `/cong-tac`. CSS `.studio-contributor-*`/`.studio-member-*` token thuần + `prefers-reduced-motion`.
- **Kiểm chứng P3-08:** tests mới `contributors.test.tsx` (54), `contributors-email.test.ts` (13), `contributors-mutations.test.ts` (34), `contributors-actions.test.ts` (33), `contributors-queries.test.ts` (25) + cập nhật `studio.test.tsx` → tổng 79 file / 1162 test; `pnpm check`, `pnpm build`, `pnpm audit:a11y` (0 serious/critical), `pnpm audit:perf` (chủ 179.1KB / bài 175.9KB gzip, CSS 19.3KB, font 115.3KB, third-party 0) xanh. **Chưa có:** chạy migration 0003/0004 trên Supabase Cloud, cấu hình Resend thật (email đang `skipped`), QA trình duyệt/đăng nhập thật, user thật đủ vai trò trên Cloud.

---

## 9. Tìm kiếm

- **Chuẩn hoá tiếng Việt:** lowercase, bỏ dấu (NFD + loại combining marks), `đ → d`; thực hiện bằng hàm SQL immutable hoặc TypeScript khi lưu (khuyến nghị cả hai: lưu `search_text` đã chuẩn hoá, function SQL cho truy vấn).
- **`search_document`:** `setweight(to_tsvector('simple', title_norm), 'A') || setweight(to_tsvector('simple', dek || excerpt || key_takeaways || tags || category || author), 'B') || setweight(to_tsvector('simple', content_text_norm), 'C')`.
- **Truy vấn:** chuẩn hoá input; nếu ≥ 2 ký tự: `websearch_to_tsquery('simple', q_norm || ':*')` kết hợp `ts_rank_cd`, cộng điểm thưởng cho title khớp và bài mới; fallback `similarity(title_norm, q_norm) > 0.25` (pg_trgm) hoặc `ILIKE` cho từ khóa 1 ký tự.
- **Xếp hạng kết quả:** relevance (70%) + freshness (15%) + engagement nhẹ (15%); không trộn bài tài trợ.
- **API:** `/api/search?q=&category=&limit=10&cursor=` — validate, rate limit 30 req/phút/IP hash, cache 60s cho cùng query; trả `{ items, nextCursor, total }`.
- **Dialog ⌘K:** lazy-load component; debounce 200ms; hiển thị gợi ý khi rỗng (từ khóa đang được tìm + bài trending); điều hướng phím lên/xuống/Enter; thông báo cho trình đọc màn hình.
- **Ghi log:** `search_query_stats` (không lưu PII) — phục vụ Trend Radar; bỏ qua query rỗng/quá ngắn.
- **Nâng cấp:** interface `SearchProvider` với 2 implementation (`postgres`, `meilisearch`/`typesense`); chuyển khi > ~2.000 bài, cần typo tolerance/synonyms mạnh hoặc tìm kiếm đa ngôn ngữ.

---

## 10. Trending & event pipeline (tóm tắt — công thức chi tiết ở `04-SEO-TRENDING.md`)

```
Article page (client)
  · view          : sau 5s tab visible
  · read_complete : thời gian tab hiển thị ≥ 60% thời gian đọc ước tính (tối thiểu 15s)
                    HOẶC đã cuộn ≥ 90% và thời gian hiển thị ≥ 20s
  · share         : copy link / native share / mạng xã hội
        │  navigator.sendBeacon / fetch keepalive, session_id ngẫu nhiên trong sessionStorage
        ▼
POST /api/events  ──► validate + bot filter + rate limit
        │
        ├─► Upstash Redis: dedupe key (TTL) + HINCRBY bộ đếm giờ
        │        (fallback: bảng dedupe Postgres + upsert trực tiếp)
        ▼
Cron hourly: flush counters → post_stats_hourly → rollup daily (Asia/Ho_Chi_Minh)
        │
        ▼
Trending scoring (percentile views, completion, shares, recency decay, quality multiplier)
        │
        ▼
trending_snapshots (24h, 7d, 30d) → revalidateTag('trending')
        │
        ▼
/xu-huong + rail trang chủ + ItemList JSON-LD
```

- **Dedupe:** `view` tính 1 lần / (bài, session) / 12 giờ; `read_complete` 1 lần / 24 giờ; `share` tối đa 5 lần / session / bài / ngày.
- **Không PII:** không lưu IP thô; nếu cần chống lạm dụng, hash IP + UA + salt xoay vòng theo ngày, chỉ giữ trong Redis TTL ngắn.
- **Loại trừ:** request từ studio/preview, trình thu thập bot (UA pattern), request thiếu `Origin`/`Referer` hợp lệ (khi bật), tần suất bất thường.
- **Fallback dữ liệu ít:** khi bài chưa đủ ngưỡng (ví dụ < 20 unique views trong khung), trending dùng thứ hạng biên tập `editorial_rank` và ghi chú "Biên tập chọn"; không hiển thị bảng xếp hạng trống.

---

## 11. Tích hợp SEO & đo lường

- **Metadata builder:** hàm thuần `buildMetadata(post, settings)` trả title, description, canonical, robots, OG/Twitter; test unit cho các trường hợp thiếu/độ dài/unicode. Preview (non-production) luôn `robots: noindex, nofollow`.
- **JSON-LD builder:** `@graph` gồm Organization, WebSite, WebPage, Article/NewsArticle/BlogPosting, BreadcrumbList, Person, ImageObject, ItemList (trending/category), ProfilePage; loại bỏ node rỗng; test snapshot + JSON parse.
- **OG image:** route `opengraph-image.tsx` theo bài (dùng `content_version` trong URL/cache key), fallback ảnh tĩnh; font Fraunces + Be Vietnam Pro đọc từ file trong repo; thời gian render giới hạn, cache `immutable`.
- **IndexNow:** gọi khi publish/update/unpublish (unpublish gửi URL để báo gỡ) tới endpoint IndexNow; log vào `indexnow_submissions`; lỗi không chặn publish.
- **Google Search Console:** service account read-only (`webmasters.readonly`) thêm làm user của property; cron `gsc-sync` lấy dữ liệu query/page theo ngày (90 ngày đầu), lưu cache; API lỗi → dùng dữ liệu cũ + cờ "stale" trong cockpit.
- **Google Trends RSS VN:** `https://trends.google.com/trending/rss?geo=VN` lấy mỗi giờ; lưu `trend_signals`; không phụ thuộc API chính thức trả phí.
- **Trend Radar:** tổng hợp tín hiệu → chấm điểm cơ hội → tạo `trend_opportunities` + brief nháp (draft) cho biên tập. **Không có bất kỳ đường tự động publish nào.**
- **Analytics:** Plausible/Umami script tải trễ (`afterInteractive` hoặc chỉ khi idle), không cookie; sự kiện tuỳ chỉnh: `newsletter_signup`, `share`, `search`, `outbound_click`.

Chi tiết công thức, schema, checklist: [04-SEO-TRENDING.md](04-SEO-TRENDING.md).

---

## 12. Bảo mật & quyền riêng tư

### 12.1. Kiểm soát bảo mật

- **AuthZ:** kiểm tra ở mọi Server Action/Route Handler/Studio layout bằng `requireUser()` + `can()`. Test ma trận quyền và test hồi quy "contributor không thể publish/sửa bài người khác".
- **Validation:** Zod cho mọi input (body, query, params); giới hạn kích thước; từ chối field lạ.
- **XSS:** render HTML đã sanitize allowlist; CSP chặt; không `dangerouslySetInnerHTML` cho nội dung chưa qua sanitizer; URL ngoài có `rel="noopener noreferrer nofollow"` khi phù hợp.
- **CSRF:** cookie `SameSite=Lax` (hoặc Strict cho studio), kiểm tra `Origin` với request ghi; Server Actions của Next.js dùng cơ chế origin check mặc định + bổ sung.
- **Headers:** HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` tối thiểu, `frame-ancestors 'none'`; CSP với nonce cho script inline cần thiết (theme init) — cấu hình ở middleware/next.config và test bằng securityheaders.com/không lỗi console.
- **Rate limit:** theo IP hash + user id: auth (10/phút — đã có ở P3-01 bằng sliding window trong bộ nhớ, khoá là SHA-256 của IP kèm prefix `auth:`; sẽ chuyển sang Upstash Redis dùng chung nhiều instance ở Phase 4), search (30/phút — đã có P2-07), events (60/phút/session), newsletter (3/giờ/IP), contributor form (đã có P3-08: gửi đơn 5 lượt/10 phút và rút đơn 10 lượt/10 phút theo hash SHA-256 `userId + IP`, sliding window trong bộ nhớ — chuyển Upstash Phase 4), upload (20 lượt/10 phút — đã có P3-05).
- **Upload:** magic bytes, kích thước, re-encode, tên ngẫu nhiên, bucket public chỉ đọc; không cho phép SVG người dùng; quét dependency định kỳ.
- **Bí mật:** `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `RESEND_API_KEY`, `CRON_SECRET`, `REVALIDATE_SECRET`, `INDEXNOW_KEY`, service account GSC chỉ tồn tại ở server env; không prefix `NEXT_PUBLIC_`.
- **Audit & backup:** audit log thao tác nhạy cảm; backup tự động hằng ngày (Supabase) + thử restore trước launch; nhật ký cron.
- **Dependency:** Renovate/Dependabot + `pnpm audit` trong CI; duyệt thủ công dependency mới.

### 12.2. Quyền riêng tư

- Không bán/chia sẻ dữ liệu độc giả; không dùng cookie quảng cáo; analytics không cookie.
- Newsletter: consent rõ ràng, double opt-in, link huỷ trong mọi email, lưu thời điểm consent.
- Event trending: không lưu IP thô, không fingerprint; session id ngẫu nhiên theo tab, xoá khi đóng tab.
- Tài khoản: cho phép đổi/xoá thông tin cá nhân (ẩn danh hoá bài đã publish nếu cần); chính sách bảo mật công khai nêu rõ dữ liệu nào được thu thập, thời gian lưu, liên hệ.
- Log lỗi (nếu dùng Sentry): cấu hình scrub PII, không gửi nội dung nháp/bí mật.

---

## 13. Ngân sách hiệu năng

| Hạng mục | Ngân sách (mobile, lab/field) | Cách đạt |
|---|---|---|
| Lighthouse Performance (trang bài + trang chủ) | ≥ 90 (mobile lab) | RSC, ít JS, ảnh tối ưu, font subset |
| LCP | Lab ≤ 1.8s; field p75 ≤ 2.5s | Preload ảnh LCP/`priority`, không lazy ảnh above-the-fold, HTML cache tốt |
| INP | ≤ 200ms (field p75) | Hạn chế JS client, event handler nhẹ, lazy dialog/editor |
| CLS | ≤ 0.05 | Kích thước ảnh rõ ràng, font fallback `size-adjust`, không chèn banner động |
| TTFB (HTML cache) | ≤ 500ms | ISR/SSG, CDN Vercel, truy vấn DB có index |
| JS phía client — trang bài | ≤ 200KB gzip (framework ~135–140KB + app ≤ 60KB; chốt 26/12/2026) | ShareBar/Save/SearchDialog lazy, không thư viện animation nặng; `audit:perf` chặn CI |
| JS phía client — trang chủ | ≤ 200KB gzip (framework ~135–140KB + app ≤ 60KB; chốt 26/12/2026) | Chỉ component tương tác nhỏ; `audit:perf` chặn CI |
| CSS | ≤ 50KB gzip | Tailwind purge, không CSS thừa |
| Font above-the-fold | ≤ 150KB woff2 | Vietnamese + latin subset, chỉ preload font cần thiết |
| Ảnh hero | ≤ 250KB (AVIF/WebP 1600w) | `next/image`, responsive `sizes`, quality hợp lý |
| Third-party requests (trang bài) | ≤ 2 (analytics) | Không SDK mạng xã hội, không chat widget, không A/B tool nặng |
| Studio (admin-only) | Không áp ngân sách public; lazy-load Tiptap | Tách bundle, không ảnh hưởng trang public |

- **Đo lường:** Lighthouse CI trên `/`, `/bai-viet/[mẫu]`, `/chu-de/[mẫu]`, `/xu-huong` ở mobile; bundle size check trong CI (`pnpm audit:perf` đo HTML build, bỏ chunk `noModule`, chặn CI nếu vượt CSS/font/ảnh/third-party/JS trang bài & trang chủ); PageSpeed/CrUX theo dõi sau launch.
- **Ghi chú sàn framework (đo thực tế P2-12 ngày 26/12/2026, Next 16.5.3 + React 19.3.1, build Turbopack):** bản thân framework/Next+React đã chiếm ~134.5KB gzip trước code ứng dụng (`36xg2` 71.8KB + `0_u70` 49.7KB + runtime Turbopack/Next ~8.7KB + entry ~4.3KB). Sau khi tách `MobileMenu`/`SearchDialog` lazy, bỏ import barrel, `error.tsx` tối giản, đo được: trang chủ 187.1KB gzip (161.3KB brotli), trang bài 183.9KB gzip (158.3KB brotli, phần app ~49–53KB là Masthead/NewsletterForm + next/image/link + Radix dùng chung), các trang còn lại 181.3KB gzip, 404 171.1KB gzip. Ngân sách 120KB (bài) / 160KB (chủ) ban đầu không thể đạt với Next.js 16 + React 19; **chủ dự án đã chốt ngày 26/12/2026 nâng ngân sách lên ≤ 200KB gzip cho cả trang bài và trang chủ** (framework ~135–140KB + app ≤ 60KB), hiện đo được dư 12.9–16.1KB, `pnpm audit:perf` chặn CI nếu vượt. Các ngân sách khác đã đạt: CSS 15.3KB gzip, font preload 4 file woff2 115.3KB, ảnh hero SVG 7.9–8.7KB, third-party 0; LCP/INP/CLS/Lighthouse thật chờ P5-04 (Playwright/Lighthouse CI).
- **Kỹ thuật:** Server Components mặc định; `next/dynamic` cho SearchDialog, Tiptap, OG preview; CSS animation thay vì JS animation; không dùng cả Radix lẫn một UI library khác; icon import theo nhu cầu hoặc inline SVG; analytics tải sau khi tương tác/idle.

---

## 14. Kiểm thử, CI/CD & vận hành

### 14.1. Tầng test

| Tầng | Công cụ | Phạm vi bắt buộc |
|---|---|---|
| Unit | Vitest | `normalize`, `slugify`, `reading-time`, sanitizer/renderer, metadata/JSON-LD builder, scoring trending, permission `can()`, date utils |
| Integration | Vitest + Postgres test (Supabase local/branch) | Post workflow state machine, publish hooks, search query, newsletter token, GSC sync idempotent |
| E2E | Playwright (Chromium desktop + mobile viewport; WebKit cho iOS) | Đọc bài, tìm kiếm, xu hướng, lưu local, newsletter, đăng nhập, contributor gửi → editor sửa → publish, scheduled publish, 404/redirect |
| Accessibility | axe-core + thủ công | Home, article, category, search, dialog, studio editor |
| Performance | Lighthouse CI + bundle analyzer | 4 trang mẫu public |
| Bảo mật | test authz matrix, XSS payload suite, dependency audit, secret scan | Mọi release |

### 14.2. CI pipeline (mỗi PR)

`install (pnpm cache)` → `lint` → `typecheck` → `unit + integration` → `build` → `e2e (critical)` → `axe + lighthouse budgets` → `secret scan + pnpm audit`.

- Branch: `main` (production), `staging` (tuỳ chọn), `feat/*`, `fix/*`, `content/*`, `design/*`, `seo/*`.
- Preview deployment Vercel: **luôn `noindex`**; dùng Supabase staging hoặc branch DB; không gửi email thật/không ping IndexNow từ preview (guard bằng `VERCEL_ENV`).
- Merge vào `main` → deploy production; tag phiên bản (`v0.1.0`, ...) sau launch.

### 14.3. Môi trường

| Môi trường | App | Database | Ghi chú |
|---|---|---|---|
| Local | `pnpm dev` | Supabase local (Docker) hoặc project dev | Seed dữ liệu mẫu, Stripe/Resend dùng test mode/log |
| Staging/Preview | Vercel Preview | Supabase staging riêng | `noindex`; có thể bảo vệ bằng Vercel Authentication |
| Production | Vercel Production | Supabase production | Domain thật, GSC/Bing, IndexNow, Resend production |

### 14.4. Cron & lịch chạy

| Job | Tần suất | Việc làm |
|---|---|---|
| `publish-scheduled` | Mỗi 5 phút | Publish bài đến giờ + revalidate + IndexNow |
| `trending-hourly` | Mỗi giờ (phút thứ 5) | Flush counters, rollup hourly, tính snapshot trending, revalidate tag |
| `rollup-daily` | 00:15 giờ VN | Rollup daily, dọn snapshot/revision hết hạn, dọn dedupe hết hạn |
| `trend-radar` | Mỗi giờ / 2 giờ | Lấy Google Trends RSS VN, cập nhật `trend_signals`, tính cơ hội |
| `gsc-sync` | Hằng ngày 02:00 giờ VN | Kéo dữ liệu GSC 90 ngày (incremental), lưu cache |
| `cleanup` | Hằng tuần | Xoá media archived không dùng, log cũ, dedupe hết hạn |

- **Nền tảng cron:** Vercel Cron nếu gói cho phép tần suất 5 phút; nếu dùng Vercel Hobby, dùng **GitHub Actions scheduled workflow** gọi `/api/cron/*` với secret (chấp nhận trễ vài phút) hoặc Supabase `pg_cron` + `pg_net`. Chốt khi biết gói deploy (D4).
- Tất cả endpoint cron idempotent, có lock chống chạy chồng (Redis `SET NX` hoặc Postgres advisory lock), trả summary JSON, log lỗi.

### 14.5. Quan sát & vận hành

- **Error tracking:** Sentry (hoặc Vercel logs) cho server actions/cron; alert qua email/Slack khi lỗi 5xx tăng hoặc cron fail.
- **Uptime:** kiểm tra `/`, `/bai-viet/[slug]`, `/sitemap.xml`, `/rss.xml` mỗi 5 phút (Better Stack/UptimeRobot).
- **Runbook:** xử lý sự cố publish, rollback Vercel, khôi phục DB, rotate secret, cron fail, GSC API quota, bị spam cộng tác viên, bị report nội dung.
- **Backup:** Supabase daily + PITR (nếu gói hỗ trợ); export content định kỳ; thử restore trước launch.

---

## 15. Biến môi trường (dự kiến)

| Biến | Public? | Ghi chú |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | ✅ | URL chuẩn (không slash cuối) |
| `NEXT_PUBLIC_SITE_ENV` | ✅ | `development`, `staging` hoặc `production` (dùng cho noindex) |
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Anon key (RLS bảo vệ) |
| `SUPABASE_SERVICE_ROLE_KEY` | ❌ | Chỉ server |
| `DATABASE_URL` | ❌ | Pooled connection (pgBouncer) cho app |
| `DIRECT_URL` | ❌ | Kết nối trực tiếp cho migration |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | ❌ | Dedupe/rate limit |
| `RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`, `CONTACT_INBOX_EMAIL` | ❌ | Email |
| `CRON_SECRET`, `REVALIDATE_SECRET` | ❌ | Bảo vệ endpoint nội bộ |
| `INDEXNOW_KEY` | ❌ (key file công khai) | Key IndexNow |
| `GSC_SERVICE_ACCOUNT_EMAIL`, `GSC_SERVICE_ACCOUNT_PRIVATE_KEY`, `GSC_SITE_URL` | ❌ | Sync Search Console |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` (hoặc Umami) | ✅ | Analytics (tuỳ chọn) |
| `SENTRY_DSN` | tuỳ | Error tracking (tuỳ chọn) |

- Validate env tập trung bằng Zod trong `src/lib/env.ts`; tách `serverEnv` và `clientEnv`; app fail-fast nếu thiếu biến bắt buộc. `.env.example` chỉ chứa placeholder, không bao giờ chứa secret thật.

---

## 16. Quyết định kiến trúc (ADR) cần tạo ở Phase 0

| ADR | Nội dung | Trạng thái |
|---|---|---|
| [ADR-0001](adr/0001-tech-stack.md) | Chọn stack Next.js + Supabase + Drizzle + Vercel (D1) | **Accepted** 21/12/2026 |
| [ADR-0002](adr/0002-contributor-mode.md) | Cơ chế cộng tác viên: đăng ký + duyệt, `contributions.mode = apply` (D2) | **Accepted** 21/12/2026 |
| [ADR-0003](adr/0003-language-strategy.md) | Chiến lược ngôn ngữ: tiếng Việt trước, sẵn sàng cho `/en` (D3) | **Accepted** 21/12/2026 |
| [ADR-0004](adr/0004-domain-hosting-env.md) | Domain placeholder, hosting, môi trường staging, cron (D4) | **Accepted** 21/12/2026 (chi tiết cron chốt ở Phase 0) |
| ADR-0005 | Lưu nội dung dạng Tiptap JSON + HTML sanitize, không MDX cho user | Proposed |
| ADR-0006 | Search dùng Postgres FTS trước, adapter cho Meilisearch/Typesense | Proposed |
| ADR-0007 | Trending dùng first-party events + Upstash dedupe, snapshot theo giờ | Proposed |
| ADR-0008 | Cron: Vercel Cron (Pro) hoặc GitHub Actions (Hobby) | Proposed — chốt khi tạo tài khoản Vercel |

---

## 17. Ngoài phạm vi tài liệu này

- Thiết kế chi tiết UI/mascot: xem `02-DESIGN-SYSTEM.md`.
- Công thức trending, schema, checklist SEO: xem `04-SEO-TRENDING.md`.
- Phân công & quy trình agent: xem `05-AGENTS.md`.
- Runbook vận hành chi tiết: tạo ở Phase 5 (`docs/runbook.md`).
