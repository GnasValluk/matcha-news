# 01 — Plan & Roadmap

**Dự án:** Matcha @ News
**Phiên bản:** 2.6 — Kế hoạch thực thi (đã chốt D1–D4; Phase 0 hoàn tất, Gate 0 đạt ngày 21/12/2026; P1-01..P1-09, P2-01..P2-12 xong; đã chốt nâng ngân sách JS lên ≤ 200KB gzip)
**Cập nhật:** 26/12/2026

---

## 1. Cách lập kế hoạch

- Chia theo **phase có cổng nghiệm thu** (gate), bên trong là task nhỏ có ID, owner, đầu ra kiểm chứng được.
- Mỗi task nên gọn trong **≤ 1 ngày làm việc của một agent**; task lớn hơn phải tách.
- **Owner** là người chịu trách nhiệm cuối; **Support** là agent phối hợp. File ownership theo `docs/05-AGENTS.md`.
- Thời lượng là ước lượng cho **1 dev + đội AI agent**, chưa gồm thời gian chủ dự án chờ duyệt nội dung/asset. Đơn vị: ngày làm việc.
- Trạng thái task: `Todo` → `In progress` → `Review` → `Done` / `Blocked`. Chỉ đánh `Done` khi qua Definition of Done trong `AGENTS.md`.

### Đội hình agent (chi tiết ở `05-AGENTS.md`)

| Mã | Vai trò |
|---|---|
| `orchestrator` | Tech Lead / điều phối, chốt phạm vi, tích hợp, review cuối |
| `brand` | Brand & Art Director: token, typography, logo, linh vật, minh hoạ |
| `frontend` | Frontend Experience Engineer: trang, component, motion, a11y |
| `backend` | Backend / Platform Engineer: DB, auth, API, media, search, bảo mật |
| `seo` | SEO & Discovery Engineer: metadata, schema, sitemap, Trending, GSC |
| `editorial` | Editorial / Content Strategist: chiến lược nội dung, seed, biên tập |
| `qa` | QA & Performance Engineer: test, a11y, hiệu năng, release checklist |

---

## 2. Tổng quan lộ trình

| Phase | Mục tiêu | Thời lượng gợi ý | Agent chính | Đầu ra / Cổng nghiệm thu |
|---|---|---|---|---|
| **0. Foundation** | Chốt quyết định, dựng xương sống repo & môi trường | 1–2 ngày | orchestrator, backend, qa | Repo chạy được, CI xanh, DB baseline, token v0 |
| **1. Brand & Design System** | Biến "paper, cozy, matcha, tinh tế, nghệ thuật" thành hệ thống dùng được | 2–3 ngày | brand, frontend | Token, font, logo, Matchi, UI kit, `/lab` styleguide |
| **2. Public Site & SEO Core** | Độc giả đọc được bài, tìm kiếm được, SEO nền tảng hoàn chỉnh | 4–6 ngày | frontend, backend, seo, editorial | Trang chủ, bài viết, chủ đề, search, trending shell, sitemap/RSS/JSON-LD/OG |
| **3. Studio & Publishing** | Chủ dự án và cộng tác viên viết – duyệt – xuất bản an toàn | 4–6 ngày | backend, frontend, seo, editorial | Auth, Tiptap, media, workflow duyệt, lịch publish, newsletter, chống spam |
| **4. Trending & SEO Cockpit** | "Đỉnh nóc" về xu hướng và đo lường tìm kiếm | 3–5 ngày | seo, backend, frontend | Event tracking, trending 24h/7d/30d, Trend Radar, GSC cockpit |
| **5. QA, Launch & Growth** | Đủ chắc để mở cửa, đủ dữ liệu để học | 2–4 ngày | qa, tất cả | Test, a11y, perf, security, nội dung launch, GSC/Bing, go/no-go |
| **Tổng MVP** | | **16–26 ngày** | | Launch công khai |

> Có thể rút ngắn còn ~12–16 ngày nếu chọn D2 = `invite_only`/`off` (bỏ đơn cộng tác công khai) và lùi Trend Radar/GSC cockpit sang sau launch. Không nên rút Phase 0, 1, 2.

---

## 3. Phụ thuộc chính & đường găng

```
D1–D4 chốt
   │
   ▼
[P0 Foundation] ──────────────► [P1 Brand & Design System] ─────┐
   │                                                             │
   ├──► [P2-01 Schema + data core] ──► [P2 Public pages & SEO] ◄─┘
   │                                           │
   │                                           ▼
   │                                   [P3 Studio & Publishing]
   │                                           │
   │                                           ▼
   └──────────────────────────────────► [P4 Trending & SEO Cockpit]
                                               │
                                               ▼
                                       [P5 QA & Launch]
```

**Đường găng:** `P0 → P2-01 (schema) → P2 UI/SEO → P3 workflow → P4 trending/GSC → P5 launch`.

**Có thể chạy song song sau P0:**
- `brand` làm P1 (token, logo, Matchi, illustration) song song `backend` làm P2-01 (schema, seed skeleton).
- Khi P1-06/07 xong, `frontend` làm P2 pages trong lúc `seo` làm P2-10/11 và `backend` làm P2-07/08.
- P3: `backend` làm auth/workflow, `frontend` làm studio shell/editor UI; `seo` làm panel SEO + publish hooks.
- P4: `backend` làm event/scoring, `seo` làm Trend Radar/GSC, `frontend` làm UI sau khi API chốt.

---

## 4. Backlog chi tiết

### Phase 0 — Foundation

| ID | Task | Owner | Support | Đầu ra / Acceptance | Phụ thuộc |
|---|---|---|---|---|---|
| P0-01 | ✅ Chốt D1–D4, tạo ADR (xong 21/12/2026) | orchestrator | — | 4 ADR trong `docs/adr/` (stack, contributions, i18n, domain/hosting) | — |
| P0-02 ✅ | Khởi tạo repo, pnpm, Next.js App Router, TS strict, Tailwind, ESLint/Prettier, alias `@/*` | orchestrator | backend | `pnpm dev` chạy; cấu trúc thư mục đúng `03-ARCHITECTURE.md` — **Done 21/12/2026** (Next 16.5.3, TS 6.0.3, Tailwind 4.3.5, pnpm 12.30.1) | P0-01 |
| P0-03 ✅ | CI skeleton (lint, typecheck, unit test, build) + branch protection | qa | backend | CI xanh trên PR đầu tiên; cache pnpm — **Done 21/12/2026**: repo public `GnasValluk/matcha-news`; CI xanh trên push đầu (33s) và PR #1 (34s) với `actions/checkout@v7`, `pnpm/action-setup@v6`, `actions/setup-node@v7`; `main` có branch protection (bắt buộc PR + check `Lint · Typecheck · Test · Build`, linear history, cấm force-push/xóa nhánh) | P0-02 |
| P0-04 ✅ | Supabase project + local dev + Drizzle config + baseline migration + seed script rỗng | backend | — | `pnpm db:migrate` và `pnpm db:seed` chạy local; kết nối qua pooler — **Done 21/12/2026**: Supabase Cloud `MatchaAndNews` (region `ap-southeast-1`, Postgres 17.12), baseline migration áp dụng qua transaction pooler `6543` (extension `pgcrypto`, `pg_trgm`, `citext` trong schema `extensions`; bản ghi trong `drizzle.__drizzle_migrations`), seed skeleton chạy OK. Lưu ý: mạng máy dev chặn cổng `5432` nên `DIRECT_URL` tạm dùng pooler `6543`; Supabase local/Docker chưa dựng (không bắt buộc cho Gate 0) | P0-01, P0-02 |
| P0-05 ✅ | `.env.example`, validate env bằng Zod, chặn thiếu biến, noindex non-production | backend | seo | App fail-fast nếu thiếu env; preview luôn `noindex` — **Done 21/12/2026** (unit test + kiểm tra HTML/robots.txt thực tế) | P0-02 |
| P0-06 ✅ | Token v0 (CSS variables) + nạp 3 font + route `/lab` trống | brand | frontend | `/lab` hiển thị bảng màu/font cơ bản; không hard-code — **Done 21/12/2026** (`src/styles/tokens.css`, `/lab`, theme "Quán đêm") | P0-02 |
| P0-07 ✅ | Đồng bộ tài liệu, cập nhật `AGENTS.md` (trạng thái + lệnh thật), tạo `docs/adr/` | orchestrator | tất cả | README/AGENTS khớp thực tế — **Done 21/12/2026** | P0-02..06 |

**Gate 0:** repo sạch, CI xanh, app chạy local, DB migrate được, không có secret trong repo, tài liệu khớp.
**Trạng thái Gate 0 (21/12/2026):** ✅ **Đạt** — repo sạch + branch protection; CI xanh thật (push + PR); app chạy local (`pnpm check`, `pnpm build`); `pnpm db:migrate` + `pnpm db:seed` chạy trên Supabase Cloud; không có secret trong repo (`.env.local` gitignored, nằm ngoài git); tài liệu khớp thực tế. Chuyển sang Phase 1 (Brand & Design System) và P2-01 (schema bảng thật + RLS).

---

### Phase 1 — Brand & Design System

