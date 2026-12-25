# AGENTS.md — Hợp đồng làm việc cho coding agent

> Đọc file này **trước khi làm bất cứ điều gì** trong repo Matcha @ News.
> Đây là luật chung. Khi mâu thuẫn: yêu cầu trực tiếp của chủ dự án > tài liệu trong `docs/` > file này > sở thích cá nhân của agent.

## 0. Trạng thái hiện tại

- **Giai đoạn:** Phase 0 — Foundation ✅ hoàn tất ngày 21/12/2026 (Gate 0 đạt); **P1-01** (test contrast token tự động) ✅; **P1-02** (hệ typography fluid + kiểm tra dấu tiếng Việt) ✅; **P1-03** (chất liệu giấy: grain, washi tape, stamp, mép xé) ✅; **P1-04** (bộ nhận diện: wordmark, favicon, app icon, avatar, OG logo, manifest) ✅; **P1-05** (hồ sơ Matchi: tờ đặc tả, 8 biểu cảm, 6 scene, spot, PNG mặt 512/1024) ✅; **P1-06** (Core UI kit trên Radix primitives + token inverse + `/lab` mục 11) ✅; **P1-07** (editorial components: Masthead, Footer, ArticleCard 5 variant, TrendingList, SectionHeading, Breadcrumb + JSON-LD, TOC, NewsletterForm, SearchDialog + `/lab` mục 12) ✅; **P1-08** (illustration kit 5 trụ cột: 5 cover + PNG OG, 5 spot, 5 pattern, license tự tạo + `/lab` mục 13) ✅; **P1-09** (`/lab` styleguide 15 mục + motion tokens/reduced-motion + checklist QA 12 mục + `pnpm audit:a11y` axe-core/jsdom trong CI) ✅; **P2-01** (schema Phase 2 + RLS baseline) ✅; **P2-02** (seed 15 bài mẫu đủ 5 trụ cột + 6 định dạng, 3 tác giả mẫu, 5 category, 13 tag, 10 media minh hoạ; idempotent, đánh dấu mẫu, noindex) ✅; **P2-03** (renderer Tiptap an toàn) ✅; **P2-04** (trang chủ ISR 300s: hero feature 7 cột tối ưu LCP, cột 5 Matchi `hero-peek` + Matcha chọn + trending top 3, "Đang được nhắc nhiều" fallback biên tập minh bạch, bài mới, 5 chủ đề, newsletter, JSON-LD `CollectionPage`; loader có tag cache `home`/`posts`/`trending` + fallback rỗng an toàn khi thiếu env/DB) ✅; **P2-05** (trang bài viết `/bai-viet/[slug]` SSG + ISR 300s: prose Newsreader, drop cap, TOC sticky/accordion, thanh tiến độ đọc, share/copy link, lưu local, nguồn, ngày cập nhật, tác giả, bài liên quan, JSON-LD `NewsArticle`/`BlogPosting` + `Person`/`ImageObject`/`BreadcrumbList`) ✅; **P2-06** (3 trang `/chu-de/[slug]`, `/tag/[slug]`, `/tac-gia/[slug]` SSG + ISR 300s, phân trang `?page=N` self-canonical qua `src/proxy.ts` rewrite nội bộ sang `/trang/[page]`, breadcrumb 2 cấp, luật index category/tag/author, JSON-LD `CollectionPage`/`ItemList`/`BreadcrumbList` hoặc `ProfilePage`/`Person`/`BreadcrumbList` chỉ khi đủ điều kiện, tag mỏng `noindex, follow` không schema) ✅; **P2-07** (search API `GET /api/search` + trang `/tim-kiem` + dialog ⌘K lazy-load, gõ không dấu/typo nhẹ vẫn khớp, `noindex, follow` ở production, cache 60s, rate limit 30 req/phút/IP hash, 3 test file mới) ✅; **P2-08** (Trending shell `/xu-huong` ISR 600s + tag cache `trending`/`posts`: 3 tab 24 giờ/7 ngày/30 ngày, model thuần fallback biên tập theo `editorialRank` khi chưa đủ ≥ 3 bài đạt ≥ 20 unique views, cắm contract snapshot `TrendingSnapshotSet` cho P4 + delta/`MỚI` 48h, tách riêng "Biên tập chọn", khối "Bảng này được tính thế nào?", ghi chú fallback + empty state Matchi; JSON-LD `CollectionPage`/`ItemList` (giảm dần)/`BreadcrumbList`; rail trang chủ dùng snapshot P4 khi có, mặc định fallback top 5) ✅; **P2-09** (4 trang tĩnh ISR 3600s `/gioi-thieu`, `/nguyen-tac-bien-tap`, `/lien-he`, `/ban-tin` từ module nội bộ `src/content/pages/` + `src/features/static-pages/`: view server 1 `<h1>`/banner/breadcrumb/"Trang liên quan"/newsletter, metadata canonical self/OG/robots theo môi trường; `/lien-he` lấy email `site_settings.contactEmail` → env fallback, chưa có hiển thị minh bạch "Hộp thư chung đang được hoàn thiện"; JSON-LD `AboutPage`/`ContactPage`/`WebPage` + `Organization`/`WebSite`/`BreadcrumbList`; 404 có metadata riêng + Matchi `lost-404` đúng alt + CTA; 500 `error.tsx`/`global-error.tsx` không đọc `error.message`/stack, có Matchi `spilled-tea-500`) ✅. Blueprint đã chốt D1–D4 (`docs/adr/0001..0004`). Phase 2 đang tiếp tục; bước kế tiếp: P2-10 (SEO core: metadata, canonical, robots, JSON-LD `@graph`, sitemap index pages/posts/categories/authors/news, News sitemap, RSS, JSON Feed, `llms.txt`).
- **Đã có code:** Next.js 16 (App Router, Turbopack) + React 19 + TypeScript strict + Tailwind CSS v4 + Radix Primitives (`radix-ui` 1.9.1) + Drizzle 0.45 + Vitest; Supabase CLI 3.7.0 (`supabase/config.jsonc`). Schema Phase 2 trong `src/db/schema.ts` gồm 10 bảng (`profiles`, `media`, `categories`, `tags`, `posts`, `post_tags`, `post_revisions`, `seo_redirects`, `site_settings`, `audit_logs`) + RLS/trigger ở `drizzle/0002_rls_and_triggers.sql`; renderer Tiptap JSON→HTML an toàn ở `src/lib/editor/` + chuẩn hoá tìm kiếm ở `src/lib/search/normalize.ts`; typography 13 vai trò fluid dùng token `src/styles/tokens.css` + 3 font Vietnamese qua `next/font` (`src/app/layout.tsx`); chất liệu giấy CSS/SVG thuần trong `src/styles/texture.css` (grain body, washi tape, stamp, mép xé; `/lab` mục 08); bộ nhận diện trong `public/brand/` (wordmark ngang/dọc sáng+tối, mark, favicon, app icon, avatar, OG 1200×630) sinh bởi `scripts/export-brand-assets.mjs` (`pnpm brand:export`), gắn qua `src/lib/brand.ts` + `src/app/manifest.ts` + `layout.tsx`, xem `/lab` mục 09; bộ linh vật Matchi trong `public/mascot/` (tờ đặc tả, 8 biểu cảm, 6 scene, 3 spot + mặt, PNG mặt 512/1024) sinh bởi `scripts/build-mascot-assets.mjs` (`pnpm mascot:build`), metadata/alt/usage/`MASCOT_RULES` ở `src/lib/mascot.ts`, xem `/lab` mục 10; Core UI kit trong `src/components/ui/` (Button, IconButton, Link, Tag, Stamp, Input, Textarea, Select native, Checkbox, RadioGroup/RadioItem, Dialog, Sheet, Dropdown, Tabs, Toast, Tooltip, Skeleton, EmptyState — Radix cho phần tương tác, form field `useId`/aria, token `--color-inverse-surface`/`--color-on-inverse`, `src/styles/ui.css`), xem `/lab` mục 11; Editorial components trong `src/components/editorial/` (Masthead sticky + Sheet mobile + nav tablet 4 mục, Footer nền tối + Matchi `sleep-footer`, ArticleCard 5 variant `feature`/`sheet`/`clipping`/`note`/`rank`, TrendingList tab 24h/7d/30d + tách biên tập chọn, SectionHeading, Breadcrumb kèm JSON-LD `src/components/seo/json-ld.tsx`, Toc sticky/accordion + IntersectionObserver, NewsletterForm double opt-in, SearchDialog ⌘K/Ctrl+K — `src/lib/site.ts` nav/footer/5 chuyên mục/colophon, `src/lib/date.ts` thêm `getCurrentDate`/`getCurrentSiteYear`, `src/styles/editorial.css`, token inverse/note mới trong `CONTRAST_CHECKS`), xem `/lab` mục 12; bộ minh hoạ 5 trụ cột trong `public/illustrations/` (5 cover SVG 1600×900 + 5 PNG OG 1200×630, 5 spot 320×320, 5 pattern 160×160) sinh bởi `scripts/build-illustration-assets.mjs` (`pnpm illustrations:build`, dùng `sharp` sẵn có, glyph `@` từ app icon), metadata/alt/usage/`ILLUSTRATION_SECTION_KITS`/`ILLUSTRATION_LICENSE`/`ILLUSTRATION_RULES` ở `src/lib/illustrations.ts`, xem `/lab` mục 13; `src/lib/lab-qa.ts` (`LAB_SECTIONS` 15 mục, `QA_CHECKLIST` 12 mục theo `docs/02` §13), `MOTION_TOKENS` trong `src/lib/design-tokens.ts` khớp `tokens.css`, `/lab` mục 14–15 (`motion-showcase.tsx`, `qa-showcase.tsx`, `src/styles/lab.css` chỉ dùng token chuyển động + tắt khi `prefers-reduced-motion`), `scripts/audit-a11y.mjs` (`pnpm audit:a11y`, axe-core + jsdom chạy trên `.next/server/app/lab.html`, `.next/server/app/index.html`, mọi `.next/server/app/bai-viet/**/*.html` và `.next/server/app/{chu-de,tag,tac-gia}/**/*.html` có trong build — bỏ qua khi staging không có DB; fail nếu serious/critical hoặc sai robots/`main`/`h1`/JSON-LD/breadcrumb, gắn CI sau Build); trang chủ P2-04 trong `src/features/home/` (`model.ts` thuần chọn hero theo `featuredRank`/fallback, Matcha chọn 2 note, Bài mới 4 sheet, trending fallback biên tập top 5, 5 chủ đề; `queries.ts` Drizzle + `unstable_cache` tag `home`/`posts`/`trending` revalidate 300s, chỉ `published`/`public`/`published_at <= now()`, thiếu env/DB → empty data an toàn; `home-page.tsx` view server theo art direction §12, `ArticleCard` thêm `featureLayout="stacked"` + `fetchPriority="high"` khi `priority`), JSON-LD trang chủ `src/features/seo/home-jsonld.ts` (`Organization`/`WebSite`+`SearchAction`/`WebPage`+`CollectionPage`/`ItemList`, không `Article`), `parseDateOrNull` ở `src/lib/date.ts`; dữ liệu mẫu P2-02 trong `src/content/seed/` (15 bài mẫu tiếng Việt, đánh dấu `[Bài mẫu]` + callout cảnh báo, `noindex`/`isTrendEligible=false`, nguồn/FAQ rỗng, không `[CẦN KIỂM CHỨNG]`; builder thuần `src/content/seed/build.ts`; `src/db/seed.ts` upsert idempotent `auth.users` mẫu + `profiles` + `media` + `categories` + `tags` + `posts` + `post_tags` + `post_revisions`, `site_settings` id = 1; tác giả mẫu email `@matchanews.example`; đã chạy 2 lần trên Supabase Cloud: 15 bài / 10 media / 5 category / 13 tag / 47 post_tags / 15 revision; `tests/unit/seed-content.test.ts`); bài viết P2-05 trong `src/app/bai-viet/[slug]/page.tsx` (SSG `generateStaticParams` 15 bài published + ISR 300s, `generateMetadata` canonical/OG/robots, `notFound()`), `src/features/article/` (`queries.ts` Drizzle + `unstable_cache` tag `post:{id}`/`posts`/`sitemap` + `React.cache`, thiếu env/DB trả `notFound`), `model.ts` (map record, render lại HTML từ `contentJson` qua renderer P2-03, `dropCap` chỉ khi khối đầu là paragraph bắt đầu bằng chữ cái, bài liên quan chấm điểm cùng category/tag, robots `noindex, follow` cho bài mẫu/noindex trên production), `article-page.tsx` (lưới 12 cột: ray trái share/lưu/folio, nội dung 7 cột `max 68ch`, ray phải TOC sticky; mobile TOC accordion + thanh share đáy), `src/components/article/` (11 component: ArticleHeader, ReadingProgress, Prose, PullQuote, Sidenote, Figure, SourceList, AuthorCard, RelatedPosts, ShareBar, SaveButton), JSON-LD `src/features/seo/article-jsonld.ts` (`NewsArticle` cho `news` / `BlogPosting` còn lại + `Person`/`ImageObject`/`BreadcrumbList`/`Organization`, `FAQPage` chỉ khi có FAQ thật), `src/styles/article.css`; `Toc` thêm prop `variant` để tách landmark mobile/desktop; `src/db/index.ts` pooler dùng `prepare:false`, `max_pipeline:1`, `max:5` (tránh lỗi pipeline treo của `postgres.js` 4.3.0); `tests/unit/article.test.tsx` + `tests/unit/article-queries.test.ts`); chuyên mục/tag/tác giả P2-06 trong `src/app/chu-de/[slug]/page.tsx`, `src/app/tag/[slug]/page.tsx`, `src/app/tac-gia/[slug]/page.tsx` (SSG + ISR 300s, `generateStaticParams`, `generateMetadata`, `notFound()`; trang 1 không đọc tham số truy vấn) và route nội bộ `src/app/{chu-de,tag,tac-gia}/[slug]/trang/[page]/page.tsx` (`dynamicParams = true`, `parsePositiveInt`, trang ≥ 2), `src/proxy.ts` (rewrite `?page=N` N ≥ 2 sang `/trang/N`, giữ URL trình duyệt, bỏ qua trang 1/giá trị lỗi; helper `taxonomyPagedPath` ở `src/features/taxonomy/rewrite.ts`), `src/features/taxonomy/` (`types.ts`; `model.ts` thuần lọc `published`/`public`/`published_at <= now()`, dedupe, sort mới nhất, 10 bài/trang, kẹp vượt trang cuối, indexability dùng `indexability.ts`, social chỉ http(s), avatar cần kích thước; `metadata.ts` title/description/canonical self kèm `?page=`/OG/Twitter/robots theo môi trường + not-found noindex; `queries.ts` Drizzle tuần tự + `React.cache` + `unstable_cache` 300s tag `category:{slug}`/`tag:{slug}`/`author:{slug}` + `posts`/`sitemap`, slug list cho `generateStaticParams`, thiếu env/DB trả `null`/`[]`, chỉ log tên lỗi; `taxonomy-page.tsx` view server: Breadcrumb `includeJsonLd={false}`, 1 `<h1>`, lưới `ArticleCard` `sheet` heading `h3`, `Pagination` crawl được `aria-current="page"` không infinite scroll, `EmptyState` Matchi `search-empty`, hồ sơ tác giả avatar/bio/expertise/social fallback mặt Matchi, `NewsletterForm` `#ban-tin`, Footer, `JsonLd` chỉ khi có graph), `src/components/editorial/pagination.tsx` (`Pagination` ẩn khi ≤ 1 trang, `buildPaginationItems` rút gọn ellipsis khi > 7 trang, nút disabled dùng `aria-disabled` + text thật), JSON-LD `src/features/seo/taxonomy-jsonld.ts` (`CollectionPage`+`ItemList`+`BreadcrumbList` cho category/tag đủ điều kiện; `ProfilePage`+`Person` name/image/description/sameAs/knowsAbout + `BreadcrumbList` cho author đủ điều kiện; tag mỏng/thiếu điều kiện trả `null`; bỏ field rỗng, URL tuyệt đối, `Person @id = {authorUrl}#person` khớp bài viết); `scripts/audit-a11y.mjs` thêm 3 nhóm route taxonomy (kiểm robots production đầy đủ `max-image-preview`, JSON-LD theo loại + không Article); `tests/unit/taxonomy.test.tsx` (29 test) + `tests/unit/taxonomy-queries.test.ts`); search P2-07 trong `src/features/search/` (`types.ts` hằng số + `SearchCandidateRecord`; `model.ts` chuẩn hoá tiếng Việt không dấu/typo nhẹ, xếp hạng + lọc `published`/`public`/`published_at <= now()`, cursor base64url `v1:<offset>`, DTO đầy đủ; `params.ts` Zod strict cho API + lenient cho trang; `queries.ts` 2 pha SQL FTS `simple` + fallback `extensions.word_similarity` pg_trgm, `unstable_cache` 60s tag `posts`, fallback rỗng an toàn, trending suggestions 300s; `api.ts` `createSearchGetHandler`/`GET` trả lỗi `{ error: { code, message } }` không lộ stack/DB, `cache-control` `s-maxage=60`, rate limit 30 req/phút theo IP hash + `Retry-After`; `metadata.ts` canonical self/OG/Twitter + robots `noindex, follow`; `search-page.tsx` SSR form GET, kết quả `ArticleCard sheet`, phân trang cursor, `EmptyState` Matchi, không JSON-LD), routes `src/app/api/search/route.ts` + `src/app/tim-kiem/page.tsx` (`force-dynamic`, `generateMetadata`, không `JsonLd`), `src/lib/search/types.ts` DTO + guard; `src/components/editorial/search-dialog.tsx` fetch `/api/search` debounce 200ms + `AbortController`, `role="status" aria-live="polite"`, giữ chế độ lọc tĩnh khi `searchEndpoint={null}` cho `/lab`; `src/components/editorial/masthead.tsx` lazy-load dialog bằng `next/dynamic` `ssr: false` + hotkey ⌘K/Ctrl+K; `src/features/home/home-page.tsx` truyền `searchTrending`; tests `tests/unit/search.test.tsx`, `tests/unit/search-dialog.dom.test.tsx`, `tests/unit/search-route.test.tsx`); trending P2-08 trong `src/features/trending/` (`types.ts` DTO `TrendingPostRecord`/`TrendingSnapshotRow`/`TrendingSnapshotSet`/`TrendingPageData`; `model.ts` thuần lọc `published`/`public`/`published_at <= now()`, snapshot mới nhất mỗi khung + `MIN_UNIQUE_VIEWS`/`MIN_ELIGIBLE_POSTS` từ `score.ts`, delta theo batch trước hoặc `"new"` trong 48h, fallback `editorialRank` tối đa 10, "Biên tập chọn" tách riêng và loại bài đã có trong bảng thật, `createEmptyTrendingPageData`; `snapshot-source.ts` `loadTrendingSnapshots()` trả rỗng có chủ đích cho tới P4; `queries.ts` Drizzle join category/profile + `unstable_cache` 600s tag `trending`/`posts`, lỗi nguồn/snapshot → fallback an toàn chỉ log tên lỗi; `metadata.ts` title/description 146 ký tự/canonical self/OG-Twitter 1200×630/robots index chỉ production; `trending-page.tsx` server view lưới 12 cột 8+4 sticky, 1 `<h1>`, breadcrumb không JSON-LD riêng, `TrendingList` 3 tab, ghi chú fallback `role="note"`, khối "Bảng này được tính thế nào?", `EmptyState` Matchi `search-empty`, newsletter `#ban-tin`, `JsonLd` có điều kiện), JSON-LD `src/features/seo/trending-jsonld.ts` (`CollectionPage`+`ItemList` `ItemListOrderDescending`+`BreadcrumbList`, không `Article`, `null` khi rỗng), route `src/app/xu-huong/page.tsx` (`revalidate = 600`, `generateMetadata`), home P2-04 nối `trendingSnapshots` tuỳ chọn + `isTrendEligible`/`delta` (fallback cũ giữ nguyên), `TrendingList` empty description theo ngữ cảnh có/không có biên tập chọn; `scripts/audit-a11y.mjs` thêm nhóm `/xu-huong` (robots, 3 tab, tiêu chí, breadcrumb, newsletter, JSON-LD không Article); tests `tests/unit/trending.test.tsx` (18) + `tests/unit/trending-queries.test.ts` (4)); trang tĩnh P2-09 trong `src/content/pages/` (`types.ts` + `gioi-thieu.ts`/`nguyen-tac-bien-tap.ts`/`lien-he.ts`/`ban-tin.ts` + `index.ts`: `StaticPageContent` tiếng Việt có dấu, `metaTitle` + `" | Matcha @ News"` ≤ 65 ký tự, description 120–160, đoạn mở đầu 40–60 từ, `updatedAt` ISO `+07:00`, anchor section unique, giới thiệu đủ 5 trụ cột, nguyên tắc nêu chính sách AI/tự động/sửa sai/tài trợ-affiliate/quyền riêng tư/nguồn, bản tin nêu double opt-in; export `STATIC_PAGES`/`STATIC_PAGE_PATHS`/`STATIC_PAGE_IDS`/`getStaticPageContent` cho P2-10) + `src/features/static-pages/` (`model.ts` thuần `buildStaticPageData` + `normalizeContactEmail`/`resolveContactEmail`; `queries.ts` Drizzle `site_settings` id=1 + `unstable_cache` 3600s tag `site-settings`/`pages`, fallback env `CONTACT_INBOX_EMAIL` → `null`, lỗi chỉ log tên lỗi; `metadata.ts` canonical self/OG-Twitter 1200×630 `BRAND_ASSETS.ogLogo`/robots `siteIsIndexable()`; `static-page-view.tsx` server view 1 `<h1>` + `main#main-content` + Breadcrumb `includeJsonLd={false}` + section anchor + aside "Trang liên quan" + `#ban-tin` `NewsletterForm` + Footer; `error-panel.tsx` panel 500 dùng chung) + JSON-LD `src/features/seo/static-page-jsonld.ts` (`AboutPage` `/gioi-thieu`, `ContactPage` `/lien-he`, `WebPage` 2 trang còn lại + `Organization`/`WebSite`+`SearchAction`/`BreadcrumbList`, `contactPoint` chỉ khi email hợp lệ, không `Article`, không field rỗng; export `STATIC_PAGE_SCHEMA_TYPES`) + route `src/app/{gioi-thieu,nguyen-tac-bien-tap,lien-he,ban-tin}/page.tsx` (`revalidate = 3600`, `generateMetadata`, `/lien-he` async gọi `getSiteContactSettings`, thiếu email hiện "Hộp thư chung đang được hoàn thiện" + link nội bộ, không bịa `mailto`) + `src/app/not-found.tsx` (server, `export const metadata` title "Không tìm thấy trang" + robots theo môi trường, scene Matchi `lost-404` đúng alt, 1 `<h1>`, CTA `/` & `/tim-kiem`, link nhanh, không JSON-LD) + `src/app/error.tsx`/`global-error.tsx` (client boundary chỉ nhận `reset`, không đọc `error.message`/stack, `ErrorPanel` có scene `spilled-tea-500` + "Thử lại"; global tự dựng `<html lang="vi">` + `globals.css`) + `scripts/audit-a11y.mjs` thêm 4 trang tĩnh + `_not-found.html` (kiểm bộ meta robots `noindex` của Next + riêng theo môi trường, scene 404 alt/kích thước, CTA) + tests `tests/unit/static-pages.test.tsx` (27) + `tests/unit/static-pages-queries.test.ts` (6); `/sitemaps/pages.xml` để P2-10.
- **Hạ tầng đã nối:** GitHub public `GnasValluk/matcha-news` — CI xanh, `main` có branch protection (bắt buộc PR + check `Lint · Typecheck · Test · Build` gồm luôn bước `pnpm audit:a11y` sau Build, linear history, cấm force-push/xóa nhánh). Supabase Cloud `MatchaAndNews` (region `ap-southeast-1`, Postgres 17.12) — đã chạy 3 migration: baseline (`pgcrypto`, `pg_trgm`, `citext` trong schema `extensions`), schema Phase 2 (`0001`), RLS + trigger (`0002`); `pnpm db:seed` đã chạy idempotent 2 lần và seed đủ dữ liệu mẫu P2-02.
- **Chưa có:** Supabase local qua Docker (máy dev chưa có Docker/WSL); Playwright/`test:e2e` + QA trình duyệt thật (Phase 5); `pnpm analyze`; tài khoản Vercel/Resend/Upstash thật.
- **Môi trường local:** `.env.local` (đã gitignore) chứa giá trị thật của Supabase project; `.env.example` là mẫu. `getClientEnv()` fail-fast nếu thiếu biến public; mọi môi trường khác `production` tự động `noindex, nofollow`.
- **Mạng máy dev chặn cổng 5432:** `DIRECT_URL` đang dùng chung transaction pooler cổng `6543`; trên mạng cho phép `5432` có thể đổi sang session pooler `:5432`. Postgres pooler + `postgres.js` 4.3.0 dùng `prepare:false`, `max_pipeline:1`, `max:5` trong `src/db/index.ts` (pipeline nhiều truy vấn trên một kết nối gây treo timeout).
- Khi thêm lệnh/tính năng mới, cập nhật mục "Trạng thái" và mục "Lệnh" trong file này.

