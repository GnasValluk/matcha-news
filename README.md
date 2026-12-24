# Matcha @ News

> **Tin tức ủ chậm. Góc nhìn chín kỹ.**
> Một tạp chí số ấm như tờ giấy washi, tinh tế như một chén matcha, và sắc như một góc nhìn được viết tử tế.

[![CI](https://github.com/GnasValluk/matcha-news/actions/workflows/ci.yml/badge.svg)](https://github.com/GnasValluk/matcha-news/actions/workflows/ci.yml)

**Trạng thái:** Phase 0 — Foundation ✅ hoàn tất (Gate 0 đạt, 21/12/2026). Đã xong thêm P1-01 (test tương phản token), **P1-02** (typography fluid + kiểm tra dấu tiếng Việt), **P1-03** (chất liệu giấy: grain, washi tape, stamp, mép xé), **P1-04** (wordmark, favicon, app icon, avatar, OG logo, manifest), **P1-05** (hồ sơ Matchi: tờ đặc tả, 8 biểu cảm, 6 scene, spot, PNG mặt), **P1-06** (Core UI kit trên Radix primitives + token inverse + `/lab` mục 11), **P1-07** (editorial components + `/lab` mục 12), **P1-08** (illustration kit 5 trụ cột: cover + OG + spot + pattern, license tự tạo + `/lab` mục 13), **P1-09** (`/lab` styleguide 15 mục + chuyển động/reduced-motion + checklist QA 12 mục + `pnpm audit:a11y` axe-core/jsdom trong CI), P2-01 (schema 10 bảng + RLS + seed), **P2-02** (seed 15 bài mẫu đủ 5 trụ cột + 6 định dạng, 3 tác giả mẫu, 5 category, 13 tag, 10 media minh hoạ; đánh dấu rõ là mẫu, `noindex`, không bịa nguồn; idempotent), P2-03 (renderer Tiptap an toàn) và và **P2-04** (trang chủ ISR 300s: hero feature LCP tối ưu, cột Matchi + Matcha chọn + trending top 3, "Đang được nhắc nhiều" fallback biên tập minh bạch, bài mới, 5 chủ đề, newsletter, JSON-LD CollectionPage; fallback rỗng an toàn khi thiếu DB env), **P2-05** (trang bài viết `/bai-viet/[slug]` SSG + ISR 300s: prose Newsreader, drop cap, TOC sticky/accordion, thanh tiến độ đọc, share/copy link, lưu local, nguồn, ngày cập nhật, tác giả, bài liên quan, JSON-LD `NewsArticle`/`BlogPosting`; `audit:a11y` quét thêm các trang bài viết), **P2-06** (3 trang `/chu-de/[slug]`, `/tag/[slug]`, `/tac-gia/[slug]` SSG + ISR 300s, phân trang `?page=N` self-canonical qua proxy rewrite nội bộ, breadcrumb, luật index category/tag/author, JSON-LD `CollectionPage`/`ItemList` hoặc `ProfilePage`/`Person` chỉ khi đủ điều kiện, tag mỏng `noindex, follow` không schema; `audit:a11y` quét thêm 3 nhóm route), **P2-07** (search API `GET /api/search` + trang `/tim-kiem` + dialog ⌘K lazy-load: gõ không dấu/typo nhẹ vẫn ra kết quả, `noindex, follow` ở production, cache 60s, rate limit 30 req/phút/IP hash, lỗi an toàn không lộ stack/DB), **P2-08** (trending shell `/xu-huong` ISR 600s: 3 tab 24 giờ/7 ngày/30 ngày, fallback biên tập theo `editorialRank`, snapshot contract sẵn sàng cho P4 + delta/`MỚI` 48h, tách riêng "Biên tập chọn", khối "Bảng này được tính thế nào?", empty state Matchi, JSON-LD `CollectionPage`/`ItemList`/`BreadcrumbList`; rail trang chủ dùng snapshot P4 khi có). Next.js 16 + Tailwind v4 + Drizzle + Vitest; CI xanh + branch protection trên GitHub; migration + seed đã chạy trên Supabase Cloud.
**Tên dự án:** Matcha @ News
**Ngôn ngữ:** Tiếng Việt trước (EN là phase sau)
**Repo:** https://github.com/GnasValluk/matcha-news · **Thư mục local:** `D:\codespace\Matcha&News`

---

## 1. Tóm tắt định hướng

**Matcha @ News** là một blog/tạp chí cá nhân mở rộng cho cộng tác viên bên ngoài:

- **Chủ dự án** toàn quyền: viết, biên tập, xuất bản, cấu hình SEO, theo dõi xu hướng.
- **Người ngoài** có thể đọc công khai; nếu được bật, có thể đăng ký tài khoản → gửi đơn làm cộng tác viên → viết bản nháp → gửi biên tập duyệt → xuất bản sau khi được duyệt. **Mặc định chỉ biên tập viên (editor/admin) hoặc người được admin cấp quyền `author` mới được tự xuất bản.**
- **Phong cách:** paper, cozy, washi tape, giấy ngà, mực xanh rêu, matcha; linh vật **Matchi** dễ thương nhưng tiết chế, đặt trong một hệ thống thiết kế biên tập (editorial design) nghiêm túc và giàu tính nghệ thuật.
- **SEO & Trending:** tối ưu kỹ thuật tối đa (SSG/ISR, structured data, sitemap, News sitemap, RSS, OG động, Core Web Vitals), quy trình nội dung E-E-A-T, bảng xếp hạng xu hướng minh bạch và "Trend Radar" cho biên tập. Không hứa hẹn top 1; xây hệ thống để tối đa xác suất được tìm thấy, được chọn và được đọc.

### Câu chuyện thương hiệu

Một **quán matcha nhỏ nằm trong hiệu sách cũ**: có mùi giấy, tiếng thìa khuấy, một tờ tạp chí gấp gọn trên bàn, và một sinh vật nhỏ tên Matchi đang ngồi đọc cùng bạn. Mỗi bài viết là một "trang giấy" được ủ kỹ: đủ chậm để tử tế, đủ nhanh khi thời cuộc cần.

### Trụ cột nội dung

| Trụ cột | Vai trò | Ví dụ định dạng |
|---|---|---|
| Thời cuộc | Giải thích điều đang xảy ra, bắt trend có trách nhiệm | Tin ngắn 3 phút, Explainer, Matcha Radar |
| Văn hoá – Nghệ thuật | Chiều sâu cảm xúc, thẩm mỹ, góc nhìn bản địa | Phóng sự, bình luận, chân dung |
| Công nghệ | Công nghệ với con người, không phải thông cáo báo chí | Explainer, trải nghiệm, đánh giá |
| Đời sống | Những điều nhỏ làm ngày dễ sống hơn | Tản văn, hướng dẫn, danh sách có chiều sâu |
| Góc nhìn | Quan điểm cá nhân, có luận cứ, có nguồn | Opinion, lá thư biên tập |

---

## 2. Bản đồ tài liệu

| Tài liệu | Nội dung |
|---|---|
| [docs/00-PROJECT-BRIEF.md](docs/00-PROJECT-BRIEF.md) | Tầm nhìn, khán giả, cá tính thương hiệu, phạm vi MVP, giả định & quyết định cần chốt |
| [docs/01-PLAN.md](docs/01-PLAN.md) | Lộ trình 6 phase, backlog chi tiết, tiêu chí nghiệm thu, rủi ro, launch checklist |
| [docs/02-DESIGN-SYSTEM.md](docs/02-DESIGN-SYSTEM.md) | Art direction, màu, font, grid, paper texture, bộ component, linh vật Matchi, motion, accessibility |
| [docs/03-ARCHITECTURE.md](docs/03-ARCHITECTURE.md) | Tech stack, sơ đồ hệ thống, routes, data model, auth/roles, editor, search, hạ tầng & bảo mật |
| [docs/04-SEO-TRENDING.md](docs/04-SEO-TRENDING.md) | Chiến lược SEO, schema, sitemap/feed, Google News/Discover, Trend Radar, thuật toán trending, SEO Cockpit, KPI |
| [docs/05-AGENTS.md](docs/05-AGENTS.md) | Đội hình AI agent, phân quyền, handoff, prompt template, guardrails |
| [docs/adr/](docs/adr/README.md) | Nhật ký quyết định kiến trúc — ADR-0001..0004 đã được chốt |
| [AGENTS.md](AGENTS.md) | Hợp đồng làm việc ngắn gọn dành cho mọi coding agent |
| [src/styles/tokens.css](src/styles/tokens.css) · [src/components/ui](src/components/ui) · [src/app/lab](src/app/lab/page.tsx) | Token (light/dark), Core UI kit và styleguide `/lab` — nguồn thẩm mỹ để soi trước khi dựng component |

---

## 3. Stack đã chốt (ADR-0001..0004)

- **D1 — Stack & deploy:** Next.js + Supabase + Drizzle + Vercel.
- **D2 — Người ngoài:** đăng ký công khai → gửi đơn cộng tác → editor duyệt → `contributor` gửi bài → editor duyệt/publish (`contributions.mode = apply`).
- **D3 — Ngôn ngữ:** tiếng Việt trước, URL không prefix, kiến trúc sẵn sàng cho `/en`.
- **D4 — Domain & tài khoản:** dùng placeholder `NEXT_PUBLIC_SITE_URL`; tạo Supabase/Vercel/Resend/Upstash ở Phase 0; mua domain trước launch.

| Lớp | Lựa chọn | Lý do ngắn gọn |
|---|---|---|
| Framework | **Next.js (App Router) + React + TypeScript strict** | SSG/ISR tốt cho SEO, metadata API mạnh, hệ sinh thái lớn, dễ chia việc cho agent |
| Giao diện | **Tailwind CSS + CSS variables + Radix Primitives**, component tự thiết kế | Kiểm soát hoàn toàn thẩm mỹ, accessibility chuẩn, không bị "giao diện template" |
| Dữ liệu & Auth | **Supabase** (Postgres, Auth, Storage) + **Drizzle ORM** | Một dịch vụ gọn cho DB/Auth/Media, vẫn truy vấn bằng SQL/TypeScript rõ ràng |
| Nội dung | **Tiptap** (lưu JSONB + render HTML đã sanitize) | Editor đẹp cho chủ dự án; người ngoài không bao giờ chạy MDX/code tùy ý |
| Tìm kiếm | Postgres FTS + `unaccent`/`pg_trgm` (nâng cấp Meilisearch/Typesense khi cần) | Không phụ thuộc dịch vụ ngoài ở MVP; tìm tiếng Việt không dấu |
| Cache/Rate limit | **Upstash Redis** (tuỳ chọn nhưng khuyến nghị) | Dedupe view, rate limit, bộ đếm trending |
| Email | **Resend + React Email** | Newsletter double opt-in, email giao dịch |
| Analytics | First-party events + **Plausible/Umami** (privacy-first) + Google Search Console | Không cookie xâm phạm, dữ liệu trending thuộc về mình |
| Deploy | **Vercel** + Supabase + Cloudflare DNS | ISR, image optimization, cron, preview deployment |

> Chi tiết và phương án thay thế: [docs/03-ARCHITECTURE.md](docs/03-ARCHITECTURE.md).

---

## 4. Điểm nhấn thẩm mỹ

- **Bảng màu:** giấy washi `#F7F2E7`, mực xanh rêu `#1F2A22`, matcha `#36573F → #A9C293`, hojicha `#8A5A3C`, persimmon `#B14A38` (con dấu), kinako `#EFE0C2`. Dark mode "Quán đêm": `#15201A`.
- **Typography:** **Fraunces** (tiêu đề, display), **Newsreader** (thân bài), **Be Vietnam Pro** (UI, nhãn). Cả ba đã được kiểm tra có Vietnamese subset.
- **Chất liệu:** nhiễu giấy SVG nhẹ, mép giấy xé, washi tape, con dấu đỏ son, số kỳ báo, folio ở lề, drop cap, pull quote, ghi chú bên lề. Tất cả có kỷ luật: mỗi khung hình tối đa 1–2 chi tiết "scrapbook", không lòe loẹt.
- **Nhận diện:** wordmark "Matcha @ News" (Fraunces + con dấu `@` mầm lá + Be Vietnam Pro), bản ngang/dọc cho nền sáng & tối, favicon, app icon (mặt Matchi), avatar social và OG logo trong `public/brand/`; xem `/lab` mục 09.
- **Linh vật Matchi:** một viên mochi matcha nhỏ với mầm trà trên đầu và dấu `@` thêu trên tạp dề. Bộ SVG gốc (tờ đặc tả, 8 biểu cảm, 6 scene, 3 spot, mặt) + PNG mặt 512/1024 trong `public/mascot/`, xem `/lab` mục 10. Xuất hiện ở hero, trạng thái trống, 404, 500, newsletter, lỗi mạng, footer — **không chen vào thân bài**.
- **Chuyển động:** nhẹ, chậm, có mục đích (steam 6–8s, hover lift 150–240ms), tôn trọng `prefers-reduced-motion`.

Chi tiết: [docs/02-DESIGN-SYSTEM.md](docs/02-DESIGN-SYSTEM.md).

---

## 5. Trạng thái Phase 0 & bước tiếp theo

**Đã xong:**
- P0-01: chốt D1–D4, ADR-0001..0004.
- P0-02: git repo, pnpm 12.30.1, Next.js 16.5.3 (App Router/Turbopack), TS 6.0.3 strict, Tailwind 4.3.5, ESLint 9 + Prettier, alias `@/*`, cấu trúc thư mục theo `docs/03-ARCHITECTURE.md`.
- P0-03: CI `.github/workflows/ci.yml` (install frozen → lint → typecheck → unit test → build, cache pnpm); repo public `GnasValluk/matcha-news`; CI xanh trên push đầu (33s) và PR #1; `main` bật branch protection (bắt buộc PR + check `Lint · Typecheck · Test · Build`, linear history, cấm force-push/xóa nhánh).
- P0-04: Drizzle config, baseline migration `drizzle/0000_baseline.sql` (`pgcrypto`, `pg_trgm`, `citext`), seed skeleton; đã chạy thật trên Supabase Cloud `MatchaAndNews` (`ap-southeast-1`, Postgres 17.12) qua transaction pooler `6543` — extension nằm trong schema `extensions`. Máy dev chưa có Docker/WSL nên chưa dựng Supabase local; mạng hiện tại chặn cổng `5432` nên `DIRECT_URL` tạm dùng pooler `6543`.
- P0-05: `.env.example`, validate env bằng Zod (`src/lib/env.ts`), fail-fast, `noindex` + `robots.txt` disallow cho mọi môi trường ngoài production/preview.
- P0-06: token v0 (`src/styles/tokens.css`), 3 font qua `next/font`, `/lab` styleguide (noindex) có chuyển "Quán đêm".
- P0-07: đồng bộ tài liệu, cập nhật `AGENTS.md`.
- **P1-01** (Phase 1): test contrast tự động cho toàn bộ cặp chữ/nền ngữ nghĩa ở light + dark (`src/lib/contrast.ts`, `src/lib/token-contrast.ts`, `tests/unit/{contrast,token-contrast}.test.ts`) chạy trong `pnpm test`/CI; bảng kết quả trực quan tại `/lab` mục 07.
- **P1-02** (Phase 1): hệ typography 13 vai trò fluid dùng token `--type-*` + `--leading-*`/`--tracking-*`/`--weight-*` (`src/styles/tokens.css`, `src/app/globals.css`), fallback stack `--font-stack-*`, 3 font Vietnamese `display: swap` + `adjustFontFallback` (`src/app/layout.tsx`, chỉ preload Fraunces/Newsreader), h4 dùng Be Vietnam Pro; `/lab` mục 04–05 kiểm tra đủ chữ hoa/thường + 60×2 thanh điệu; `tests/unit/typography.test.ts`.
- **P1-03** (Phase 1): `src/styles/texture.css` — grain `feTurbulence` toàn trang qua `body::before` (3.5% light / 4.2% dark), sợi giấy nhẹ, `.washi-tape` 3 tông (72–120px, xoay ±4°, opacity 0.68), `.stamp-ink` viền đôi + mask mực in, `.torn-edge` mask lặp ngang; 3 SVG data URI nội tuyến ≤ 2KB, token `--texture-*`/`--z-grain`, dark giảm decor còn 0.82; `/lab` mục 08; `tests/unit/texture.test.ts`.
- **P1-04** (Phase 1): bộ nhận diện `public/brand/` sinh từ `scripts/export-brand-assets.mjs` (`pnpm build && pnpm brand:export` — fontkit + sharp chỉ là devDependency build-time): wordmark ngang 592×98 + dọc 282×213 bản sáng/tối, `mark.svg`, favicon 16/32, apple-touch 180, app icon 192/512 + maskable, avatar 512, OG 1200×630 (32KB); `src/lib/brand.ts`, icons + OG/Twitter mặc định trong `layout.tsx`, `src/app/manifest.ts`, `/lab` mục 09; `tests/unit/brand.test.ts`.
- **P1-05** (Phase 1): hồ sơ linh vật `public/mascot/` sinh bởi `scripts/build-mascot-assets.mjs` (`pnpm mascot:build`, dùng `sharp` sẵn có): `matchi-character-sheet.svg` 960×600, 8 `matchi-exp-*.svg` 512×560, 6 `matchi-scene-*.svg` 480×360, 3 spot + `matchi-face.svg`, PNG mặt 512/1024; `src/lib/mascot.ts` (metadata/alt/usage + `MASCOT_RULES`), `/lab` mục 10; `tests/unit/mascot.test.ts`.
- **P1-06** (Phase 1): Core UI kit `src/components/ui/` (Button, IconButton, Link, Tag, Stamp, Spinner, Input, Textarea, Select native, Checkbox, RadioGroup/RadioItem, Dialog, Sheet, Dropdown, Tabs, Toast, Tooltip, Skeleton, EmptyState) trên `radix-ui` 1.9.1 cho phần tương tác; form field `useId` + `aria-describedby`/`aria-invalid`; `src/styles/ui.css` + token `--color-inverse-surface`/`--color-on-inverse` (kiểm tra contrast); `/lab` mục 11; `tests/unit/ui-kit.test.tsx` (16 test).
- **P1-07** (Phase 1): Editorial components `src/components/editorial/` — Masthead (sticky gọn khi cuộn, `<768px` Sheet toàn màn hình, tablet nav rút gọn 4 mục, nút Quán đêm ghi `mn-theme` + đồng bộ theme, search icon luôn hiện), Footer (nền tối, mép xé `--color-bg`, 3 nhóm link, wordmark mực sáng, Matchi `sleep-footer`), ArticleCard 5 variant (`feature`/`sheet`/`clipping`/`note`/`rank`), TrendingList (tab 24h/7d/30d, tiêu chí, "cập nhật lúc", tách "Biên tập chọn"), SectionHeading, Breadcrumb + JSON-LD (`src/components/seo/json-ld.tsx`), Toc (sticky desktop/accordion mobile + IntersectionObserver), NewsletterForm (double opt-in, thành công có Matchi `letter-newsletter`), SearchDialog (⌘K/Ctrl+K, Esc, trả focus, gợi ý "đang được tìm", Enter chọn gợi ý hoặc submit GET `/tim-kiem`); `src/lib/site.ts` (nav/footer/5 chuyên mục/colophon), `getCurrentDate`/`getCurrentSiteYear`; `src/styles/editorial.css`; token `--color-on-inverse-muted`/`--color-on-inverse-accent`/`--color-focus-on-inverse` + note `--color-note-surface`/`--color-on-note`/`--color-on-note-muted` (đã vào `CONTRAST_CHECKS`); `/lab` mục 12 (tĩnh + tương tác); `tests/unit/editorial.test.tsx` (20 test).
- **P1-08** (Phase 1): Illustration kit 5 trụ cột trong `public/illustrations/` sinh bởi `scripts/build-illustration-assets.mjs` (`pnpm illustrations:build`, dùng `sharp` sẵn có, glyph `@` từ app icon): 5 cover SVG 1600×900 + 5 PNG OG tĩnh 1200×630, 5 spot 320×320, 5 pattern 160×160 khớp 5 slug trụ cột; `src/lib/illustrations.ts` (đường dẫn/kích thước/alt/usage, `ILLUSTRATION_SECTION_KITS`, `ILLUSTRATION_LICENSE` tác phẩm gốc, `ILLUSTRATION_RULES`); `/lab` mục 13; `tests/unit/illustrations.test.ts` (6 test).
- **P1-09** (Phase 1): `/lab` styleguide đủ 15 mục có anchor + mục lục nhanh, thêm mục 14 Chuyển động (`MOTION_TOKENS` trong `src/lib/design-tokens.ts`, `src/styles/lab.css` chỉ dùng `--duration-*`/`--ease-*` + tắt khi `prefers-reduced-motion`) và mục 15 QA (`src/lib/lab-qa.ts` — `LAB_SECTIONS`, `QA_CHECKLIST` 12 mục theo `docs/02` §13); `scripts/audit-a11y.mjs` (`pnpm audit:a11y`, `axe-core` + `jsdom` trên `.next/server/app/lab.html` sau build, fail nếu serious/critical hoặc sai `noindex`/`main`/`h1`) chạy trong CI sau Build; `tests/unit/lab-qa.test.ts` (4 test).
- **P2-01** (Phase 2): schema 10 bảng lõi trong `src/db/schema.ts` + migration `drizzle/0001_fantastic_blob.sql` (enum, FK, CHECK slug/quality/published, generated `search_document` + GIN, trigram GIN, index trending/scheduled) và `drizzle/0002_rls_and_triggers.sql` (RLS 10/10 bảng, policy SELECT công khai chỉ bài published/public/đến giờ, trigger `handle_new_user` + `updated_at`, FK `profiles→auth.users`); đã migrate trên Supabase Cloud và seed `site_settings` idempotent.
- **P2-02** (Phase 2): dữ liệu mẫu trong `src/content/seed/` — 15 bài tiếng Việt (3 bài/trụ cột, đủ 6 `article_type`), 3 tác giả mẫu (`auth.users` email `@matchanews.example` + `profiles` bio/role), 5 category khớp `SITE_SECTIONS`, 13 tag có mô tả (2 tag mỏng cố ý), 10 media (cover SVG + OG PNG P1-08). Builder thuần `src/content/seed/build.ts` gắn dấu `[Bài mẫu]` vào tiêu đề/dek/excerpt/SEO + callout đầu bài, đặt `noindex=true`, `isTrendEligible=false`, nguồn/FAQ rỗng; `src/db/seed.ts` (`pnpm db:seed`) upsert idempotent `auth.users`/`profiles`/`media`/`categories`/`tags`/`posts`/`post_tags`/`post_revisions` + giữ `site_settings` id=1; đã chạy 2 lần trên Supabase Cloud (15 bài, 10 media, 5 category, 13 tag, 47 post_tags, 15 revision); `tests/unit/seed-content.test.ts`.
- **P2-03** (Phase 2): renderer Tiptap JSON → HTML an toàn ở `src/lib/editor/` (`validateTiptapDoc`, `renderTiptapDoc`, `compileTiptapContent`, `extractToc`/`calculateReadingTime`/`buildExcerpt`, `safeLinkHref`/`safeHttpUrl`/`parseEmbedUrl`) + chuẩn hoá tiếng Việt không dấu `src/lib/search/normalize.ts`; Zod + allowlist node/mark/attr, escape HTML, chặn XSS/iframe lạ/javascript URL, trích TOC/reading time/excerpt/search text; test XSS/validation/render/extract/normalize.
- **P2-04** (Phase 2): trang chủ `src/app/page.tsx` (ISR `revalidate=300`) + `src/features/home/` — `queries.ts` truy vấn Drizzle chỉ bài `published`/`public`/`published_at <= now()` với `unstable_cache` tag `home`/`posts`/`trending`, thiếu env/DB trả empty state an toàn; `model.ts` chọn hero theo `featuredRank` (fallback mới nhất), Matcha chọn 2 note, Bài mới 4 sheet không trùng, trending fallback biên tập top 5, 5 chủ đề kèm spot; `home-page.tsx` theo art direction §12 (feature 7 cột `ArticleCard` `featureLayout="stacked"` ảnh `priority` + `fetchPriority="high"` + preload, cột 5 Matchi `hero-peek` + Matcha chọn + top 3, ghi chú "Biên tập chọn" khi fallback, newsletter, Footer); JSON-LD `src/features/seo/home-jsonld.ts` (`Organization`, `WebSite` + `SearchAction`, `WebPage`/`CollectionPage`, `ItemList`, không `Article`); `parseDateOrNull` ở `src/lib/date.ts`; `pnpm audit:a11y` kiểm thêm trang chủ `/`; `tests/unit/homepage.test.tsx` (16 test) + `tests/unit/homepage-queries.test.ts` (1 test).
- **P2-05** (Phase 2): trang bài viết `src/app/bai-viet/[slug]/page.tsx` (SSG 15 bài published + ISR `revalidate=300`, `generateMetadata` canonical/OG/robots, `notFound()`) + `src/features/article/` — `queries.ts` Drizzle + `unstable_cache` tag `post:{id}`/`posts`/`sitemap` + `React.cache` (tuần tự tag/related, thiếu env/DB trả `notFound`); `model.ts` map record, render lại HTML từ `contentJson` qua renderer P2-03, `dropCap` chỉ khi khối đầu là paragraph mở đầu bằng chữ cái, bài liên quan 3 bài ưu tiên cùng category/tag, robots `noindex, follow` cho bài mẫu/noindex trên production và `noindex, nofollow` ngoài production; `article-page.tsx` lưới 12 cột (ray trái chia sẻ/lưu/folio, nội dung 7 cột max 68ch, ray phải TOC sticky; mobile một cột, TOC accordion, thanh share đáy); `src/components/article/` 11 component (ArticleHeader, ReadingProgress `aria-hidden`, Prose, PullQuote, Sidenote, Figure, SourceList, AuthorCard, RelatedPosts, ShareBar không SDK, SaveButton localStorage); JSON-LD `src/features/seo/article-jsonld.ts` (`NewsArticle` cho `news`/`BlogPosting` còn lại + `Person`/`ImageObject`/`BreadcrumbList`/`Organization`, `FAQPage` chỉ khi có FAQ thật); `Toc` thêm `variant`; `src/styles/article.css`; `src/db/index.ts` pooler `prepare:false`, `max_pipeline:1`, `max:5` (fix treo của `postgres.js` 4.3.0); `pnpm audit:a11y` quét thêm `.next/server/app/bai-viet/**/*.html`; `tests/unit/article.test.tsx` + `tests/unit/article-queries.test.ts` + `tests/unit/jsdom.d.ts`.
- **P2-06** (Phase 2): 3 route `src/app/chu-de/[slug]/page.tsx`, `src/app/tag/[slug]/page.tsx`, `src/app/tac-gia/[slug]/page.tsx` (SSG + ISR `revalidate=300`, tag cache `category:{slug}`/`tag:{slug}`/`author:{slug}` + `posts`/`sitemap`, `generateMetadata` canonical self/OG/Twitter/robots, not-found an toàn) cùng route nội bộ `…/[slug]/trang/[page]` cho phân trang; `src/proxy.ts` rewrite nội bộ `?page=N` (N ≥ 2) sang `/trang/N` để giữ URL/canonical dạng query, không đổi trang 1, kẹp vượt trang cuối; `src/features/taxonomy/` (`model.ts` thuần lọc published/public/đến giờ, dedupe, phân trang 10/trang, indexability dùng `indexability.ts`: category mô tả + ≥2 bài, tag mô tả + ≥3 bài, author bio + ≥1 bài, thiếu → `noindex, follow`; `queries.ts` Drizzle tuần tự + `React.cache` + `unstable_cache`, thiếu env/DB trả rỗng an toàn; `metadata.ts`; `taxonomy-page.tsx` server: Breadcrumb không JSON-LD riêng, 1 `<h1>`, lưới `ArticleCard` `sheet`, `Pagination` `aria-current="page"`, `EmptyState` Matchi, hồ sơ tác giả avatar/bio/lĩnh vực/social thật fallback mặt Matchi, newsletter, Footer); JSON-LD `src/features/seo/taxonomy-jsonld.ts` (`CollectionPage`+`ItemList`+`BreadcrumbList` cho category/tag đủ điều kiện, tag mỏng không schema; `ProfilePage`+`Person` + `BreadcrumbList` cho author đủ điều kiện; bỏ field rỗng, URL tuyệt đối); `Pagination`/`buildPaginationItems` ở `src/components/editorial/pagination.tsx`; `pnpm audit:a11y` quét thêm 3 nhóm route (chấp nhận robots index đầy đủ `max-image-preview`); `tests/unit/taxonomy.test.tsx` (29 test) + `tests/unit/taxonomy-queries.test.ts`.
- **P2-07** (Phase 2): search `GET /api/search` + `/tim-kiem` + dialog ⌘K lazy-load — chuẩn hoá không dấu/typo nhẹ, 2 pha FTS + trigram, cache 60s tag `posts`, rate limit 30 req/phút/IP hash, `noindex, follow` ở production, JSON lỗi không lộ stack/DB; `src/features/search/`, `src/lib/search/normalize.ts`; `tests/unit/search.test.tsx`, `search-dialog.dom.test.tsx`, `search-route.test.tsx`.
- **P2-08** (Phase 2): trending shell `/xu-huong` — `src/features/trending/` (`types.ts` DTO + `TrendingSnapshotSet` khớp cột `trending_snapshots` P4; `model.ts` thuần fallback `editorialRank` tối đa 10, snapshot mới nhất mỗi khung cần ≥ 3 bài `isTrendEligible` + ≥ 20 unique views, delta theo batch trước hoặc `"new"` trong 48h, tách "Biên tập chọn" loại bài đã có trong bảng thật; `snapshot-source.ts` trả rỗng có chủ đích tới P4; `queries.ts` Drizzle + `unstable_cache` 600s tag `trending`/`posts`, lỗi → fallback rỗng an toàn; `metadata.ts`; `trending-page.tsx` 8+4 cột, 3 tab, ghi chú fallback, khối "Bảng này được tính thế nào?", `EmptyState` Matchi); JSON-LD `src/features/seo/trending-jsonld.ts` (`CollectionPage`+`ItemList` giảm dần+`BreadcrumbList`, không `Article`, `null` khi rỗng); rail trang chủ nhận `trendingSnapshots` tuỳ chọn + `delta`; `scripts/audit-a11y.mjs` thêm nhóm `/xu-huong`; `tests/unit/trending.test.tsx` (18) + `tests/unit/trending-queries.test.ts` (4).

**Bước tiếp theo:**
1. Tiếp tục **Phase 2** (P2-09 trang tĩnh: Giới thiệu, Nguyên tắc biên tập, Liên hệ, Bản tin, 404, 500; rồi P2-10 SEO core, P2-11 OG động, P2-12 hiệu năng/a11y) theo `docs/01-PLAN.md` — nhớ tạo nhánh + PR vì `main` đã bảo vệ; Gate 1 chờ brand + orchestrator duyệt `/lab` và QA trình duyệt thật (mục thủ công trong checklist mục 15).
2. Khi có điều kiện: cài Docker Desktop + WSL2 để dựng Supabase local (tuỳ chọn); tạo project Vercel + kết nối GitHub; tạo tài khoản Resend/Upstash khi tới phase cần.
3. Chuẩn bị tài sản trước launch: tên miền, bio/ảnh chủ dự án (xem checklist cuối [docs/00-PROJECT-BRIEF.md](docs/00-PROJECT-BRIEF.md)).

**Lệnh nhanh:** `pnpm dev` · `pnpm check` · `pnpm build` · `pnpm audit:a11y` · `pnpm brand:export` · `pnpm mascot:build` · `pnpm illustrations:build` · `pnpm db:seed` — chi tiết trong [AGENTS.md](AGENTS.md) mục 4.