| ID | Task | Owner | Support | Đầu ra / Acceptance | Phụ thuộc |
|---|---|---|---|---|---|
| P1-01 ✅ | Token màu light/dark, semantic tokens, radius, spacing, shadow, z-index, motion | brand | frontend | `tokens.css`; test contrast tự động cho mọi cặp chữ/nền; AA pass — **Done 21/12/2026**: `src/lib/contrast.ts` + `src/lib/token-contrast.ts` đọc thẳng `tokens.css`, test mọi cặp ngữ nghĩa ở light + dark trong `pnpm test`/CI (AA/AAA/UI pass), bảng kết quả ở `/lab` mục 07 | P0-06 |
| P1-02 ✅ | Hệ typography: scale fluid, vai trò 3 font, fallback, kiểm tra dấu tiếng Việt | brand | frontend | Trang mẫu có đủ chữ hoa/dấu/nặng; không CLS khi font load — **Done 22/12/2026**: tokens `--type-*` fluid clamp 13 vai trò + `--leading-*`/`--tracking-*`/`--weight-*`; `--font-stack-{display,body,ui}` fallback; `globals.css` map 100% về token; `layout.tsx` 3 font Vietnamese+latin, `display: swap`, `adjustFontFallback: true`, chỉ preload Fraunces/Newsreader; h4 dùng Be Vietnam Pro; `/lab` mục 04–05 có đủ 29 chữ cái hoa/thường + 60×2 nguyên âm thanh điệu; `tests/unit/typography.test.ts` (9 test) | P0-06 |
| P1-03 ✅ | Paper texture, washi tape, stamp, torn edge, grain overlay bằng CSS/SVG nhẹ | brand | frontend | Asset ≤ vài KB, không ảnh nền nặng; giảm opacity ở dark mode — **Done 22/12/2026**: `src/styles/texture.css` (import trong `globals.css`) gồm grain `feTurbulence` toàn trang qua `body::before` (3.5% light / 4.2% dark), sợi giấy nhẹ, washi tape 72–120×20–24px xoay ±4° opacity 0.68 (3 tông kinako/matcha/hojicha, răng cưa `clip-path`), con dấu viền đôi mask mực in `persimmon`, mép xé mask lặp ngang; 3 SVG data URI nội tuyến ≤ 2KB, không raster/URL ngoài/hex; token `--texture-*`, `--z-grain`; dark giảm decor còn 0.82; `/lab` mục 08; `tests/unit/texture.test.ts` (11 test) | P1-01 |
| P1-04 ✅ | Wordmark "Matcha @ News", favicon, app icon, avatar social, OG logo | brand | — | SVG gốc + PNG export; favicon 16/32/180/512; wordmark dùng được trên nền sáng/tối — **Done 22/12/2026**: `scripts/export-brand-assets.mjs` (chạy sau `pnpm build`; glyph Fraunces/Be Vietnam Pro → path bằng fontkit 3.1.1, PNG bằng sharp 0.35.6 — chỉ devDependency build-time) sinh `public/brand/`: wordmark ngang 592×98 + dọc 282×213 bản sáng/tối (SVG + PNG), `mark.svg`, favicon 16/32, apple-touch 180, app icon 192/512 + maskable 512, avatar 512, `og-logo-1200x630.png` (32KB < 300KB); SVG không raster/URL ngoài, màu chỉ từ primitive `tokens.css`; `src/lib/brand.ts` (đường dẫn/kích thước/màu), `layout.tsx` gắn icons + OG/Twitter mặc định, `src/app/manifest.ts` (192/512 any + maskable), bỏ `src/app/icon.svg` cũ, `/lab` mục 09; `tests/unit/brand.test.ts` (11 test) | P1-01, P1-02 |
| P1-05 ✅ | Hồ sơ linh vật Matchi: pose gốc, 8 biểu cảm, 6 scene (hero-peek, search-empty, lost-404, letter-newsletter, spilled-tea-500, sleep-footer) | brand | editorial | SVG gốc + bảng usage; đúng luật "không vào thân bài" — **Done 22/12/2026**: `scripts/build-mascot-assets.mjs` (`pnpm mascot:build`, dùng `sharp` sẵn có, glyph `@` từ `public/brand/app-icon.svg`) sinh `public/mascot/` gồm `matchi-character-sheet.svg` 960×600, 8 `matchi-exp-*.svg` 512×560, 6 `matchi-scene-*.svg` 480×360, spot `matchi-spot-{whisk,leaf,sip}.svg` + `matchi-face.svg`, PNG `matchi-face-512/1024.png`; SVG không raster/`<text>`/URL ngoài/script, màu chỉ từ primitive `tokens.css`; `src/lib/mascot.ts` (đường dẫn/kích thước/alt/usage + `MASCOT_RULES` §8.4); `/lab` mục 10 trưng bày; `tests/unit/mascot.test.ts` (7 test) | P1-01 |
| P1-06 ✅ | Core UI kit: Button, IconButton, Link, Tag, Stamp, Input, Textarea, Select, Checkbox, Radio, Dialog, Sheet, Dropdown, Tabs, Toast, Tooltip, Skeleton, EmptyState | frontend | brand | Mọi state (default/hover/active/focus/disabled/error/loading); keyboard; Radix primitives — **Done 22/12/2026**: `src/components/ui/` (19 module + barrel `index.ts`), `radix-ui` 1.9.1 cho Checkbox/Radio/Dialog/Sheet/Dropdown/Tabs/Toast/Tooltip, Select dùng `<select>` native bọc token, form field dùng `useId` + `aria-describedby`/`aria-invalid`, Button render server được; `src/styles/ui.css` + token inverse `--color-inverse-surface`/`--color-on-inverse` (thêm vào `CONTRAST_CHECKS`); `/lab` mục 11; `tests/unit/ui-kit.test.tsx` (16 test, Vitest nhận `.tsx`) | P1-01, P1-02 |
| P1-07 ✅ | Editorial components: Masthead, Footer, ArticleCard (Feature/Sheet/Clipping/Note), TrendingList, SectionHeading, Breadcrumb, TOC, NewsletterForm, SearchDialog shell | frontend | brand | Responsive 360/768/1440; dark mode; dùng token — **Done 22/12/2026**: `src/components/editorial/` 9 component + barrel `index.ts` (thêm variant `ArticleCard` `rank`), `src/components/seo/json-ld.tsx`, `src/lib/site.ts` (nav/footer 3 nhóm/5 chuyên mục/colophon), `src/lib/date.ts` thêm `getCurrentDate`/`getCurrentSiteYear`, `src/styles/editorial.css`, token `--color-on-inverse-muted`/`--color-on-inverse-accent`/`--color-focus-on-inverse` + note `--color-note-surface`/`--color-on-note`/`--color-on-note-muted` (vào `CONTRAST_CHECKS`); Masthead sticky gọn khi cuộn, `<768px` Sheet toàn màn hình + search icon luôn hiện, tablet nav 4 mục, desktop đủ 5 mục, Quán đêm ghi `mn-theme` + `MutationObserver`; Footer nền tối dùng wordmark mực sáng + mép xé `--color-bg` + Matchi `sleep-footer`; `Breadcrumb` kèm JSON-LD; `Toc` sticky/accordion + IntersectionObserver; `NewsletterForm` double opt-in; `SearchDialog` ⌘K/Ctrl+K, Esc, trả focus, Enter chọn gợi ý / nút submit GET `/tim-kiem`; `/lab` mục 12 (tĩnh + tương tác); `tests/unit/editorial.test.tsx` (20 test) | P1-06 |
| P1-08 ✅ | Illustration kit cho 5 trụ cột: cover template + spot illustration + pattern | brand | — | 5 cover template dùng được với OG động; license tự tạo — **Done 22/12/2026**: `scripts/build-illustration-assets.mjs` (`pnpm illustrations:build`, dùng `sharp` sẵn có, glyph `@` từ `public/brand/app-icon.svg`) sinh `public/illustrations/`: 5 cover SVG 1600×900 (`cover-{matcha-cup,paper-collage,editorial-frame,pattern-motif,typographic-poster}.svg`) + 5 PNG OG tĩnh 1200×630 (`*-og.png`, ≤ 25KB mỗi file), 5 spot 320×320 (`spots/spot-{slug}.svg`), 5 pattern 160×160 (`patterns/pattern-{slug}.svg`) khớp 5 slug trụ cột; SVG không `<text>`/raster/script/href ngoài, màu chỉ từ primitive `tokens.css`, pattern-motif lặp bằng `<pattern>` nội bộ; `src/lib/illustrations.ts` (đường dẫn/kích thước/alt/usage, `ILLUSTRATION_SECTION_KITS`, `ILLUSTRATION_LICENSE` tác phẩm gốc + `ILLUSTRATION_RULES` §9); `/lab` mục 13 (`illustration-showcase.tsx`); `tests/unit/illustrations.test.ts` (6 test) | P1-01, P1-04 |
| P1-09 ✅ | `/lab` styleguide đầy đủ + visual QA checklist | frontend | qa, brand | `/lab` liệt kê token, component, mascot, motion; axe không lỗi serious; noindex — **Done 22/12/2026**: `/lab` đủ 15 mục có anchor `id` + mục lục nhanh (01–13 hiện có, thêm mục 14 "Chuyển động" `motion-showcase.tsx` + mục 15 "QA" `qa-showcase.tsx`); `src/lib/lab-qa.ts` (`LAB_SECTIONS` 15 mục khớp tiêu đề trang + `QA_CHECKLIST` 12 mục theo `docs/02` §13, nhãn Tự động/Thủ công/Tự động + thủ công kèm bằng chứng); `MOTION_TOKENS` trong `src/lib/design-tokens.ts` khớp `tokens.css` (`--duration-fast/base/slow/ambient`, `--ease-standard/gentle`); `src/styles/lab.css` chỉ dùng `var(--duration-*)`/`var(--ease-*)`, tắt animation/transition khi `prefers-reduced-motion: reduce`; `scripts/audit-a11y.mjs` (`pnpm audit:a11y`, `axe-core` 4.14 + `jsdom` 31 chạy trên `.next/server/app/lab.html`, fail nếu lỗi serious/critical hoặc sai `noindex, nofollow`/`main`/`h1`) thêm vào CI sau Build; `/lab` vẫn `noindex, nofollow`; `tests/unit/lab-qa.test.ts` (4 test) | P1-03..08 |

**Gate 1:** `/lab` là "nguồn thẩm mỹ" duy nhất; brand + orchestrator duyệt; không còn màu/font/shadow hard-code ngoài token.

---

### Phase 2 — Public Site & SEO Core