## 1. Đọc gì trước khi làm

| Loại việc | Phải đọc |
|---|---|
| Bất kỳ | `AGENTS.md`, `docs/00-PROJECT-BRIEF.md`, `docs/01-PLAN.md` |
| UI / design / mascot | `docs/02-DESIGN-SYSTEM.md` |
| Database / API / auth / editor | `docs/03-ARCHITECTURE.md` |
| SEO / trending / analytics / nội dung | `docs/04-SEO-TRENDING.md` |
| Điều phối / nhận task lớn | `docs/05-AGENTS.md` |

## 2. Nguyên tắc bất di bất dịch

### 2.1 Kiến trúc

- **Next.js App Router + TypeScript strict.** Mặc định Server Components; `"use client"` chỉ ở lá tương tác nhỏ nhất có thể.
- **Không dùng MDX cho nội dung do người dùng nhập.** Nội dung lưu dạng Tiptap JSON + HTML đã sanitize theo allowlist. HTML thô từ client không bao giờ được render trực tiếp.
- **Mọi thao tác ghi dữ liệu đi qua server** (Server Actions hoặc Route Handlers), có validate bằng Zod ở biên. Phân quyền kiểm tra ở server là bắt buộc; RLS là lớp bảo vệ bổ sung.
- **Một nguồn sự thật cho schema:** `src/db/schema.ts` + migrations. Không sửa migration đã commit; luôn tạo migration mới.
- **Múi giờ:** lưu UTC trong DB; hiển thị `Asia/Ho_Chi_Minh`. Ngày trong JSON-LD dùng ISO 8601 kèm offset `+07:00`.
- **Slug:** ASCII kebab-case, unique, không đổi sau khi publish nếu không tạo redirect 301 trong bảng `seo_redirects`.
- **Preview / non-production:** luôn `noindex, nofollow`.

### 2.2 Thiết kế

- Chỉ dùng token trong `src/styles/tokens.css` (và mapping Tailwind). **Không hard-code hex, font family, shadow, duration** trong component.
- Font: **Fraunces** (display), **Newsreader** (thân bài), **Be Vietnam Pro** (UI/nhãn). Không thêm font thứ tư nếu chưa được duyệt.
- Không dùng giao diện "template": không glassmorphism, không gradient neon, không bo tròn `rounded-3xl` tràn lan, không emoji làm icon, không animation nảy liên tục.
- Mỗi khung hình tối đa **1–2 chi tiết trang trí** (tape, stamp, torn edge, sticker). Nội dung và khả năng đọc luôn thắng hiệu ứng.
- Màu chữ phải đạt WCAG AA theo bảng contrast trong `docs/02-DESIGN-SYSTEM.md`. `matcha-500` không dùng làm màu chữ trên nền giấy.
- Mọi hiệu ứng chuyển động phải có nhánh `prefers-reduced-motion: reduce`.
- Matchi chỉ xuất hiện ở hero, empty state, 404/500, newsletter, lỗi mạng, footer; **không xuất hiện trong thân bài**, không che chữ, không autoplay âm thanh.
- Ảnh bắt buộc có `alt`, kích thước rõ ràng, credit/nguồn nếu không tự tạo.