| ID | Task | Owner | Support | Đầu ra / Acceptance | Phụ thuộc |
|---|---|---|---|---|---|
| P2-01 ✅ | Schema Phase 2: `profiles, posts, categories, tags, post_tags, media, post_revisions, seo_redirects, site_settings` + migration + RLS baseline + index | backend | — | Migration sạch; rollback được; seed tối thiểu — **Done 21/12/2026**: thêm `audit_logs`; migration `0001_fantastic_blob.sql` (7 enum, 10 bảng, FK, CHECK slug/quality/published/singleton, generated `search_document` + GIN, trigram GIN, index trending/scheduled) + `0002_rls_and_triggers.sql` (RLS bật 10/10 bảng, policy SELECT công khai, trigger `handle_new_user`/`updated_at`, FK `profiles→auth.users` & `avatar_media_id→media`); đã áp dụng trên Supabase Cloud (3 migration) và seed `site_settings` idempotent | P0-04 |
| P2-02 ✅ | Seed 12–20 bài mẫu (đủ 5 trụ cột, 3 định dạng), tác giả, category, tag, ảnh placeholder tự tạo | editorial | backend, brand | Seed idempotent; nội dung đánh dấu rõ là mẫu; không bịa nguồn — **Done 22/12/2026**: `src/content/seed/` gồm 15 bài mẫu tiếng Việt (3 bài/trụ cột, đủ 6 `article_type`: news 2, explainer 4, feature 2, opinion 3, radar 1, evergreen 3), 3 tác giả mẫu (`bien-tap` role editor, `tac-gia-a/b` role author; `auth.users` email `@matchanews.example`, không mật khẩu), 5 category khớp `SITE_SECTIONS` + mô tả/SEO riêng, 13 tag có mô tả (2 tag cố ý mỏng: `nhat-ky` 1 bài, `xu-huong` 2 bài để minh hoạ noindex), 10 media (5 cover SVG + 5 OG PNG của P1-08); builder thuần `src/content/seed/build.ts` gắn `[Bài mẫu]` vào title, tiền tố dek/excerpt/SEO title/SEO description + callout cảnh báo đầu mọi thân bài, `noindex=true`, `isTrendEligible=false`, `sources=[]`, `faq=[]`, không `[CẦN KIỂM CHỨNG]`; `src/db/seed.ts` upsert idempotent theo unique key (`auth.users.id`, `profiles.id`, `media.storage_path`, `categories.slug`, `tags.slug`, `posts.slug`) + đồng bộ `post_tags` + 1 `post_revisions`/bài; đã chạy `pnpm db:seed` 2 lần trên Supabase Cloud: 15 posts, 10 media, 5 categories, 13 tags, 47 post_tags, 15 revisions, giữ nguyên `site_settings` id=1; `tests/unit/seed-content.test.ts` (6 test) + đổi import trong `src/lib/editor/*` sang đường dẫn tương đối để Node 24 chạy seed trực tiếp | P2-01, P1-08 |
| P2-03 ✅ | Renderer: Tiptap JSON → HTML an toàn (allowlist), trích TOC, reading time, excerpt, text search | backend | frontend | Unit test XSS (script, onerror, iframe lạ, javascript: URL) đều bị chặn — **Done 22/12/2026**: `src/lib/editor/{types,url,schema,render,extract,compile}.ts` + `src/lib/search/normalize.ts`; Zod + allowlist node/mark/attr, giới hạn độ sâu/node/chữ; renderer tự dựng HTML có escape (không nối chuỗi HTML thô), TOC id trùng render, reading time, excerpt, search text bỏ dấu; `compileTiptapContent()` là đầu vào duy nhất phía server; test XSS/validation/extract/render + normalize (148 test pass) | P2-01 |
| P2-04 ✅ | Trang chủ: feature, "Đang được nhắc nhiều" (fallback biên tập), bài mới, chủ đề, Matcha chọn, newsletter | frontend | editorial | ISR; đúng art direction; LCP ảnh hero được tối ưu — **Done 23/12/2026**: route `/` ISR `revalidate=300` + tag cache `home`/`posts`/`trending` (`src/app/page.tsx`, `src/features/home/queries.ts`); model thuần `src/features/home/model.ts` chọn hero theo `featuredRank` (fallback bài mới nhất), "Matcha chọn" tối đa 2 note, "Bài mới" 4 sheet không trùng, rail trending fallback biên tập top 5 cho 3 khung 24h/7d/30d; query chỉ `published`/`public`/`published_at <= now()`, thiếu env/DB → empty state an toàn (build staging không có DB env vẫn xanh); view `src/features/home/home-page.tsx` theo art direction §12: lưới 12 cột feature 7 cột (`ArticleCard` `featureLayout="stacked"`, ảnh `priority` + `fetchPriority="high"` + preload) | cột 5 Matchi `hero-peek` + Matcha chọn + top 3, mobile một cột; section "Đang được nhắc nhiều" ghi rõ "Biên tập chọn" khi fallback, "Bài mới", 5 chủ đề, newsletter, Footer; metadata thương hiệu + tagline, canonical `/`; JSON-LD `Organization` + `WebSite` + `SearchAction` + `WebPage`/`CollectionPage` + `ItemList` (`src/features/seo/home-jsonld.ts`), không đánh dấu `Article`; `parseDateOrNull` trong `src/lib/date.ts`; `pnpm audit:a11y` mở rộng kiểm `/lab` + `/` (axe + cấu trúc + JSON-LD); test `tests/unit/homepage.test.tsx` (16) + `tests/unit/homepage-queries.test.ts` (1) | P1-07, P2-01, P2-02 |
| P2-05 ✅ | Trang bài viết: prose, drop cap, TOC sticky, progress, share, copy link, lưu local, nguồn, cập nhật, tác giả, bài liên quan | frontend | backend | Đọc mượt 360–1440; keyboard; không layout shift — **Done 24/12/2026**: route `/bai-viet/[slug]` SSG 15 bài published (`generateStaticParams`) + ISR `revalidate=300` + tag cache `post:{id}`/`posts`/`sitemap`; `generateMetadata` title/description/canonical/OG/robots (`noindex, follow` cho bài mẫu/noindex, `noindex, nofollow` ngoài production); `src/features/article/` (`model.ts` render lại HTML từ `contentJson` qua renderer P2-03, `dropCap` chỉ với paragraph mở đầu bằng chữ cái, related 3 bài ưu tiên cùng category/tag, ngày `Asia/Ho_Chi_Minh`; `queries.ts` tuần tự tag/related tránh pipeline pooler, thiếu env/DB → `notFound`); `src/components/article/` 11 component (ArticleHeader, ReadingProgress `aria-hidden`, Prose max 68ch Newsreader, PullQuote, Sidenote, Figure có alt/credit, SourceList, AuthorCard, RelatedPosts, ShareBar copy/native/Facebook/X/LinkedIn không SDK, SaveButton localStorage); lưới 12 cột desktop ray trái share/lưu/folio + nội dung 7 + TOC sticky ray phải, mobile/tablet một cột TOC accordion + share bar đáy; `Toc` thêm `variant`; JSON-LD `NewsArticle` (news)/`BlogPosting` + `Person`/`ImageObject`/`BreadcrumbList`/`Organization`, `FAQPage` chỉ khi có FAQ thật; `pnpm audit:a11y` quét thêm `.next/server/app/bai-viet/**/*.html`; `src/db/index.ts` pooler `max_pipeline:1`, `max:5`; tests `article.test.tsx` + `article-queries.test.ts` | P2-03, P1-07 |
| P2-06 ✅ | Trang chủ đề, tag, tác giả + phân trang; luật index (category: cần mô tả + ≥ 2 bài; tag: cần mô tả + ≥ 3 bài; thiếu → noindex, follow) | frontend | seo, backend | Canonical đúng; phân trang self-canonical; breadcrumb — **Done 24/12/2026**: 3 route `/chu-de/[slug]`, `/tag/[slug]`, `/tac-gia/[slug]` SSG + ISR `revalidate=300`, tag cache `category:{slug}`/`tag:{slug}`/`author:{slug}` + `posts`/`sitemap`, `generateMetadata` canonical self (kèm `?page=N` khi trang > 1, trang 1 không `page`) + OG/Twitter + robots; `src/proxy.ts` rewrite nội bộ `?page=N` (N ≥ 2) sang route `/…/trang/[page]` on-demand ISR giữ nguyên URL/canonical, `?page=1`/không hợp lệ giữ trang 1, vượt trang cuối kẹp về trang cuối; `src/features/taxonomy/` (`model.ts` thuần lọc `published`/`public`/`published_at <= now`, dedupe, mới nhất trước, 10 bài/trang, indexability dùng chung `src/features/seo/indexability.ts`, chuẩn hoá social/avatar; `queries.ts` Drizzle tuần tự + `React.cache` + `unstable_cache`, thiếu env/DB trả `null`/`[]`, chỉ log tên lỗi; `metadata.ts`; `taxonomy-page.tsx` server: Breadcrumb `includeJsonLd={false}`, đúng 1 `<h1>`, lưới `ArticleCard` `sheet`, `Pagination` `aria-current="page"` không infinite scroll, `EmptyState` Matchi `search-empty`, hồ sơ tác giả avatar/bio/lĩnh vực/social thật fallback mặt Matchi, newsletter `#ban-tin`, Footer); JSON-LD `src/features/seo/taxonomy-jsonld.ts` (`CollectionPage`+`ItemList`+`BreadcrumbList` cho category/tag đủ điều kiện, tag mỏng không schema; `ProfilePage`+`Person` name/image/description/sameAs/knowsAbout + `BreadcrumbList` cho author đủ điều kiện; bỏ field rỗng, URL tuyệt đối, `Person @id` khớp bài viết); non-production luôn `noindex, nofollow`; `pnpm audit:a11y` quét thêm `.next/server/app/{chu-de,tag,tac-gia}/**/*.html` (nhận robots index đầy đủ `max-image-preview`); tests `taxonomy.test.tsx` (29) + `taxonomy-queries.test.ts` (1) | P2-04 |
| P2-07 ✅ | Search: API + trang `/tim-kiem` + dialog ⌘K; không dấu vẫn ra kết quả | backend | frontend | Test "matcha"/"machta"? (typo nhẹ), "cong nghe" → "công nghệ"; debounce; cache | P2-01, P1-06 | Done 24/12/2026: API `GET /api/search` (Zod strict, response `{ items, nextCursor, total }`, cursor base64url `v1:<offset>`, rate limit 30 req/phút/IP hash + `Retry-After`, cache `s-maxage=60`, lỗi `{ error: { code, message } }` không lộ stack/DB), trang `/tim-kiem` dynamic SSR form GET, kết quả `ArticleCard sheet`, phân trang cursor, `EmptyState` Matchi, metadata self-canonical + OG/Twitter + `noindex, follow` production (`noindex, nofollow` nơi khác), không JSON-LD; dialog ⌘K lazy-load `next/dynamic`, debounce 200ms + abort, gợi ý trending, ↑/↓/Enter, `role="status" aria-live="polite"`; model chuẩn hoá không dấu + typo nhẹ, query 2 pha FTS + trigram, cache 60s tag `posts`, fallback rỗng an toàn; tests `search.test.tsx` (15) + `search-dialog.dom.test.tsx` (5) + `search-route.test.tsx` (2), `pnpm check`/`pnpm build`/`pnpm audit:a11y` xanh |
| P2-08 ✅ | Trending shell: `/xu-huong` (24h/7d/30d) + rail trang chủ dùng dữ liệu biên tập/fallback; API sẵn sàng cho P4 | backend | frontend | UI đủ 3 tab; empty state có Matchi; chưa cần thuật toán thật | P2-04, P2-01 — **Done 24/12/2026**: route `src/app/xu-huong/page.tsx` ISR `revalidate=600` + `generateMetadata`; `src/features/trending/` (`types.ts` DTO + `TrendingSnapshotSet` khớp `trending_snapshots` P4; `snapshot-source.ts` `loadTrendingSnapshots()` trả rỗng có chủ đích; `model.ts` thuần lọc `published`/`public`/`published_at <= now()`, snapshot mới nhất mỗi khung chỉ nhận bài `isTrendEligible` + `views >= 20`, cần ≥ 3 bài đạt ngưỡng nếu không fallback `editorialRank` tối đa 10 cho cả 3 khung, delta so batch trước hoặc `"new"` cho bài publish trong 48h, tách "Biên tập chọn" và loại bài đã nằm trong bảng thật, `createEmptyTrendingPageData`; `queries.ts` Drizzle join + `unstable_cache` tag `trending`/`posts` 600s, lỗi DB/snapshot → fallback rỗng/an toàn chỉ log tên lỗi; `metadata.ts` title "Đang được nhắc nhiều"/description 146 ký tự/canonical self/OG-Twitter 1200×630/robots index chỉ production; `trending-page.tsx` server view 12 cột 8 danh sách + 4 sticky giải thích "Bảng này được tính thế nào?", 1 `<h1>`, breadcrumb, `TrendingList` 3 tab 24 giờ/7 ngày/30 ngày, ghi chú fallback `role="note"`, tách "Biên tập chọn", `EmptyState` Matchi `search-empty`, newsletter `#ban-tin`, Footer, `JsonLd` chỉ khi có graph); JSON-LD `src/features/seo/trending-jsonld.ts` (`CollectionPage`+`ItemList` `ItemListOrderDescending`+`BreadcrumbList`, không `Article`, `null` khi rỗng); rail trang chủ P2-04 nối `trendingSnapshots` tuỳ chọn + `isTrendEligible`/`delta` (fallback top 5 giữ nguyên); `TrendingList` empty description theo ngữ cảnh; `scripts/audit-a11y.mjs` thêm nhóm `/xu-huong`; tests `trending.test.tsx` (18) + `trending-queries.test.ts` (4), `pnpm check` 412 test / `pnpm build` / `pnpm audit:a11y` đều xanh; runtime `next start`: `/xu-huong` 200, đủ 3 tab + fallback note + `CollectionPage`/`ItemList`, robots local `noindex, nofollow` |
| P2-09 ✅ | Trang tĩnh: Giới thiệu, Nguyên tắc biên tập, Liên hệ, Bản tin, 404, 500 | frontend | editorial | Nội dung có thể cập nhật từ DB/markdown nội bộ; 404 có Matchi — **Done 25/12/2026**: nội dung 4 trang trong module nội bộ `src/content/pages/` (`types.ts` + 4 file trang + `index.ts`; `StaticPageContent` tiếng Việt có dấu, `metaTitle` + `" | Matcha @ News"` ≤ 65 ký tự, description 120–160, đoạn mở đầu 40–60 từ, `updatedAt` ISO `+07:00`, anchor section kebab-case duy nhất, giới thiệu đủ 5 trụ cột, nguyên tắc biên tập nêu chính sách AI/tự động/sửa sai/tài trợ-affiliate/quyền riêng tư/nguồn, bản tin nêu double opt-in, không bịa email/nguồn, không hứa top 1); 4 route ISR `revalidate = 3600` `src/app/{gioi-thieu,nguyen-tac-bien-tap,lien-he,ban-tin}/page.tsx` có `generateMetadata` theo `siteIsIndexable()`, `/lien-he` async gọi loader; `src/features/static-pages/` (`model.ts` thuần `buildStaticPageData` + `normalizeContactEmail`/`resolveContactEmail`, trang liên quan trừ chính mình; `queries.ts` đọc `site_settings.contactEmail` id=1 qua Drizzle + `unstable_cache` 3600s tag `site-settings`/`pages`, fallback env `CONTACT_INBOX_EMAIL`, lỗi DB/thiếu env chỉ log tên lỗi → fallback an toàn; `metadata.ts` canonical self/OG-Twitter 1200×630 `BRAND_ASSETS.ogLogo`/robots; `static-page-view.tsx` server view 1 `<h1>` + `main#main-content` + breadcrumb `includeJsonLd={false}` + section anchor + "Trang liên quan" + newsletter `#ban-tin` + Footer; `error-panel.tsx` panel 500 dùng chung); JSON-LD `src/features/seo/static-page-jsonld.ts` (`AboutPage`/`ContactPage`/`WebPage` theo trang + `Organization`/`WebSite`+`SearchAction`/`BreadcrumbList`, `Organization.contactPoint` chỉ khi email hợp lệ, không `Article`, không field rỗng; export `STATIC_PAGE_SCHEMA_TYPES`/`STATIC_PAGE_PATHS` cho P2-10); `/lien-he` chưa có email hiển thị minh bạch "Hộp thư chung đang được hoàn thiện" + link nội bộ, không bịa `mailto`/không form giả; `src/app/not-found.tsx` server component + metadata riêng (`title: "Không tìm thấy trang"`, robots theo môi trường), scene Matchi `lost-404` đúng alt, 1 `<h1>`, CTA về trang chủ/tìm kiếm/link nhanh, không JSON-LD; `src/app/error.tsx` + `src/app/global-error.tsx` client boundary chỉ dùng `reset`, không đọc `error.message`/stack, scene `spilled-tea-500` + "Thử lại" (global tự dựng `<html lang="vi">` + `globals.css`); `scripts/audit-a11y.mjs` thêm 4 trang tĩnh + `_not-found.html` (meta robots trùng của Next vẫn toàn bộ `noindex`, scene 404 alt/kích thước, CTA); tests `tests/unit/static-pages.test.tsx` (27) + `tests/unit/static-pages-queries.test.ts` (6); `pnpm check` (37 file / 445 test), `pnpm build`, `pnpm audit:a11y` xanh; runtime `next start`: 4 route 200 + JSON-LD đúng + `noindex, nofollow` local, `/lien-he` minh bạch chưa có hộp thư, route lạ 404 có Matchi + metadata riêng; để P2-10 tiếp `/sitemaps/pages.xml` | P1-05, P1-07 |
| P2-10 ✅ | SEO core: metadata, canonical, robots, `@graph` JSON-LD, sitemap index (pages/posts/categories/authors/news), News sitemap, RSS, JSON Feed, `llms.txt` | seo | backend | Tất cả bài publish có mặt; bài draft/private không lọt; schema validate — **Done 25/12/2026**: builder thuần `src/lib/seo/` (`url.ts` `normalizeSiteOrigin`/`absoluteSeoUrl`; `xml.ts` escape/sanitize ký tự C0 + CDATA tách `]]>`; `sitemap.ts` urlset/sitemapindex/News namespace `http://www.google.com/schemas/sitemap-news/0.9`, giới hạn 50.000 URL & News 1.000 URL/48h, `lastmod` ISO `+07:00`; `feeds.ts` RSS 2.0 `<atom:link rel="self">`/`content:encoded` CDATA/RFC 822 + JSON Feed 1.1 cùng dữ liệu; `robots.ts` production allow + disallow `/studio`, `/studio/`, `/api/`, `/tim-kiem`, `/dang-nhap`, `/dang-ky`, `/lab`, khai báo AI search crawler (`OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`, `Googlebot`, `Bingbot`) tách training crawler (`GPTBot`, `Google-Extended`, `CCBot`, `Bytespider`) + `sitemap`/`host`, non-production `disallow: "/"`; `response.ts` content-type) + model `src/features/seo/` (`sitemap-model.ts`: pages 6 URL = 2 route lõi `/`, `/xu-huong` không lastmod + 4 trang tĩnh theo `STATIC_PAGES.updatedAt`; posts `lastmod = content_updated_at` fallback `published_at`; categories/authors chỉ mục qua `evaluateCategoryIndexability`/`evaluateAuthorIndexability`; news chỉ `articleType ∈ {news, radar, explainer}` + `isEvergreen = false` + 48 giờ; `feed-model.ts` render lại full content từ `contentJson` qua renderer P2-03, summary fallback `excerpt → dek`, 50 bài mới nhất; `llms-model.ts` tóm tắt + trụ cột + bài tiêu biểu theo `editorialRank`; `site-graph.ts` node `Organization`/`WebSite`+`SearchAction` `@id` ổn định dùng chung taxonomy/trending; `queries.ts` Drizzle tuần tự + `unstable_cache` 300s tag `sitemap`/`posts` (feed `feed`/`posts`, llms 3600s `llms`/`posts`/`pages`), chỉ `published`/`public`/`published_at <= now()`, sitemap posts/news loại `noindex`, thiếu env/DB → rỗng an toàn chỉ log tên lỗi; `revalidate.ts` `revalidateAfterPostChange` gọi `revalidateTag(..., { expire: 0 })` cho `posts`/`sitemap`/`feed`/`home`/`trending`/`post:{id}` + `revalidatePath('/bai-viet/{slug}', '/', '/xu-huong')`); route `src/app/sitemap.xml/route.ts` (sitemap index 5 con), `src/app/sitemaps/[name]/route.ts` (allowlist 5 tên cố định `dynamicParams = false`, tên khác 404 noindex), `src/app/news-sitemap.xml/route.ts` (alias cùng nội dung), `src/app/rss.xml/route.ts`, `src/app/feed.json/route.ts`, `src/app/llms.txt/route.ts` (ISR 300s/llms 3600s, `Content-Type` đúng); `src/app/robots.ts` dùng `buildRobotsConfig`; `src/app/layout.tsx` gắn autodiscovery RSS + JSON Feed (`rel="alternate"`) trên mọi trang; `scripts/audit-a11y.mjs` kiểm tra autodiscovery trên mọi trang; RSS/JSON Feed/llms lấy published public mới nhất kể cả bài mẫu `noindex` (chỉ sitemap posts/news loại `noindex` theo docs/04); tests `seo-core.test.ts` (21) + `seo-queries.test.ts` (11) + `seo-routes.test.ts` (15); `pnpm check` (40 file / 492 test), `pnpm build`, `pnpm audit:a11y` xanh; runtime `next start` non-production: `/robots.txt` `Disallow: /`; `/sitemap.xml` đủ 5 con; `/sitemaps/pages.xml` 6 URL; posts/news rỗng (15 bài mẫu `noindex` + ngoài 48h) đúng luật; categories 5, authors 3; `/rss.xml` 15 item, `/feed.json` 15 item, `/llms.txt` đủ nội dung; `/sitemaps/secret.xml` 404 noindex | P2-01, P2-05 |
| P2-11 ✅ | OG image động (next/og) theo template bài/chủ đề/tác giả + fallback tĩnh + cache immutable | seo | frontend, brand | 1200×630; < 300KB; tiếng Việt hiển thị đúng; cache header đúng — **Done 25/12/2026**: route `GET /api/og/[kind]/[slug]?v=` (`kind` = `bai-viet`/`chu-de`/`tac-gia`, `runtime = "nodejs"`, `dynamic = "force-dynamic"`) đọc subject tối thiểu từ DB bằng Drizzle tuần tự (`queries.ts`: bài chỉ `published`/`public`/`published_at <= now()`, category theo slug, author role `author/editor/admin`, slug sai không chạm DB, lỗi chỉ log tên lỗi → `null`); `src/features/og/` (`types.ts`, `model.ts`: `fitOgTitle` tự co 70→42 tối đa 4 dòng (3 dòng khi có dek) + ellipsis, `fitOgDek` 2 dòng, `normalizeOgText` NFC, `splitOgGraphemes`/`wrapOgText`/`estimateOgTextWidth` giữ nguyên dấu tiếng Việt (test chuỗi bắt buộc "Trí tuệ nhân tạo và tương lai của báo chí Việt Nam"), version bài = `posts.content_version` clamp ≥ 1, category/author = hash FNV-1a 8 hex theo nội dung, `parseOgVersion` `/^[0-9a-z]{1,24}$/`, `buildOgArticleModel`/`buildOgCategoryModel`/`buildOgAuthorModel`; `metadata.ts`: `buildArticleOgImageUrl`/`buildArticleOgImageMeta`, `buildTaxonomyOgImageUrl`/`buildTaxonomyOgImageMeta` (category/author dùng ảnh động kèm `?v=`, tag giữ ảnh tĩnh `ogLogo`), width 1200/height 630/alt/type `image/png`; `assets.ts` + `src/assets/fonts/` 3 font TTF tĩnh (Fraunces SemiBold, Be Vietnam Pro SemiBold/Regular + license OFL + README), không thêm dependency ngoài `next/og`; `render.tsx`: `buildOgElement` nền giấy + grain nhẹ deterministic + vạch persimmon + kicker + stamp "Ủ CHẬM" + tiêu đề Fraunces từng dòng + dek + wordmark + byline/ngày dd/MM/yyyy + watermark spot theo trụ cột hoặc mặt Matchi, `renderOgImage` gọi `ImageResponse` + `readPngSize`; `handler.ts`: version khớp → PNG động `Cache-Control: public, max-age=31536000, immutable`, thiếu/sai version/kind/slug lạ/không tìm thấy/render lỗi/timeout 8s/quá 300KB → PNG tĩnh `og-logo-1200x630.png` 1200×630 với `Cache-Control: public, max-age=300`, header `X-OG-Source: dynamic|fallback` + `X-OG-Reason`; `next.config.ts` `outputFileTracingIncludes` `/api/og/**/*` (font, wordmark, fallback, mặt Matchi, spots); `ArticleRecord`/`ArticleDetail` thêm `contentVersion` (`article/queries.ts` select `posts.contentVersion`, `article/model.ts` clamp ≥ 1); `src/app/bai-viet/[slug]/page.tsx` + `src/features/taxonomy/metadata.ts` dùng OG động, giữ canonical/robots/Twitter `summary_large_image`; `scripts/audit-a11y.mjs` kiểm thêm `og:image`, `og:image:width=1200`, `og:image:height=630`, `og:image:alt`, `twitter:card=summary_large_image`, `twitter:image` mọi trang; tests `tests/unit/og.test.tsx` (21: model/version/metadata/element/render thật 3 template PNG 1200×630 < 300KB/handler fallback + timeout + oversize/route source guard) + `tests/unit/og-queries.test.ts` (2); `pnpm check` 42 file / 515 test, `pnpm build`, `pnpm audit:a11y` xanh; runtime `next start`: 3 loại route 200 `image/png` 1200×630 58–68KB cache immutable `X-OG-Source: dynamic` (tiếng Việt đủ dấu), `?v=` cũ/thiếu, slug lạ, kind sai → fallback 32KB cache 300s `X-OG-Reason` đúng; metadata HTML trang bài viết/category/author trỏ `/api/og/...?v=`, tag + trang chủ giữ ảnh tĩnh | P1-04, P1-08, P2-10 |
| P2-12 ✅ | Tối ưu hiệu năng & a11y: font subset/preload, ảnh AVIF/WebP, texture nhẹ, skip link, focus, reduced motion | frontend | qa | Đạt ngân sách CWV/JS ở `03-ARCHITECTURE.md`; axe không lỗi serious — **Done 26/12/2026**: tách `siteIsIndexable`/`siteRobots` sang `src/lib/site-indexing.ts` để `src/lib/site.ts` chỉ còn hằng số thuần + `import type` (không kéo zod vào client); bỏ toàn bộ import barrel `@/components/ui`/`@/components/editorial` trong `src/` (import module con trực tiếp); tách menu di động Radix Sheet thành `src/components/editorial/mobile-menu.tsx` lazy-load bằng `next/dynamic` `ssr:false` trong `Masthead` (chỉ mount khi bấm "Mở menu"), `SearchDialog` vẫn lazy; `src/app/error.tsx` bỏ Masthead/Footer (header/footer tối giản) để không kéo chunk nặng vào mọi route, giữ `main#main-content`; skip link `#main-content` thêm cho `global-error.tsx` và check `skip-link` trong `audit:a11y`; grain `--z-grain: 10` (dưới dialog/toast/tooltip) + `numOctaves='1'`; bỏ weight 700 của Be Vietnam Pro; `next.config.ts` `images.formats = ["image/avif","image/webp"]`; `scripts/audit-perf.mjs` + `pnpm audit:perf` (đo HTML build: JS bỏ `noModule` polyfill — gzip/brotli, CSS gzip, font preload woff2, ảnh hero, third-party; enforce CSS ≤ 50KB, font ≤ 150KB, hero ≤ 250KB, third-party ≤ 2, JS trang bài/trang chủ ≤ 200KB gzip) gắn CI sau `audit:a11y`; đo thực tế: framework/Next+React ~134.5KB gzip trước code ứng dụng, trang chủ 187.1KB gzip / 161.3KB br, trang bài 183.9KB gzip / 158.3KB br, taxonomy/tĩnh 181.3KB gzip, 404 171.1KB gzip; CSS 15.3KB gzip, font preload 4 file 115.3KB, hero SVG 7.9–8.7KB, third-party 0 → ban đầu vượt ngân sách 120/160KB do sàn framework; **chủ dự án chốt 26/12/2026 nâng ngân sách JS lên ≤ 200KB gzip cho cả trang bài và trang chủ** (framework ~135–140KB + app ≤ 60KB), đo hiện tại đạt (dư 12.9–16.1KB), `audit:perf` chặn CI nếu vượt; `axe` 0 lỗi serious/critical trên toàn bộ HTML build; test `tests/unit/perf-budget.test.ts` + cập nhật `editorial`/`typography`/`texture` tests | P2-04..09 |

**Gate 2:** public site đầy đủ; mọi bài mẫu có metadata/JSON-LD/OG/sitemap/RSS; tìm kiếm không dấu hoạt động; Lighthouse mobile đạt ngưỡng; sẵn sàng đấu nối Studio.

---

### Phase 3 — Studio & Publishing

| ID | Task | Owner | Support | Đầu ra / Acceptance | Phụ thuộc |
|---|---|---|---|---|---|
| P3-01 | Auth: magic link/OTP + Google; `profiles`, role `reader/contributor/author/editor/admin`; route guard; trang đăng nhập/đăng ký noindex | backend | frontend | E2E đăng nhập; không có route studio nào lọt khi chưa đăng nhập; không tự nâng quyền | P2-01 |
| P3-02 | Studio shell: layout, sidebar, dashboard theo vai trò, thông báo | frontend | backend | Editor thấy đủ; contributor chỉ thấy mục được phép | P3-01, P1-06 |
| P3-03 | Danh sách bài: filter theo status/category/author, tìm kiếm, phân trang, tạo bài mới | frontend | backend | URL state rõ ràng; không N+1 query | P3-02 |
| P3-04 | Tiptap editor: heading, list, link, ảnh, quote, callout, code block, embed allowlist (YouTube/Vimeo privacy), table; autosave; preview | frontend | backend | Autosave debounce; không mất nội dung; paste sạch; ảnh từ media library | P3-02, P2-03 |
| P3-05 | Media library: upload (giới hạn MIME/size), re-encode, alt/caption/credit bắt buộc khi chèn, thư viện chọn ảnh, chặn xoá ảnh đang dùng | backend | frontend | Upload ảnh 10MB bị từ chối đúng thông báo; SVG bị chặn; ảnh tự tối ưu | P3-01 |
| P3-06 | SEO panel: title/meta/slug/canonical/OG preview, checklist, điểm sẵn sàng, đổi slug tự sinh redirect 301, schedule, noindex | seo | frontend, backend | Checklist phản ánh đúng dữ liệu bài; preview giống kết quả tìm kiếm; không cho publish nếu thiếu trường bắt buộc | P2-10, P3-04 |
| P3-07 | Workflow: `draft → in_review → changes_requested → scheduled → published → archived`; revision; phản hồi biên tập; audit log | backend | frontend | Ma trận chuyển trạng thái hợp lệ; contributor không publish được; editor duyệt được | P3-04, P3-06 |
| P3-08 | Cộng tác viên: form gửi đơn, hàng chờ duyệt, cấp role; feature flag `contributions.mode` (`off / invite_only / apply`) | backend | frontend, editorial | Bật/tắt không cần deploy; chống spam/rate limit; email thông báo | P3-01, P3-07 |
| P3-09 | Publish hooks: revalidate tag/đường dẫn, IndexNow, RSS/sitemap refresh, cron đăng bài theo lịch + retry | backend | seo | Bài scheduled tự publish đúng giờ ± 5 phút; lỗi cron có log + retry; revalidate xác thực secret | P3-07, P2-10 |
| P3-10 | Newsletter: form + double opt-in + unsubscribe + Resend template + danh sách subscriber trong studio | backend | frontend | Không gửi khi chưa xác nhận; link huỷ hoạt động; rate limit; không lộ danh sách email | P3-01, P2-09 |
| P3-11 | Trang tài khoản: thông tin cá nhân, bio, link, đổi tên hiển thị; đổi slug author tạo redirect | frontend | backend | Tác giả sửa được hồ sơ; ảnh hưởng author page + `sameAs` | P3-01 |

**Gate 3:** luồng E2E "owner viết → preview → publish" và "contributor gửi → editor yêu cầu sửa → contributor sửa → editor publish" chạy; không có đường vòng publish; upload an toàn; newsletter hoạt động.

---

### Phase 4 — Trending & SEO Cockpit

| ID | Task | Owner | Support | Đầu ra / Acceptance | Phụ thuộc |
|---|---|---|---|---|---|
| P4-01 | Event API `/api/events`: `view`, `read_complete`, `share`, `newsletter_click`; dedupe, rate limit, bot filter, không lưu IP thô/PII | backend | seo | Spam 100 request cùng session chỉ tính 1; bot UA bị loại; payload sai bị từ chối | P2-05, P3-09 |
| P4-02 | Tổng hợp giờ/ngày: `post_stats_hourly`, `post_stats_daily`; rollup cron; retention (raw dedupe key TTL, aggregate giữ 13 tháng) | backend | — | Tổng khớp giữa hourly → daily; rollup idempotent; timezone rõ ràng | P4-01 |
| P4-03 | Scoring lib + cron: công thức trong `04-SEO-TRENDING.md`, percentile, recency decay, quality multiplier, cold-start fallback; lưu `trending_snapshots` | backend | seo, qa | Test vector cố định; kết quả tất định; top N ổn định giữa 2 lần chạy cùng dữ liệu | P4-02 |
| P4-04 | UI Trending: 3 khung thời gian, lý do xếp hạng, "Biên tập chọn" tách riêng, số liệu cập nhật lần cuối, `ItemList` JSON-LD | frontend | seo | Không nhảy thứ hạng liên tục; accessible; có empty/small-data state | P4-03, P2-08 |
| P4-05 | Search analytics: log truy vấn chuẩn hoá + zero-result, bảng xếp hạng từ khoá tìm kiếm nội bộ | backend | seo, frontend | Không lưu PII; hiển thị trong studio | P2-07 |
| P4-06 | Trend Radar: Google Trends RSS VN + GSC rising queries + internal search + chấm điểm cơ hội + tạo brief nháp; **không auto-publish** | seo | backend, editorial, frontend | Cron idempotent; brief có nguồn cần kiểm chứng; nút "tạo draft" chỉ tạo draft | P4-05, P3-07 |
| P4-07 | SEO Cockpit: GSC sync (query/page/country/device, 90 ngày), striking distance, CTR thấp, bài cũ cần refresh, IndexNow log, lỗi 404 | seo | backend, frontend | Sync incremental; cache; API lỗi không làm sập studio; số liệu khớp GSC | P3-09 |
| P4-08 | Analytics tổng hợp (Plausible/Umami) + sự kiện tuỳ chỉnh + tài liệu đo lường | frontend | seo | Không cookie xâm phạm; script tải trễ; không ảnh hưởng CWV | P2-12 |

**Gate 4:** trending minh bạch, chống spam, cập nhật theo giờ; Trend Radar tạo brief nháp có nguồn; SEO Cockpit hiển thị dữ liệu GSC thật; không có gì tự động publish.

---

### Phase 5 — QA, Launch & Growth

| ID | Task | Owner | Support | Đầu ra / Acceptance | Phụ thuộc |
|---|---|---|---|---|---|
| P5-01 | Unit + integration test cho module quan trọng: sanitizer, SEO builder, slug/redirect, scoring, permission matrix, newsletter | qa | tất cả | Coverage module quan trọng ≥ 80%; test chạy trong CI | P3, P4 |
| P5-02 | Playwright E2E: đọc bài, tìm kiếm, xu hướng, lưu bài, đăng nhập, viết/gửi duyệt/publish, newsletter, 404 (desktop + mobile) | qa | frontend | 100% critical journeys pass trên CI | P3, P4 |
| P5-03 | Accessibility audit: axe toàn site + kiểm tra bàn phím + trình đọc màn hình (VoiceOver/NVDA) + contrast + reduced motion | qa | frontend | 0 lỗi serious/critical; ghi chú các điểm chưa đạt | P2, P3, P4 |
| P5-04 | Performance audit: Lighthouse CI (home/article/category/trending, mobile), bundle analyzer, kiểm tra ảnh/font/third-party | qa | frontend | Đạt ngân sách; ghi lại baseline | P2-12 |
| P5-05 | Security review: headers/CSP, authz matrix, rate limit, upload, dependency audit, secret scan, backup/restore thử | backend | qa | 0 lỗ hổng critical/high; backup restore thử thành công | P3, P4 |
| P5-06 | SEO launch audit: crawl toàn site, rich results test, sitemap/RSS validator, kiểm tra canonical/noindex, GSC + Bing verify, submit sitemap, IndexNow key | seo | qa | Checklist SEO 100% pass; không có URL rác bị index | P2-10, P3-09 |
| P5-07 | Nội dung launch: 12–20 bài đã fact-check; 5 trang chủ đề có mô tả; Giới thiệu, Nguyên tắc biên tập, Chính sách bảo mật, Điều khoản, Liên hệ | editorial | orchestrator | Không còn `[CẦN KIỂM CHỨNG]`; mọi bài có nguồn/alt/credit | P2-02 |
| P5-08 | Monitoring & runbook: uptime, error tracking, alert cron fail, backup schedule, rollback, xử lý sự cố | backend | orchestrator | Runbook trong `docs/runbook.md`; alert gửi email chủ dự án | P3-09, P4 |
| P5-09 | Go/no-go review + launch | orchestrator | tất cả | Ký checklist launch; tag phiên bản; thông báo launch | P5-01..08 |

**Gate 5 (Launch Gate):** xem mục 6.

---

## 5. Ước lượng & mốc bàn giao

| Mốc | Nội dung bàn giao | Thời điểm gợi ý |
|---|---|---|
| **M0 — Blueprint** | Bộ tài liệu này + D1–D4 được chốt | Ngày 0 |
| **M1 — Nền móng** | Repo + CI + DB + token v0 | Sau 1–2 ngày |
| **M2 — Bộ nhận diện sống** | `/lab`, logo, Matchi, UI kit | Sau 3–5 ngày |
| **M3 — Bản xem trước công khai** | Public site + 12–20 bài mẫu + SEO core (chưa có studio) | Sau 7–11 ngày |
| **M4 — Studio hoàn chỉnh** | Viết, duyệt, lịch, media, newsletter, cộng tác viên | Sau 11–17 ngày |
| **M5 — Trending & SEO Cockpit** | Bảng xếp hạng thật + Trend Radar + GSC | Sau 14–22 ngày |
| **M6 — Launch** | QA, nội dung, GSC/Bing, go/no-go | Sau 16–26 ngày |

> Nếu muốn launch sớm để bắt đầu tích luỹ SEO: có thể tách **M3 + một phần P3** thành "Soft Launch" (chỉ chủ dự án viết), rồi bổ sung cộng tác viên/Trend Radar sau 2–3 tuần. Quyết định này sẽ được chốt cùng D2.

---

## 6. Acceptance criteria MVP (Launch Gate)

### Kỹ thuật & hiệu năng

- [ ] CI xanh: lint, typecheck, unit/integration, build, E2E critical paths.
- [ ] Không còn secret trong repo; preview/staging luôn `noindex`.
- [ ] Trang chủ, bài viết, chủ đề, tìm kiếm, xu hướng đạt ngân sách CWV/JS trong `03-ARCHITECTURE.md` (Lighthouse mobile Performance ≥ 90, A11y/Best Practices/SEO ≥ 95; CWV lab đạt ngưỡng).
- [ ] Không có lỗi console trên trang public; 404/500 đúng thiết kế.

### Thiết kế & trải nghiệm

- [ ] 100% trang public dùng token, không hard-code màu/font/shadow.
- [ ] Kiểm tra 360 / 768 / 1024 / 1440px; Chrome, Safari, Firefox, Edge; iOS Safari + Android Chrome.
- [ ] Dark mode "Quán đêm" đạt contrast; không nháy trắng khi tải.
- [ ] Bàn phím dùng được toàn bộ; focus rõ; skip link; dialog bẫy focus; `prefers-reduced-motion` tôn trọng.
- [ ] Matchi xuất hiện đúng chỗ, không che nội dung, không vào thân bài.

### SEO & Trending

- [ ] 100% bài publish có title, meta, canonical, OG, JSON-LD hợp lệ, trong sitemap + RSS.
- [ ] `/studio`, `/dang-nhap`, `/dang-ky`, `/tim-kiem`, preview: `noindex`. Tag/category mỏng: `noindex, follow`.
- [ ] Sitemap index + News sitemap + RSS + JSON Feed + `llms.txt` + robots.txt truy cập công khai, đúng nội dung.
- [ ] GSC + Bing Webmaster đã verify; sitemap đã submit; IndexNow key hoạt động.
- [ ] Trending 24h/7d/30d cập nhật theo giờ, có dedupe/bot filter, có giải thích; editorial picks tách riêng.
- [ ] Ít nhất 5 bài "pillar/explainer" và 12–20 bài launch đã qua checklist SEO + fact-check.

### Bảo mật & vận hành

- [ ] Ma trận phân quyền được test: reader/contributor/author/editor/admin; contributor không thể publish/sửa bài người khác/xem dữ liệu nhạy cảm.
- [ ] Rate limit hoạt động trên auth, search, newsletter, events, contributor form.
- [ ] Upload chặn file lạ, giới hạn dung lượng, re-encode ảnh; không cho SVG người dùng.
- [ ] Backup DB đã bật + đã thử restore; rollback deploy đã thử; cron fail có alert.
- [ ] Trang Chính sách bảo mật, Điều khoản, Nguyên tắc biên tập, Liên hệ đã public.

---

## 7. Rủi ro & giảm thiểu

| # | Rủi ro | Xác suất | Tác động | Giảm thiểu | Owner |
|---|---|---|---|---|---|
| R1 | "Siêu nghệ thuật" đội vốn thời gian, layout rối | Cao | Cao | Chốt token + component ở `/lab`; mỗi màn hình 1 điểm nhấn; review visual theo checklist | brand, orchestrator |
| R2 | Thiếu nội dung/ảnh chất lượng lúc launch | Cao | Cao | Seed + brief từ sớm; ảnh minh hoạ tự tạo theo template; chốt 12 bài tối thiểu | editorial |
| R3 | Hiệu ứng làm chậm trang, rớt CWV | Trung bình | Cao | Ngân sách hiệu năng trong CI; texture CSS/SVG nhẹ; hạn chế JS client; ảnh AVIF/WebP | frontend, qa |
| R4 | Kỳ vọng SEO "top 1" không đạt trong ngắn hạn | Cao | Trung bình | Đặt KPI theo leading indicators; minh bạch cách đo; không hứa hạng; kiên trì 3–6 tháng | seo, orchestrator |
| R5 | Cộng tác viên ngoài spam, nội dung kém, vi phạm bản quyền | Trung bình | Cao | Duyệt đơn + duyệt bài; giới hạn tần suất; checklist nguồn; có thể chuyển `invite_only` | editorial, backend |
| R6 | XSS qua editor/embed/upload | Thấp | Rất cao | Allowlist HTML/embed; sanitize server; chặn SVG; CSP; test XSS bắt buộc | backend |
| R7 | Google Search Console API lỗi/quota, làm sập studio | Trung bình | Trung bình | Cache + sync incremental; cockpit degrade riêng; không chặn publish | seo, backend |
| R8 | Trending bị spam view hoặc dữ liệu ít gây nhiễu | Trung bình | Trung bình | Dedupe/rate limit/bot filter; ngưỡng view tối thiểu; fallback biên tập; công thức đơn giản, test được | backend, qa |
| R9 | Cron đăng lịch/revalidate không chạy | Trung bình | Trung bình | Chọn nền tảng cron phù hợp gói; retry + alert; cơ chế fallback kiểm tra giờ publish khi request | backend |
| R10 | Chi phí dịch vụ vượt dự kiến | Thấp | Trung bình | Free tier/ISR/cache; theo dõi usage; danh sách dịch vụ tuỳ chọn có thể tắt | orchestrator |
| R11 | Lỗi hiển thị dấu tiếng Việt ở font/OG image | Trung bình | Trung bình | Chỉ dùng font đã kiểm tra Vietnamese subset; test ảnh OG với chuỗi dấu dài | brand, seo |
| R12 | Bản quyền ảnh/trích dẫn | Trung bình | Cao | Chỉ dùng ảnh tự tạo/có giấy phép; lưu credit; trích dẫn ngắn + link nguồn | editorial |

---

## 8. Launch checklist (rút gọn — bản đầy đủ ở `docs/runbook.md` khi triển khai)

**Hạ tầng**
- [ ] Domain + DNS + HTTPS + redirect `www`/non-`www` thống nhất.
- [ ] Biến môi trường production đủ; không có biến dev trong production.
- [ ] Cron (publish, trending, GSC sync) hoạt động; alert khi lỗi.
- [ ] Backup DB + thử restore; rollback deploy đã thử.
- [ ] Error monitoring + uptime check.

**SEO**
- [ ] `robots.txt` đúng; sitemap index + news sitemap + RSS + JSON Feed + `llms.txt` trả 200.
- [ ] GSC + Bing verify; submit sitemap; kiểm tra URL Inspection cho 3–5 bài chủ lực.
- [ ] Rich Results Test pass cho Article/NewsArticle, Breadcrumb, Organization, WebSite.
- [ ] OG image debugger (Facebook/Z) hiển thị đúng; Twitter Card validator.
- [ ] Không có trang mỏng/rác bị index; 404 trả đúng 404; slug cũ 301.
- [ ] IndexNow key file công khai; test ping thành công.

**Nội dung**
- [ ] 12–20 bài đã fact-check, đủ nguồn, alt text, credit ảnh.
- [ ] Giới thiệu, Nguyên tắc biên tập, Chính sách bảo mật, Điều khoản, Liên hệ.
- [ ] Author page đầy đủ bio + ảnh + link; Organization `sameAs`.
- [ ] Newsletter double opt-in được test thật; email không vào spam.

**Trải nghiệm**
- [ ] Kiểm tra thiết bị thật (iOS/Android), dark mode, reduced motion, keyboard, screen reader.
- [ ] Lighthouse CI đạt ngân sách; không lỗi console.
- [ ] 404/500/offline có Matchi và đường quay lại.

**Go/No-go**
- [ ] Không còn bug critical/high.
- [ ] Chủ dự án ký duyệt nội dung + thương hiệu.
- [ ] Có người trực theo dõi lỗi trong 48 giờ đầu sau launch.

---

## 9. Growth backlog (sau launch — chưa lên lịch)

| ID | Hạng mục | Giá trị | Ghi chú |
|---|---|---|---|
| G-01 | Bình luận (Giscus hoặc tự xây có kiểm duyệt) | Tăng tương tác, tín hiệu cộng đồng | Cân nhắc moderation + chống spam |
| G-02 | Bản tiếng Anh chọn lọc (`/en`) | Mở rộng khán giả, backlink quốc tế | Dùng `hreflang`, chỉ dịch bài chất lượng |
| G-03 | Newsletter nâng cao: archive công khai, segmentation, automation | Giữ chân, tăng quay lại | Tuân thủ consent |
| G-04 | Reading list đồng bộ tài khoản | Người đọc quay lại | Cần auth cho reader |
| G-05 | Series / collection / chuyên mục dài kỳ | Tăng chiều sâu, internal link | Schema `ItemList`/`CreativeWorkSeries` |
| G-06 | Audio đọc bài + podcast mini | Tiếp cận người nghe | Disclosure giọng AI, text alternative |
| G-07 | Nhắc làm mới nội dung theo chu kỳ (content decay) | Giữ thứ hạng | Dựa trên GSC + trend |
| G-08 | Thử nghiệm tiêu đề/OG (A/B có kiểm soát) | Tăng CTR | Không gây nhầm lẫn/clickbait |
| G-09 | Chương trình cộng tác viên có nhuận bút | Mở rộng sản lượng | Quy trình hợp đồng, biên tập |
| G-10 | Sự kiện/offline nhỏ "Đọc matcha cuối tuần" | Cộng đồng thương hiệu | Không ảnh hưởng roadmap kỹ thuật |

---

## 10. Nhật ký thay đổi kế hoạch

| Ngày | Thay đổi | Người cập nhật |
|---|---|---|
| 21/12/2026 | Tạo bản 0.1: định hướng, backlog 6 phase, ước lượng, rủi ro, launch checklist | orchestrator |
| 21/12/2026 | Bản 0.2: chốt D1–D4 (Next.js + Supabase + Vercel; `contributions.mode = apply`; tiếng Việt trước; placeholder domain), tạo ADR-0001..0004; đồng bộ luật index category/tag, mốc D4 = trước launch | orchestrator |
| 21/12/2026 | Bản 0.3: scaffold Phase 0 (P0-02..P0-07), ghi version thực tế vào ADR-0001, bổ sung ghi chú Tailwind/token v0; P0-03 và P0-04 còn một phần chờ remote GitHub + Supabase/Docker | orchestrator |
| 21/12/2026 | Bản 0.4: hoàn tất P0-03 (GitHub remote, CI xanh, branch protection) và P0-04 (Supabase Cloud project, baseline migration + seed chạy thật qua pooler 6543); Gate 0 đạt | orchestrator |
| 21/12/2026 | Bản 0.5: hoàn tất P1-01 — tự động hoá kiểm tra tương phản token (WCAG 2.x) cho light/dark, bảng kết quả ở `/lab` mục 07 | orchestrator |
| 21/12/2026 | Bản 0.6: hoàn tất P2-01 — schema 10 bảng Phase 2 + enum/FK/CHECK/index, RLS baseline + policy SELECT công khai, trigger `handle_new_user`/`updated_at`, seed `site_settings`; đã migrate trên Supabase Cloud | orchestrator |
| 22/12/2026 | Bản 0.7: hoàn tất P2-03 — renderer Tiptap JSON → HTML allowlist không cần dependency mới, validate Zod + allowlist attr, XSS defense, TOC/reading time/excerpt/search text; test XSS/validation/render/extract/normalize | orchestrator |
| 22/12/2026 | Bản 0.8: hoàn tất P1-02 — hệ typography fluid 13 vai trò dùng token leading/tracking/weight, font stack fallback + `adjustFontFallback`, sửa h4 về Be Vietnam Pro, bộ kiểm tra đủ chữ hoa/thường + thanh điệu tiếng Việt ở `/lab`, test tự động | orchestrator |
| 22/12/2026 | Bản 0.9: hoàn tất P1-03 — chất liệu giấy bằng CSS + 3 SVG data URI ≤ 2KB (grain toàn trang, mask mực con dấu, mép xé), washi tape 3 tông, stamp viền đôi, token `--texture-*`/`--z-grain`, decor dịu 0.82 ở dark, `/lab` mục 08, test tự động | orchestrator |
| 22/12/2026 | Bản 1.0: hoàn tất P1-04 — bộ nhận diện trong `public/brand/` (wordmark ngang/dọc sáng+tối, mark, favicon 16/32, apple-touch 180, app icon 192/512/maskable, avatar 512, OG 1200×630), script build-time `brand:export` (fontkit + sharp), `src/lib/brand.ts`, icons + OG/Twitter mặc định trong `layout.tsx`, `manifest.ts`, `/lab` mục 09, `tests/unit/brand.test.ts` | orchestrator |
| 22/12/2026 | Bản 1.1: hoàn tất P1-05 — hồ sơ Matchi trong `public/mascot/` (tờ đặc tả, 8 biểu cảm, 6 scene, 3 spot + mặt SVG, PNG mặt 512/1024), script `mascot:build`, `src/lib/mascot.ts` (metadata/alt/usage/rules), `/lab` mục 10, `tests/unit/mascot.test.ts` (7 test) | orchestrator |
| 22/12/2026 | Bản 1.2: hoàn tất P1-06 — Core UI kit `src/components/ui/` trên `radix-ui` 1.9.1 (Dialog/Sheet/Dropdown/Tabs/Toast/Tooltip/Checkbox/Radio), Select native bọc token, form field `useId`/aria, Spinner/Button/EmptyState render server được; `src/styles/ui.css` + token `--color-inverse-surface`/`--color-on-inverse` (kiểm tra contrast AAA/AA); `/lab` mục 11; `tests/unit/ui-kit.test.tsx` (16 test) | orchestrator |
| 22/12/2026 | Bản 1.3: hoàn tất P1-07 — Editorial components `src/components/editorial/` (Masthead, Footer, ArticleCard 5 variant gồm `rank`, TrendingList, SectionHeading, Breadcrumb + JSON-LD, Toc, NewsletterForm, SearchDialog) + `src/components/seo/json-ld.tsx`, `src/lib/site.ts`, `getCurrentDate`/`getCurrentSiteYear`, `src/styles/editorial.css`, token inverse/note mới trong `CONTRAST_CHECKS`, `/lab` mục 12 (tĩnh + tương tác), `tests/unit/editorial.test.tsx` (20 test) | orchestrator |
| 22/12/2026 | Bản 1.4: hoàn tất P1-08 — Illustration kit 5 trụ cột trong `public/illustrations/` (5 cover 1600×900 + 5 PNG OG 1200×630, 5 spot 320×320, 5 pattern 160×160), script `illustrations:build`, `src/lib/illustrations.ts` kèm license tác phẩm gốc + luật dùng, `/lab` mục 13, `tests/unit/illustrations.test.ts` (6 test) | orchestrator |
| 22/12/2026 | Bản 1.5: hoàn tất P1-09 — `/lab` styleguide 15 mục có anchor + mục lục nhanh, thêm mục 14 Chuyển động (`MOTION_TOKENS`, `src/styles/lab.css`) và mục 15 QA (`QA_CHECKLIST` 12 mục), `src/lib/lab-qa.ts`, `scripts/audit-a11y.mjs` + `pnpm audit:a11y` (axe-core + jsdom trên HTML sau build, gắn CI sau Build), `tests/unit/lab-qa.test.ts` (4 test) | orchestrator |
| 22/12/2026 | Bản 1.6: hoàn tất P2-02 — 15 bài mẫu trong `src/content/seed/` (5 trụ cột, 6 định dạng), 3 tác giả mẫu, 5 category, 13 tag, 10 media từ minh hoạ P1-08; đánh dấu mẫu + `noindex` + không nguồn/FAQ bịa; `src/db/seed.ts` upsert idempotent và đã chạy 2 lần trên Supabase Cloud; test `tests/unit/seed-content.test.ts` | orchestrator |
| 23/12/2026 | Bản 1.7: hoàn tất P2-04 — trang chủ ISR 300s + tag cache `home`/`posts`/`trending`, loader có fallback rỗng an toàn khi thiếu env/DB, model chọn hero/Matcha chọn/bài mới/trending biên tập/topics, view theo art direction §12 (feature stacked 7 cột + cột 5 Matchi/Matcha chọn/trending top 3, LCP `priority` + `fetchPriority="high"`), JSON-LD `Organization`+`WebSite`+`CollectionPage`+`ItemList`; `pnpm audit:a11y` kiểm thêm trang chủ; test `homepage.test.tsx` + `homepage-queries.test.ts` | orchestrator |
| 24/12/2026 | Bản 1.8: hoàn tất P2-05 — trang bài viết `/bai-viet/[slug]` SSG + ISR 300s, prose Newsreader, drop cap, TOC sticky/accordion, tiến độ đọc, share/copy/lưu local, nguồn, tác giả, bài liên quan, JSON-LD `NewsArticle`/`BlogPosting`; `audit:a11y` quét thêm trang bài viết; `src/db/index.ts` pooler `max_pipeline:1`, `max:5` | orchestrator |
| 24/12/2026 | Bản 1.9: hoàn tất P2-06 — 3 route `/chu-de/[slug]`, `/tag/[slug]`, `/tac-gia/[slug]` SSG + ISR 300s, proxy rewrite `?page=N` nội bộ giữ URL query + self-canonical, luật index category/tag/author dùng chung `indexability.ts`, JSON-LD `CollectionPage`/`ProfilePage` chỉ khi đủ điều kiện, breadcrumb + phân trang crawl được + empty state Matchi; `audit:a11y` quét thêm 3 nhóm route với robots production đầy đủ; test `taxonomy.test.tsx` + `taxonomy-queries.test.ts` | orchestrator |
| 24/12/2026 | Bản 2.0: hoàn tất P2-07 — `GET /api/search` + `/tim-kiem` dynamic + dialog ⌘K lazy-load, chuẩn hoá không dấu/typo nhẹ (`matcha`/`machta`, `cong nghe` → `công nghệ`), rate limit 30 req/phút/IP hash, cache 60s, `noindex, follow` production, không JSON-LD ở trang tìm kiếm; test `search.test.tsx` + `search-dialog.dom.test.tsx` + `search-route.test.tsx`; `pnpm check` (33 file / 390 test), `pnpm build`, `pnpm audit:a11y` xanh; kiểm tra runtime thật `next start`: API 200/400/429 + trang `/tim-kiem` không lộ stack/DB | orchestrator |
| 24/12/2026 | Bản 2.1: hoàn tất P2-08 — `/xu-huong` ISR 600s (tag `trending`/`posts`), 3 tab 24 giờ/7 ngày/30 ngày qua `TrendingList`, model fallback biên tập `editorialRank` top 10 + snapshot contract `TrendingSnapshotSet` cho P4 (cần ≥ 3 bài `isTrendEligible` ≥ 20 unique views, delta batch trước/`"new"` 48h, "Biên tập chọn" tách riêng loại bài đã có trong bảng thật), ghi chú fallback `role="note"`, khối "Bảng này được tính thế nào?", `EmptyState` Matchi, JSON-LD `CollectionPage`/`ItemList` giảm dần/`BreadcrumbList` không `Article`; rail trang chủ nhận `trendingSnapshots` tuỳ chọn + `delta`; `audit:a11y` thêm nhóm `/xu-huong`; test `trending.test.tsx` (18) + `trending-queries.test.ts` (4); `pnpm check` (35 file / 412 test), `pnpm build`, `pnpm audit:a11y` xanh; runtime `next start`: `/xu-huong` 200, đủ 3 tab + fallback note + JSON-LD CollectionPage/ItemList, `noindex, nofollow` local | orchestrator |
| 25/12/2026 | Bản 2.2: hoàn tất P2-09 — 4 trang tĩnh ISR 3600s (`/gioi-thieu`, `/nguyen-tac-bien-tap`, `/lien-he`, `/ban-tin`) dùng nội dung module nội bộ `src/content/pages/` + `src/features/static-pages/` (view server, loader email `site_settings.contactEmail` → env fallback, metadata canonical self/OG 1200×630/robots), JSON-LD `AboutPage`/`ContactPage`/`WebPage` + `Organization`/`WebSite`/`BreadcrumbList`, `not-found.tsx` có Matchi `lost-404` + metadata riêng, error boundary 500 `error.tsx`/`global-error.tsx` không lộ `error.message`, `audit:a11y` thêm 4 trang + `_not-found.html`; test `static-pages.test.tsx` (27) + `static-pages-queries.test.ts` (6); `pnpm check` (37 file / 445 test), `pnpm build`, `pnpm audit:a11y` xanh; runtime `next start`: 4 route 200 `noindex, nofollow` + JSON-LD đúng, `/lien-he` minh bạch chưa có hộp thư, route lạ 404 có Matchi | orchestrator |
| 25/12/2026 | Bản 2.3: hoàn tất P2-10 — SEO core: builder thuần `src/lib/seo/` (`url`, `xml`, `sitemap`, `feeds`, `robots`, `response`), model `src/features/seo/` (`sitemap-model`, `feed-model`, `llms-model`, `site-graph`, `queries`, `revalidate`), route `/sitemap.xml` (index 5 con), `/sitemaps/{pages,posts,categories,authors,news}.xml`, `/news-sitemap.xml`, `/rss.xml` (RSS 2.0 + `<content:encoded>`), `/feed.json` (JSON Feed 1.1), `/llms.txt`, `/robots.txt` policy production + AI crawler rõ ràng (non-production `Disallow: /`), autodiscovery RSS/JSON Feed trong `layout.tsx`; sitemap posts/news loại `noindex`, news giới hạn 48h/1.000 URL, categories/authors qua indexability; JSON-LD taxonomy/trending bổ sung `Organization`/`WebSite` `@id` ổn định; `audit:a11y` kiểm thêm autodiscovery; test `seo-core.test.ts` (21) + `seo-queries.test.ts` (11) + `seo-routes.test.ts` (15); `pnpm check` (40 file / 492 test), `pnpm build`, `pnpm audit:a11y` xanh; runtime `next start`: 11 route SEO 200 đúng content-type/cache, pages 6 URL, categories 5, authors 3, posts/news rỗng do seed `noindex` + ngoài 48h, RSS/JSON Feed 15 item, llms.txt đủ nội dung | orchestrator |
| 25/12/2026 | Bản 2.4: hoàn tất P2-11 — OG image động `GET /api/og/[kind]/[slug]?v=` cho bài viết/chuyên mục/tác giả bằng `next/og` + font TTF tĩnh trong `src/assets/fonts/` (Fraunces + Be Vietnam Pro, license OFL, không thêm dependency): `src/features/og/` (`types`, `model` tự co tiêu đề 70→42 tối đa 3–4 dòng + ellipsis, dek 2 dòng, NFC + grapheme giữ dấu tiếng Việt, test chuỗi bắt buộc "Trí tuệ nhân tạo và tương lai của báo chí Việt Nam", version bài = `content_version`, category/author = hash FNV-1a nội dung, `parseOgVersion`; `metadata` URL động kèm `?v=` + width/height/alt/type, tag ảnh tĩnh; `assets`; `render` nền giấy + grain + stamp "Ủ CHẬM" + wordmark + watermark spot/Matchi + `readPngSize`; `queries` Drizzle tuần tự fallback `null`; `handler` immutable 1 năm khi khớp version, fallback tĩnh cache 300s + `X-OG-Source`/`X-OG-Reason` mọi nhánh lỗi/timeout 8s/quá 300KB); route `src/app/api/og/[kind]/[slug]/route.ts` (`runtime="nodejs"`, `force-dynamic`); `next.config.ts` `outputFileTracingIncludes`; `ArticleRecord`/`ArticleDetail` thêm `contentVersion`; `generateMetadata` bài viết + taxonomy dùng OG động; `audit:a11y` kiểm thêm og:image/width/height/alt + twitter card/image; tests `og.test.tsx` (21) + `og-queries.test.ts` (2); `pnpm check` (42 file / 515 test), `pnpm build`, `pnpm audit:a11y` xanh; runtime `next start`: 3 loại OG 200 `image/png` 1200×630 < 300KB cache immutable tiếng Việt đủ dấu, fallback đúng khi version cũ/thiếu/sai slug/kind | orchestrator |


| 26/12/2026 | Bản 2.5: hoàn tất P2-12 (phần code; còn quyết định ngân sách JS) — tách `src/lib/site-indexing.ts` khỏi `site.ts`, bỏ import barrel UI/editorial trong `src/`, lazy-load menu di động (`mobile-menu.tsx`) + `SearchDialog`, `error.tsx` khung tối giản không kéo Masthead/Footer, skip link `#main-content` ở `layout` + `global-error`, grain `--z-grain: 10`/`numOctaves='1'`, bỏ weight 700 UI font, `images.formats` AVIF/WebP; `scripts/audit-perf.mjs` + `pnpm audit:perf` trong CI (CSS 15.3KB, font preload 115.3KB, hero 7.9–8.7KB, third-party 0 đạt; JS trang bài 183.9KB/trang chủ 187.1KB gzip vượt 120/160KB do sàn framework ~134.5KB — cảnh báo, chờ chủ dự án quyết định); `axe` 0 serious/critical; test `tests/unit/perf-budget.test.ts` | orchestrator |
| 26/12/2026 | Bản 2.6: chủ dự án chốt nâng ngân sách JS lên ≤ 200KB gzip cho cả trang bài và trang chủ (sàn framework ~135–140KB + app ≤ 60KB); `PERF_BUDGETS` thành 200/200, `audit:perf` chặn CI khi vượt JS (bỏ cảnh báo/`--strict-js`), đo hiện tại 183.9/187.1KB đạt; cập nhật `docs/03-ARCHITECTURE.md` §13, `docs/04-SEO-TRENDING.md`, README, AGENTS, test `perf-budget` | orchestrator |
| 27/12/2026 | Bản 2.7: hoàn tất P3-01 (phần code + test; E2E/đăng nhập thật chờ môi trường có Supabase redirect + Google provider) — thêm `@supabase/ssr` 0.12.7 + `@supabase/supabase-js` 2.121.0 (chỉ server/proxy), `src/lib/supabase/{config,server}.ts` cookie HTTP-only/SameSite=Lax/no-store; `src/features/auth/` (`roles`, `permissions` ma trận §7.2 + test hồi quy contributor không publish/sửa bài người khác/đổi role, `paths` `safeNextPath` chống open redirect, `schemas`, `errors` không lộ message thô, `rate-limit` 10/phút/IP hash, `guard`, `session` `auth.getUser()` + Drizzle `profiles` fail closed, `callback` `?code=`/`?token_hash=&type=` allowlist, `actions` Server Actions email OTP/magic link + Google + đăng xuất, `metadata` luôn `noindex, nofollow`, `auth-page-view` + `auth-form` client lá); route `/dang-nhap`, `/dang-ky` ISR 3600s + `/auth/callback` force-dynamic no-store; `src/proxy.ts` guard `/studio/:path*` (refresh cookie, `profiles.role` qua REST, fail closed, no-store) giữ nguyên rewrite taxonomy; `src/app/studio/{layout,page}.tsx` `force-dynamic` + noindex + `requireStudioUser()` (shell đầy đủ ở P3-02); `scripts/bootstrap-admin.mjs` + `pnpm auth:bootstrap` (Admin API tạo user, nâng admin, audit log, `--yes`/`--dry-run`, idempotent); `audit:a11y` thêm 2 trang auth + chặn HTML tĩnh dưới `/studio`; tests `auth.test.tsx` (45), `auth-session.test.ts` (10), `auth-proxy.test.ts` (11), `auth-studio.test.tsx` (6), `auth-bootstrap.test.ts` (6); `pnpm check` 48 file / 602 test, `pnpm build`, `pnpm audit:a11y`, `pnpm audit:perf` (trang chủ 187.1KB / bài 183.9KB gzip không đổi) xanh; cập nhật `docs/03-ARCHITECTURE.md` §7/§12, README, AGENTS, `.env.example` | orchestrator |