### 2.3 SEO & Trending

- Mỗi bài đã publish phải có đủ: title, meta description, canonical, OG image, JSON-LD, URL trong sitemap, mục trong RSS, `datePublished`/`dateModified` khớp nội dung hiển thị.
- **Không index:** `/studio/*`, `/dang-nhap`, `/dang-ky`, `/tim-kiem`, `/lab`, preview, tiện ích không có giá trị tìm kiếm. Tag mỏng (< 3 bài hoặc chưa có mô tả riêng) và category chưa đủ (chưa có mô tả hoặc < 2 bài) phải `noindex, follow`.
- Không tự bịa dữ liệu có cấu trúc (rating, FAQ, author credentials, publisher) khi nội dung không có thật.
- Không auto-publish nội dung do AI tạo. Mọi bài đăng đều qua con người duyệt.
- Không dùng thủ thuật black-hat: doorway pages, mua backlink, nhồi từ khóa, ẩn chữ, cloaking, tự động dịch/ghép bài để tạo trang mỏng.
- Trending score phải **giải thích được**, có chống gian lận (dedupe, rate limit, bot filter), không bán vị trí; mục biên tập ghim phải tách riêng và ghi nhãn rõ.
- Không bao giờ hứa hẹn "top 1 Google". Mục tiêu là tối ưu xác suất bằng kỹ thuật, nội dung và đo lường.

### 2.4 Nội dung & an toàn

- Không bịa nguồn, số liệu, trích dẫn, nhân vật. Thông tin chưa kiểm chứng phải đánh dấu `[CẦN KIỂM CHỨNG]` và không được publish.
- Không đưa secret lên client, log, ảnh chụp hay commit. Chỉ dùng `.env.local` / biến môi trường của nền tảng.
- Upload: giới hạn MIME + dung lượng, re-encode ảnh, tên file ngẫu nhiên; không cho phép SVG do người dùng tải lên.
- Mọi form công khai (đăng ký, newsletter, tìm kiếm, view beacon, đơn cộng tác) phải có rate limit + validate + thông báo lỗi thân thiện.
- Không thêm dependency mới nếu chưa nêu lý do, kích thước bundle và phương án thay thế trong handoff.

## 3. Quy ước code (khi đã scaffold)

- Package manager: **pnpm**. Node: LTS hiện hành tại thời điểm scaffold.
- Import alias: `@/*` → `src/*`.
- Tên file: `kebab-case.tsx` cho component; `camelCase.ts` cho utility; route theo chuẩn Next.js.
- Cấu trúc: `src/app`, `src/components/{ui,editorial,article,mascot,seo,studio}`, `src/features/*`, `src/db`, `src/lib`, `src/styles`, `src/content/seed`, `tests`.
- TypeScript strict; không `any` (nếu bất khả kháng phải có comment lý do và thu hẹp ngay). Ưu tiên `type` cho DTO, `interface` cho props phức tạp.
- Không export component khổng lồ > ~250 dòng; tách theo trách nhiệm.
- Ngày tháng: dùng hàm trong `src/lib/date.ts` (UTC + `Asia/Ho_Chi_Minh`), không gọi `new Date()` rải rác trong component.
- Chuỗi UI tiếng Việt có dấu đầy đủ; nhãn aria tiếng Việt; mã lỗi/log bằng tiếng Anh.
- Comment chỉ viết khi giải thích "vì sao", không mô tả lại code.
- Mỗi thay đổi hành vi đi kèm test (unit hoặc e2e tuỳ mức độ).

## 4. Lệnh thật (đã kiểm chứng ở Phase 0)

```bash
pnpm dev              # chạy local (Next 16 + Turbopack)
pnpm build            # build production
pnpm brand:export     # sinh lại public/brand từ font trong .next (chạy SAU pnpm build; fontkit + sharp là devDependency build-time)
pnpm mascot:build     # sinh lại public/mascot (19 SVG + PNG mặt 512/1024; dùng sharp devDependency, không phụ thuộc .next)
pnpm illustrations:build  # sinh lại public/illustrations (5 cover SVG + 5 PNG OG, 5 spot, 5 pattern; dùng sharp sẵn có, không phụ thuộc .next)
pnpm start            # chạy bản build
pnpm lint             # ESLint flat config (eslint-config-next)
pnpm typecheck        # tsc --noEmit (TypeScript 6.0.3)
pnpm test             # unit test (Vitest) — hiện có tests/unit/**
pnpm test:watch       # Vitest watch
pnpm audit:a11y       # axe-core + jsdom trên .next/server/app/lab.html, index.html, xu-huong.html, {gioi-thieu,nguyen-tac-bien-tap,lien-he,ban-tin}.html, _not-found.html, bai-viet/**/*.html và {chu-de,tag,tac-gia}/**/*.html (chạy SAU pnpm build; fail nếu serious/critical hoặc sai robots/main/h1/JSON-LD/breadcrumb/tab tĩnh/Matchi 404)
pnpm check            # lint + typecheck + test
pnpm format           # Prettier (bỏ qua docs/)
pnpm format:check     # kiểm tra format
pnpm db:generate      # sinh migration từ src/db/schema.ts (drizzle-kit)
pnpm db:migrate       # chạy migration (cần DIRECT_URL/DATABASE_URL thật)
pnpm db:seed          # seed idempotent: site_settings id=1 + dữ liệu mẫu P2-02 (15 bài, 3 tác giả, 5 category, 13 tag, 10 media)
pnpm db:studio        # Drizzle Studio (cần DB)
pnpm exec supabase --version   # Supabase CLI 3.7.0 (devDependency); KHÔNG chạy `supabase start` khi chưa có Docker
```

**Quy trình Git (đã bật branch protection trên `main`):** tạo nhánh → commit → push → mở PR → chờ CI `Lint · Typecheck · Test · Build` xanh → squash merge (linear history). Không push trực tiếp lên `main`.

**Chưa có (sẽ thêm ở phase sau):** `pnpm test:e2e` (Playwright — Phase 5), `pnpm analyze` (bundle analyzer — khi cần), `pnpm test:integration` (cần Postgres test — Phase 2+).

**Ghi chú môi trường:**
- Node ≥ 24, pnpm 12.30.1 (`packageManager` trong `package.json`).
- Bắt buộc có `.env.local` cho `pnpm dev`/`pnpm build` (tối thiểu `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SITE_ENV`). CI tự set `NEXT_PUBLIC_SITE_ENV=staging` để build luôn `noindex`.
- Không hiện thực code trong `src/app/lab/_components/**` thành component nghiệp vụ — đó là UI riêng của styleguide.

## 5. Quy trình làm việc bắt buộc

1. **Nhận task:** xác định task ID trong `docs/01-PLAN.md`, owner agent, phạm vi file được sửa và file không được chạm.
2. **Đọc tài liệu liên quan** và kiểm tra code hiện có trước khi sửa.
3. **Làm nhỏ:** nếu task > 1 ngày hoặc chạm > 2 tầng (UI + DB + SEO), tách thành các bước có thể kiểm chứng và ghi rõ thứ tự.
4. **Thực thi:** thay đổi tối thiểu, đúng pattern xung quanh; không refactor ngoài phạm vi.
5. **Kiểm chứng:** chạy lint, typecheck, test liên quan; với UI chạy thêm kiểm tra responsive, dark mode, keyboard, reduced motion; với SEO kiểm tra JSON-LD/canonical/sitemap.
6. **Handoff:** ghi rõ Done / Evidence / Open issues / Next owner theo mẫu dưới đây. Không tuyên bố "xong" nếu chưa có bằng chứng.

### Mẫu handoff

```md
## Handoff — <task ID> — <agent>
**Đã làm:** ...
**File thay đổi:** ...
**Bằng chứng:** <output lệnh test/lint/build, ảnh chụp, URL kiểm tra>
**Chưa làm / rủi ro:** ...
**Quyết định cần chủ dự án / orchestrator chốt:** ...
**Người kế tiếp:** ...
```

### Giao việc cho subagent

Prompt giao việc phải có đủ: vai trò, mục tiêu, tài liệu phải đọc, phạm vi file được sửa, file không được chạm, ràng buộc thiết kế/SEO/bảo mật, đầu ra mong đợi và mẫu handoff. Không giao 2 agent cùng sửa một file. Agent làm DB/migration là người duy nhất sửa `src/db/schema.ts` và `drizzle/`.

## 6. Definition of Done

Một task chỉ được coi là xong khi:

- [ ] Đúng acceptance criteria trong task/plan.
- [ ] `pnpm lint`, `pnpm typecheck`, test liên quan đều pass (hoặc nêu rõ lý do không chạy được).
- [ ] UI: responsive 360 / 768 / 1440px, dark mode, keyboard, focus ring, contrast AA, reduced motion.
- [ ] SEO (nếu chạm trang public): metadata, canonical, OG, JSON-LD hợp lệ, không `noindex` nhầm.
- [ ] Hiệu năng: không vượt ngân sách JS/CSS/LCP/CLS/INP trong `docs/03-ARCHITECTURE.md`.
- [ ] Bảo mật: không lộ secret, có phân quyền server-side, input được validate.
- [ ] Tài liệu liên quan được cập nhật; có handoff kèm bằng chứng.

## 7. Không được làm

- Tự ý đổi stack, thêm dịch vụ trả phí, đổi font, đổi bảng màu khi chưa được chốt.
- Tự ý publish bài, gửi newsletter, gọi API bên thứ ba tốn phí hoặc xóa dữ liệu thật.
- Chạy migration/nuốt dữ liệu lên môi trường production khi chưa có xác nhận.
- Copy code/bài viết/ảnh có bản quyền mà không ghi nguồn và kiểm tra giấy phép.
- Bỏ qua cảnh báo bảo mật, tắt test, giảm chất lượng để "cho nhanh".
- Tạo cảm giác an toàn giả: không hứa hẹn thứ hạng tìm kiếm, không che giấu việc dùng AI, không bịa số liệu.
