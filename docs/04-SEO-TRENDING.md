# 04 — SEO, Trending & Discovery

**Dự án:** Matcha @ News
**Phiên bản:** 0.1 — Chiến lược SEO, xu hướng & đo lường
**Cập nhật:** 21/12/2026

---

## 0. Mục tiêu & nguyên tắc

**Mục tiêu:** xây một hệ thống giúp mỗi bài viết tử tế có **xác suất cao nhất** được crawl, index, xếp hạng, chọn vào Discover/Top Stories, được trích dẫn bởi AI search và được độc giả đọc trọn vẹn — đồng thời có một bảng xu hướng minh bạch giúp biên tập bắt nhịp câu chuyện đúng lúc.

**Ba trụ cột:**

1. **Kỹ thuật xuất sắc (Technical SEO):** render đúng, index đúng, schema đúng, nhanh, không lỗi.
2. **Nội dung đáng tin & đúng ý định tìm kiếm (Content + E-E-A-T):** trả lời câu hỏi thật, có nguồn, có tác giả thật, có chiều sâu.
3. **Đo lường & học hỏi (Search Console + Trending + Trend Radar):** biết bài nào đang lên, vì sao, và cơ hội tiếp theo ở đâu.

**Nguyên tắc bất di bất dịch:**

- **Không hứa hẹn top 1.** Không ai kiểm soát được thuật toán Google. Ta kiểm soát được chất lượng kỹ thuật, chất lượng nội dung, tốc độ xuất bản, mức độ liên quan và việc học từ dữ liệu.
- **Không black-hat.** Không mua backlink, không doorway page, không nhồi từ khóa, không ẩn chữ, không cloaking, không tự động hoá nội dung mỏng, không fake author/schema.
- **Người đọc trước, bot sau.** Nội dung viết cho người đọc; kỹ thuật giúp bot hiểu đúng nội dung đó.
- **Đo lường phải trung thực.** Phân biệt rõ leading indicators (việc ta làm được) và lagging outcomes (thứ hạng, traffic — chịu nhiều biến số ngoài tầm kiểm soát).
- **Tối ưu có đạo đức.** Không bán vị trí trending; không lợi dụng bi kịch/thảm hoạ để câu view; không tự động publish bằng AI.

---

## 1. Kiến trúc thông tin & URL

### 1.1. Silo nội dung

```
Trang chủ
├─ Thời cuộc            /chu-de/thoi-cuoc        (pillar + hub)
│   ├─ bài news/explainer/radar
│   └─ tags liên quan (chỉ index khi đủ điều kiện)
├─ Văn hoá – Nghệ thuật /chu-de/van-hoa-nghe-thuat
├─ Công nghệ            /chu-de/cong-nghe
├─ Đời sống             /chu-de/doi-song
├─ Góc nhìn             /chu-de/goc-nhin
├─ Xu hướng             /xu-huong                 (bảng xếp hạng + biên tập chọn)
├─ Tác giả              /tac-gia/[slug]
└─ Trang tĩnh           /gioi-thieu, /nguyen-tac-bien-tap, /lien-he, /ban-tin
```

- **Category (trụ cột):** trang hub được tối ưu như một pillar page: mô tả 150–300 từ, bài nổi bật, danh sách bài mới, bài evergreen, internal link tới các bài con. Mỗi bài **bắt buộc** thuộc đúng 1 category chính. Category được index khi có **mô tả riêng** và **≥ 2 bài published**; chưa đủ → `noindex, follow`, không đưa vào sitemap.
- **Tag:** chỉ là lớp phụ trợ, không cạnh tranh với category. Tag page chỉ được index khi có **≥ 3 bài published** và **mô tả riêng** (≥ 80 từ); nếu không → `noindex, follow`, không đưa vào sitemap.
- **Series/collection:** để phase sau; khi có, dùng URL `/series/[slug]` và `ItemList`.

### 1.2. Quy tắc URL

| Quy tắc | Giá trị |
|---|---|
| Dạng bài viết | `/bai-viet/{slug}` |
| Slug | ASCII kebab-case, chữ thường, không dấu, không stop-word thừa, tối đa ~70 ký tự, mô tả nội dung |
| Ví dụ | `/bai-viet/vi-sao-matcha-len-ngoi-mua-he-2026` |
| Không dùng | ID, ngày tháng, tham số loằng ngoằng, đuôi `.html`, viết hoa lẫn lộn |
| Dấu `/` cuối | Không dùng (thống nhất `trailingSlash: false`) |
| Đổi slug sau publish | Bắt buộc tạo 301 trong `seo_redirects`; giữ redirect tối thiểu 12 tháng |
| Bài gỡ publish | 301 tới bài/chủ đề liên quan hoặc 410; không để soft-404 |
| Tham số tracking | Canonical luôn trỏ URL sạch; bỏ qua `utm_*`, `fbclid`... |
| Phân trang | `?page=2` self-canonical, `index, follow`; không canonical về trang 1 |
| Tìm kiếm | `/tim-kiem?q=...` → `noindex, follow` |
| Preview | Token riêng, `noindex, nofollow`, không vào sitemap |

### 1.3. Trang index / không index

| Index | Không index |
|---|---|
| Trang chủ, bài viết published public, category đủ điều kiện (có mô tả + ≥ 2 bài), tag đủ điều kiện (có mô tả + ≥ 3 bài), author có bài + bio, `/xu-huong`, trang tĩnh, `/ban-tin` | `/studio/*`, `/dang-nhap`, `/dang-ky`, `/tim-kiem`, `/lab`, preview, category/tag chưa đủ điều kiện, author chưa có bài, API, file nội bộ |

---

## 2. Technical SEO

### 2.1. Rendering & indexability

- **SSG/ISR** cho bài viết, trang chủ, category, author, trending; HTML đầy đủ trong response đầu (không phụ thuộc JS để hiện tiêu đề/nội dung/chính).
- **On-demand revalidation** khi publish/update/delete; fallback revalidate theo thời gian (bài 3600s, hub 300s, trending 600s).
- **Không chặn Googlebot** bằng robots.txt với CSS/JS/ảnh cần thiết; không lazy-load nội dung chữ.
- **Trạng thái HTTP đúng:** 200 cho trang có nội dung; 404 cho không tồn tại; 301 cho slug cũ; 410 (nếu triển khai được) cho nội dung cố tình gỡ; 5xx chỉ khi lỗi thật.
- **Mobile-first:** cùng nội dung, cùng metadata, cùng structured data trên mobile/desktop.
- **Preview/staging:** `noindex, nofollow` bằng cả metadata lẫn `X-Robots-Tag`; xác minh trước khi mở quyền crawl.
- **JavaScript:** nội dung và link quan trọng có trong HTML server-render; không dùng `#` cho link điều hướng; không infinite scroll cho danh sách bài (dùng phân trang crawl được).

### 2.2. Metadata chuẩn

| Thẻ | Quy tắc | Ví dụ |
|---|---|---|
| `<title>` | Template `{title} \| Matcha @ News`; trang chủ dùng tiêu đề thương hiệu + tagline; bài viết ưu tiên ≤ 60 ký tự hiển thị (tối đa 65) | `Vì sao matcha lên ngôi mùa hè 2026 \| Matcha @ News` |
| `meta description` | 140–160 ký tự, có từ khóa chính + lợi ích/câu hỏi; không trùng lặp giữa các bài | Viết tay từng bài, không auto cắt máy móc |
| `<h1>` | Duy nhất 1 H1/trang; bài viết H1 = tiêu đề chính; không nhồi keyword | — |
| `meta robots` | Bài public: `index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1`; trang mỏng: `noindex, follow`; studio/auth/preview: `noindex, nofollow` | — |
| `link rel=canonical` | Tuyệt đối, HTTPS, đúng host chuẩn, URL sạch; chỉ trỏ khi thực sự trùng nội dung (syndication) | `https://<domain>/bai-viet/{slug}` |
| Open Graph | `og:type=article`, `og:title`, `og:description`, `og:url`, `og:image` (1200×630 + width/height/alt), `og:site_name`, `og:locale=vi_VN`, `article:published_time`, `article:modified_time`, `article:section`, `article:tag` | — |
| Twitter Card | `summary_large_image`, title, description, image, alt | — |
| `html lang` | `vi` (khi có `/en` dùng `hreflang` `vi-VN`, `en`, `x-default`) | — |
| `theme-color` | `#F7F2E7` (light), `#15201A` (dark) | — |
| RSS autodiscovery | `<link rel="alternate" type="application/rss+xml" ...>` trên mọi trang | — |

- **Nguyên tắc vàng:** mọi thông tin trong metadata/structured data phải **khớp với nội dung hiển thị** (tiêu đề, mô tả, ngày, tác giả, ảnh).
- **Không nhồi từ khóa vào title/description; không viết hoa toàn bộ; không dùng tiêu đề gây hiểu lầm (clickbait) để lấy CTR** — vi phạm chính sách Discover/News và làm giảm niềm tin.

### 2.3. Sitemap, feed & robots

| Endpoint | Nội dung | Quy tắc |
|---|---|---|
| `/sitemap.xml` | Sitemap index | Trỏ các sitemap con; chỉ URL canonical, 200, indexable |
| `/sitemaps/pages.xml` | Trang tĩnh quan trọng | `lastmod` thật |
| `/sitemaps/posts.xml` | Tất cả bài published public | `lastmod` = `content_updated_at`; không gồm draft/private/noindex |
| `/sitemaps/categories.xml` | Category indexable | `lastmod` theo bài mới nhất/cập nhật category |
| `/sitemaps/authors.xml` | Author có bài + bio | `lastmod` theo cập nhật hồ sơ/bài |
| `/sitemaps/news.xml` | **News sitemap** | Chỉ bài thời sự publish trong **48 giờ** qua, tối đa **1.000 URL**; `news:publication` (name, language `vi`), `news:publication_date`, `news:title` |
| `/news-sitemap.xml` | Alias của news sitemap | Dùng khi cần khai báo tường minh với công cụ |
| `/rss.xml` | RSS 2.0 | 50 bài mới nhất; `<link>` canonical; `<atom:link rel="self">`; `<pubDate>` RFC 822; `content:encoded` nếu full content |
| `/feed.json` | JSON Feed 1.1 | Cùng dữ liệu với RSS |
| `/robots.txt` | Hướng dẫn crawl | Allow public; disallow `/studio`, `/api/`, `/tim-kiem`, `/dang-nhap`, `/dang-ky`, `/lab`; `Sitemap: https://<domain>/sitemap.xml` |
| `/llms.txt` | Tóm tắt site + link bài tiêu biểu | Không phải yếu tố xếp hạng; bổ trợ AI đọc đúng ngữ cảnh; cập nhật theo tuần/tháng |

- **Không lạm dụng `lastmod`:** chỉ cập nhật khi nội dung thay đổi thực chất; đổi ngày giả để "làm mới" là thủ thuật thiếu trung thực và có thể bị bỏ qua.
- **News sitemap:** chỉ gồm bài thực sự mang tính thời sự (`news`, `radar`, `explainer` thời sự), không đưa bài opinion/evergreen vào cho đủ số.
- **IndexNow (Bing, Yandex, Naver, Seznam):** ping khi publish/update/unpublish; log trạng thái. **Google không dùng IndexNow** — với Google dựa vào sitemap, internal link, GSC và on-demand fetch.
- **Google Search Console:** xác minh domain property; submit sitemap index + news sitemap; dùng URL Inspection API cho URL ưu tiên (có quota) và theo dõi Page indexing; Bing Webmaster Tools tương tự.
- **AI crawler trong robots.txt:** cấu hình theo quyết định của chủ dự án. Gợi ý mặc định: cho phép bot tìm kiếm/trích dẫn có ghi nguồn (`OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`, `Googlebot`, `Bingbot`); cân nhắc chặn bot huấn luyện thuần tuý không tạo traffic (`GPTBot`, `Google-Extended`, `CCBot`, `Bytespider`) nếu muốn bảo vệ nội dung. Ghi rõ chính sách này trong `robots.ts` và Privacy/Editorial policy. Lưu ý: robots.txt là cơ chế tự nguyện, không phải tường lửa.

### 2.4. Hiệu năng & Core Web Vitals

- Ngân sách chi tiết ở `03-ARCHITECTURE.md` mục 13: LCP lab ≤ 1.8s, field p75 ≤ 2.5s; INP ≤ 200ms; CLS ≤ 0.05; JS trang bài ≤ 200KB gzip (sàn framework ~135–140KB + app ≤ 60KB, chốt 26/12/2026); Lighthouse mobile Performance ≥ 90, A11y/Best Practices/SEO ≥ 95.
- Ảnh: `next/image`, AVIF/WebP, `sizes` đúng, `priority` chỉ cho ảnh LCP, luôn có width/height; ảnh bìa 1600×900 nguồn, OG 1200×630.
- Font: Vietnamese + latin subset, `display: swap`, preload có chọn lọc, `size-adjust` fallback.
- Không third-party script nặng trên trang đọc (không chat widget, không SDK mạng xã hội, không popup).
- Kiểm tra CWV trong Lighthouse CI mỗi PR + theo dõi dữ liệu trường (CrUX/PageSpeed) hàng tháng sau launch.

---

## 3. Structured data (JSON-LD)

### 3.1. Cách triển khai

- Một `<script type="application/ld+json">` chứa `@graph` theo trang, dựng bởi hàm thuần `buildJsonLd(page)` (có test snapshot + parse JSON).
- Dùng `@id` ổn định: `https://<domain>/#organization`, `https://<domain>/#website`, `{url}#article`, `{url}#breadcrumb`, `{authorUrl}#person`.
- Chỉ xuất node có dữ liệu thật; bỏ field rỗng; không bịa `aggregateRating`, `review`, `award`, `credential`.
- Ngày giờ ISO 8601 kèm offset `+07:00`; `dateModified` = `content_updated_at`; `datePublished` = `published_at`; khớp với ngày hiển thị trên trang.
- Ảnh trong schema phải là URL tuyệt đối, kích thước ≥ 1200px chiều rộng (tối thiểu 696px cho rich result cũ, nhưng mục tiêu 1200×630/1600×900), tỷ lệ trong khoảng 16:9, 4:3, 1:1.

### 3.2. Bản đồ schema theo trang

| Trang | Loại schema chính | Node bổ sung | Ghi chú |
|---|---|---|---|
| Toàn site (layout) | `Organization`, `WebSite` | `WebSite.potentialAction` (`SearchAction` trỏ `/tim-kiem?q={search_term_string}`) | `Organization.logo` dùng ảnh raster 600×60/512×512; `sameAs` chỉ link thật |
| Trang chủ | `WebPage` + `CollectionPage` | `ItemList` (bài nổi bật), `Organization`, `WebSite` | Không đánh dấu toàn bộ bài như `Article` |
| Bài viết thời sự | `NewsArticle` | `Person` (author), `ImageObject`, `BreadcrumbList`, `Organization` (publisher) | `articleSection`, `keywords` (từ tag/keyword thật) |
| Bài explainer/evergreen/opinion | `BlogPosting` (hoặc `Article` khi phù hợp) | `Person`, `ImageObject`, `BreadcrumbList` | Opinion có thể cân nhắc `OpinionNewsArticle` nếu dùng `NewsArticle` |
| Category / Tag đủ điều kiện | `CollectionPage` | `ItemList`, `BreadcrumbList` | Tag mỏng: trang vẫn noindex, không cần schema |
| Trending | `CollectionPage` | `ItemList` (thứ hạng, `position`), `BreadcrumbList` | Ghi rõ `ItemList.itemListOrder=ItemListOrderDescending` nếu phù hợp |
| Tác giả | `ProfilePage` | `Person` (name, image, description, sameAs, knowsAbout) | Chỉ author có bài + bio |
| Tìm kiếm | `SearchResultsPage` | — | Trang noindex; schema không cần thiết |
| FAQ trong bài | `FAQPage` | — | **Chỉ** khi bài có Q&A thật, hiển thị rõ cho người đọc; không kỳ vọng rich result (Google hạn chế từ 2023) |

### 3.3. Kiểm tra

- Unit test: parse JSON, snapshot cho 5 loại trang, kiểm tra URL tuyệt đối, ngày có offset, không node rỗng.
- Trước launch + mỗi lần đổi template schema: Google Rich Results Test, Schema Markup Validator, kiểm tra thủ công view-source.
- Không để lỗi schema chặn publish: nhưng cảnh báo đỏ trong SEO checklist của studio.

---

## 4. Content SEO & E-E-A-T

### 4.1. Mô hình nội dung: pillar + cluster + formats

| Ý định tìm kiếm | Định dạng | Ví dụ tiêu đề | Ưu tiên |
|---|---|---|---|
| Tin tức "cái gì vừa xảy ra" | Tin ngắn 3 phút / Radar | "Chuyện gì đang xảy ra với giá matcha tháng 12?" | Nhanh, dẫn nguồn, cập nhật |
| Học/hiểu "tại sao, như thế nào" | Explainer / Pillar | "Matcha là gì và vì sao người trẻ quay lại với nó?" | Evergreen, làm mới định kỳ |
| So sánh/lựa chọn | Hướng dẫn có tiêu chí | "Uống matcha buổi nào tốt nhất? So sánh theo nhu cầu" | Evergreen, bảng rõ ràng |
| Cảm xúc/chiều sâu | Phóng sự / Chân dung | "Một ngày ở quán matcha không có wifi" | Thương hiệu, chia sẻ, backlink tự nhiên |
| Quan điểm | Góc nhìn | "Chúng ta không cần thêm một bản tin nữa" | Khác biệt hoá, thảo luận |

- Mỗi trụ cột có **1 pillar page** (category hub hoặc bài flagship) + **5–10 cluster**; mọi cluster link về pillar và pillar link xuống cluster.
- Không tạo trang mới cho mọi biến thể từ khóa; nếu hai bài cùng ý định → gộp/canonical/301.
- **Độ dài không phải KPI.** Ưu tiên trả lời trọn vẹn ý định trong độ dài vừa đủ; bài tin ngắn 300–600 từ hoàn toàn có thể xếp hạng tốt.

### 4.2. SEO Brief (mẫu dùng trong Trend Radar / studio)

```md
# SEO Brief — <tên bài>
- Từ khóa chính: ...
- Từ khóa phụ / câu hỏi liên quan: ...
- Search intent: informational / news / commercial / navigational
- Người đọc & nỗi băn khoăn: ...
- Góc tiếp cận khác biệt của Matcha @ News: ...
- Định dạng & độ dài dự kiến: news / explainer / feature / opinion; ~... từ
- Tiêu đề đề xuất (2–3): ...
- Dàn ý H2/H3: ...
- Câu hỏi bắt buộc phải trả lời: ...
- Nguồn cần kiểm chứng (≥ 2 nguồn độc lập nếu là tin): ...
- Internal link dự kiến (3–5): ...
- External link uy tín: ...
- Hình ảnh / OG / alt: ...
- Schema: NewsArticle / BlogPosting
- CTA / bước tiếp theo cho người đọc: ...
- Ngày cần publish / chu kỳ làm mới: ...
```

### 4.3. Checklist on-page trước khi publish

**Bắt buộc (HARD — thiếu thì không publish):**

- [ ] Trả lời đúng ý định tìm kiếm; đoạn đầu 40–60 từ trả lời trực tiếp câu hỏi chính.
- [ ] Tiêu đề rõ ràng, có từ khóa chính, ≤ 65 ký tự (ưu tiên ≤ 60); không clickbait.
- [ ] Meta description 140–160 ký tự, viết riêng cho bài.
- [ ] Slug ASCII, mô tả nội dung, không đổi sau publish nếu không có 301.
- [ ] Đúng 1 H1; H2/H3 logic, không nhảy cấp; có ít nhất 3 H2 với bài > 800 từ.
- [ ] Có `key takeaways` (3–5 gạch đầu dòng) cho bài explainer/evergreen.
- [ ] ≥ 3 internal link ngữ cảnh (ít nhất 1 link tới pillar/category).
- [ ] ≥ 2 nguồn tham khảo ngoài có link (bài tin/explainer/công nghệ); ghi rõ ngày truy cập.
- [ ] Ảnh bìa + OG image + alt text; caption/credit nếu cần.
- [ ] Tác giả thật + bio; ngày đăng/cập nhật hiển thị và khớp schema.
- [ ] Không còn `[CẦN KIỂM CHỨNG]`, không số liệu/trích dẫn bịa.
- [ ] JSON-LD hợp lệ, canonical đúng, không `noindex` nhầm, OG preview hiển thị đúng tiếng Việt.
- [ ] Không trùng lặp ý định với bài đã có (kiểm tra search nội bộ + GSC).

**Nên có (SOFT — cảnh báo trong checklist):**

- [ ] Từ khóa phụ xuất hiện tự nhiên trong H2/đoạn văn (không nhồi).
- [ ] Bảng so sánh / ví dụ cụ thể / số liệu gốc nếu phù hợp.
- [ ] Câu hỏi thường gặp thật sự (chỉ khi người đọc thực sự hỏi).
- [ ] Trích dẫn chuyên gia/nhân chứng nếu bài cần góc nhìn.
- [ ] Cập nhật ít nhất 1 internal link từ bài cũ liên quan về bài mới (khi publish).
- [ ] Thời gian đọc ước tính hiển thị; TOC cho bài > 1.200 từ.
- [ ] CTA phù hợp (đọc bài liên quan, đăng ký bản tin) — không quá 2 CTA/bài.

### 4.4. Internal linking

- Mỗi bài mới: 3–5 link nội bộ ngữ cảnh; 1 link về category hub; 1–2 link tới bài liên quan thật sự hữu ích.
- Anchor text mô tả nội dung đích (không "bấm vào đây"); đa dạng tự nhiên; không nhồi exact-match.
- Khi publish bài mới, cập nhật 1–2 bài cũ liên quan để thêm link về bài mới (ghi vào checklist publish).
- Không có bài "mồ côi" (orphan): mọi bài phải xuất hiện từ ít nhất một hub/related/internal link.
- `RelatedPosts`: ưu tiên cùng category/tag + điểm liên quan; không tự động chèn link rác.

### 4.5. E-E-A-T & niềm tin

- **Experience – Expertise – Authoritativeness – Trust:** thể hiện qua tác giả thật (ảnh, bio, kinh nghiệm, link mạng xã hội), nguồn rõ ràng, chính sách biên tập, cách sửa sai, thông tin liên hệ.
- **Trang bắt buộc:** Giới thiệu, Nguyên tắc biên tập (bao gồm chính sách AI, sửa sai, tài trợ/affiliate nếu có), Liên hệ, Chính sách bảo mật, Điều khoản.
- **Minh bạch AI:** AI có thể hỗ trợ lên ý tưởng, tra cứu, biên tập; tác giả con người chịu trách nhiệm; ghi chú cuối bài nếu AI đóng góp đáng kể.
- **Sửa sai:** bài có lỗi quan trọng → cập nhật, ghi chú "Đã chỉnh sửa ngày..." ở cuối bài; không âm thầm đổi nội dung làm thay đổi kết luận.
- **Trang tác giả:** `ProfilePage` + `Person` với `sameAs` (chỉ link thật), `knowsAbout`; tác giả chưa có bài/bio → không index.

### 4.6. Cập nhật & làm mới nội dung (freshness)

- **Không đổi ngày để lừa thuật toán.** `dateModified` chỉ đổi khi nội dung thay đổi thực chất (số liệu mới, ví dụ mới, sửa lỗi, bổ sung phần mới).
- **Bài thời sự:** cập nhật trong 24–72 giờ nếu có diễn biến; ghi rõ "Cập nhật lúc ..." và phần "Diễn biến mới".
- **Bài evergreen/pillar:** rà soát mỗi 3–6 tháng hoặc khi GSC có dấu hiệu suy giảm; bổ sung câu hỏi mới, số liệu mới, internal link mới.
- **Bài suy giảm (decay):** impressions/clicks 28 ngày giảm ≥ 30% so với 28 ngày trước và impressions ≥ 200 → đưa vào danh sách làm mới của SEO Cockpit.
- **Hợp nhất (consolidation):** nhiều bài cùng ý định → giữ bài tốt nhất, chuyển nội dung giá trị, 301 các bài còn lại.

---

## 5. Google News, Discover & Top Stories

> Đây là các **điều kiện cần** để có cơ hội xuất hiện, không phải bảo đảm. Google không tiết lộ đầy đủ tiêu chí xếp hạng Discover/Top Stories.

### 5.1. Điều kiện kỹ thuật & nội dung

- **Crawl & index:** trang HTML server-render, URL cố định, không chặn Googlebot; sitemap + News sitemap hoạt động.
- **Bài viết rõ ràng:** tiêu đề mô tả đúng nội dung, không giật tít; có tác giả, ngày đăng/cập nhật, tên toà soạn (Organization), logo publisher.
- **Hình ảnh chất lượng cao:** ảnh bìa ≥ 1200px chiều rộng (khuyến nghị 1600×900), rõ nét, liên quan; `max-image-preview:large`; OG image 1200×630; không dùng ảnh mờ/nhỏ/ghép chữ khó đọc.
- **Trang tin cậy:** About, Contact, Editorial policy, Privacy, Terms; thông tin toà soạn rõ ràng; không nội dung spam, lừa đảo, khiêu dâm, thù địch.
- **Tính thời sự:** bài news/radar/explainer thời sự publish trong 48h có trong News sitemap; cập nhật kịp diễn biến.
- **Discover:** tiêu đề hấp dẫn nhưng trung thực, ảnh lớn chất lượng, nội dung gốc, trải nghiệm mobile tốt, không clickbait/giật gân. Tránh tiêu đề/ảnh gây hiểu lầm hoặc hứa hẹn điều bài không có.
- **Top Stories:** ưu tiên tin nóng, nguồn rõ ràng, cập nhật nhanh, có nhiều bài liên quan cùng chủ đề (topic cluster), được báo khác/người đọc dẫn lại một cách tự nhiên.
- **Theo dõi:** báo cáo Discover trong GSC (Performance → Discover) và báo cáo Google News nếu có; không suy diễn quá mức từ một vài lần hiển thị.

### 5.2. Lưu ý

- Không đăng ký Google Publisher Center thay cho việc tuân thủ chính sách; Publisher Center chỉ là công cụ quản lý nguồn (nếu cần).
- Không dùng kỹ thuật "viết lại tin của báo khác" để lên Top Stories; Google ưu tiên nội dung gốc, có giá trị gia tăng.
- Nếu bị thay đổi hiển thị sau khi Google cập nhật chính sách, ưu tiên đọc tài liệu chính thức và điều chỉnh quy trình biên tập, không chạy theo tin đồn.

---

## 6. AI Search / AEO / GEO

- **Answer-first:** 40–60 từ đầu trả lời thẳng câu hỏi; sau đó mới đi sâu.
- **Key takeaways:** khối 3–5 gạch đầu dòng ở đầu bài explainer/evergreen.
- **Cấu trúc rõ:** H2 dạng câu hỏi, đoạn ngắn, bảng so sánh, định nghĩa thuật ngữ, danh sách bước.
- **Thực thể nhất quán:** tên tác giả, Organization, `sameAs`, mô tả chuyên môn; dùng cùng tên gọi cho thương hiệu và chủ đề.
- **Dữ liệu gốc & trải nghiệm thật:** khảo sát nhỏ, tổng hợp dữ liệu công khai có phân tích, ví dụ địa phương Việt Nam — thứ AI không tự có.
- **Trích dẫn nguồn:** link tới nguồn gốc; không để AI search phải đoán nguồn.
- **`llms.txt`:** cung cấp bản đồ site + link bài tiêu biểu; không kỳ vọng đây là "chìa khoá" xếp hạng, chỉ là tín hiệu hỗ trợ.
- **Đo lường:** theo dõi referral từ ChatGPT, Perplexity, Gemini, Copilot, Google AI Overviews (nếu phân biệt được trong analytics) và branded search tăng; ghi nhận các câu hỏi AI hay trích dẫn để bổ sung nội dung.
- **Không làm:** nhồi câu hỏi kiểu FAQ giả, viết cho máy đọc, tạo hàng loạt trang "A là gì, B là gì" mỏng, mua lượt nhắc thương hiệu.

---

## 7. Hệ thống Trending (bảng xu hướng)

### 7.1. Mục tiêu & nguyên tắc

- **Minh bạch:** công khai tiêu chí; người đọc hiểu vì sao bài đứng đầu.
- **Chống gian lận:** dedupe theo phiên, rate limit, lọc bot, không tính view từ studio/preview/admin.
- **Có kiểm soát biên tập:** "Biên tập chọn" tách riêng khỏi xếp hạng tự động; không bán vị trí.
- **Ổn định & dễ hiểu:** cập nhật theo giờ, không nhảy loạn trong giờ; dữ liệu ít có fallback rõ ràng.
- **Riêng tư:** không lưu IP thô/PII, không fingerprint, không cookie quảng cáo.

### 7.2. Đo lường sự kiện

| Event | Khi nào gửi | Dedupe / giới hạn | Dùng trong score |
|---|---|---|---|
| `view` | Bài hiển thị ≥ 5 giây, tab đang active | 1 lần / (bài, session) / 12 giờ | ✅ `unique_views` |
| `read_complete` | Thời gian tab hiển thị ≥ 60% thời gian đọc ước tính (tối thiểu 15s) **hoặc** đã cuộn ≥ 90% và thời gian hiển thị ≥ 20s | 1 lần / (bài, session) / 24 giờ | ✅ `engaged_reads` |
| `share` | Copy link, native share, chia sẻ mạng xã hội | Tối đa 5 lần / (bài, session) / ngày | ✅ `shares` |
| `newsletter_click` | Click từ bài sang form/đăng ký bản tin | 1 lần / (bài, session) / ngày | ❌ (tín hiệu biên tập) |

- **Session id:** UUID ngẫu nhiên tạo trong `sessionStorage`, không liên kết danh tính; gửi kèm event. Server có thể hash IP + UA + salt ngày để chống lạm dụng nhưng không lưu thô.
- **Cách gửi:** `navigator.sendBeacon` (fallback `fetch` với `keepalive: true`), không chặn tương tác; chỉ gửi khi `document.visibilityState === 'visible'` cho view/read_complete.
- **Client-side:** không gửi event ở studio, preview, trang admin, hay khi render bot (không có JS).
- **Server-side lọc:** từ chối nếu bài không published/public; UA bot pattern; rate limit 60 event/phút/session; bỏ event lạ; kiểm tra `Origin`/`Referer` thuộc domain khi bật.

### 7.3. Công thức điểm

Với mỗi khung thời gian `W ∈ {24h, 7d, 30d}`, xét các bài published public, `is_trend_eligible = true`, có `unique_views(W) ≥ 20`:

```
score = 100 × (0.45×V + 0.25×C + 0.15×S + 0.15×R) × Q
```

| Thành phần | Định nghĩa | Chuẩn hoá |
|---|---|---|
| `V` — Lượt đọc | `unique_views` trong cửa sổ W | Percentile rank trong tập ứng viên (0–1) |
| `C` — Đọc trọn vẹn | Tỷ lệ đọc xong có làm mượt Bayesian: `(engaged_reads + 20×0.40) / (unique_views + 20)` | Percentile rank (0–1) |
| `S` — Chia sẻ | `shares / unique_views × 1000` (lượt chia sẻ trên 1.000 view) | Percentile rank (0–1) |
| `R` — Độ mới | `exp(−ln(2) × age_hours / half_life)`; `age_hours` tính từ `published_at` (hoặc `content_updated_at` nếu bài được cập nhật thực chất? — **chọn `published_at`** để tránh việc sửa bài làm mới điểm) | 0–1 |
| `Q` — Hệ số chất lượng biên tập | Mặc định `1.00`; khoảng `0.80–1.20`; chỉ editor/admin đặt, có audit log; dùng để giảm bài chất lượng thấp hoặc tăng nhẹ bài đặc biệt | Hằng số |

**Half-life `R`:** 24h → 24 giờ; 7d → 72 giờ; 30d → 168 giờ.

**Quy tắc phụ:**

- **Tie-break:** `score` giảm dần → `unique_views` giảm dần → `published_at` mới hơn → `id` tăng dần (tất định).
- **Top N:** 10 bài trên `/xu-huong`; 5 bài trên rail trang chủ (dùng khung 7d).
- **Ngưỡng tối thiểu:** nếu trong một khung có **< 3 bài** đạt ≥ 20 unique views → không hiển thị bảng xếp hạng thuật toán; hiển thị "Biên tập chọn" kèm ghi chú "Bảng xếp hạng tự động sẽ hoạt động khi có đủ dữ liệu đọc".
- **Biên tập chọn (pinned):** hiển thị thành khu vực riêng, ghi nhãn rõ "Do biên tập chọn", không cộng điểm và không đẩy bài khác xuống trong bảng thuật toán.
- **Không dùng view thô từ trang chủ/category** (chỉ view trong trang bài mới tính) để tránh nhiễu.
- **Cửa sổ trượt:** 24h = 24 giờ gần nhất; 7d = 168 giờ; 30d = 720 giờ; tính theo giờ UTC, hiển thị giờ Việt Nam.
- **Cập nhật:** cron `trending-hourly` chạy phút thứ 5 mỗi giờ; snapshot lưu theo `(window, computed_at)`. Public page ISR 600s + revalidate tag sau cron.

### 7.4. Luồng dữ liệu

```
Client (bài viết)                    Server /api/events                 Lưu trữ
─────────────────                    ───────────────────                ───────
session_id + event type  ─────────►  validate (Zod) + origin
                                     bot filter + rate limit
                                     dedupe (Upstash SETNX TTL) ──────► Redis: dedupe key
                                     HINCRBY counters giờ          ──────► Redis hash: stats:{hour}
                                                                       (fallback: Postgres upsert)
Cron hourly (phút 5):
  flush Redis hash → Postgres post_stats_hourly (idempotent upsert, xoá hash đã flush)
  rollup vào post_stats_daily (00:15 giờ VN)
  tính score cho 24h/7d/30d → insert trending_snapshots (cùng computed_at)
  revalidateTag('trending')
Public /xu-huong: đọc snapshot mới nhất mỗi window
```

- **Idempotency:** mỗi lần flush dùng `run_id`/timestamp; nếu cron chạy chồng, advisory lock/Redis lock ngăn ghi trùng; upsert theo khóa `(post_id, bucket_start)`.
- **Retention:** dedupe keys TTL ngắn (12–24h); `post_stats_hourly` giữ 90 ngày; `post_stats_daily` giữ 13 tháng; snapshot giữ 90 ngày.

### 7.5. Hiển thị công khai

- `/xu-huong`: tiêu đề "Đang được nhắc nhiều", tab 24 giờ / 7 ngày / 30 ngày, danh sách `Rank` (số lớn, tiêu đề, category, meta, delta so với kỳ trước nếu có), thời điểm cập nhật "Cập nhật lúc HH:mm, dd/MM/yyyy".
- **Giải thích tiêu chí:** khối "Bảng này được tính thế nào?" ngắn gọn: *"Dựa trên lượt đọc duy nhất, tỷ lệ đọc trọn vẹn, lượt chia sẻ và độ mới của bài. Chúng tôi không bán vị trí. Mục 'Biên tập chọn' do toà soạn chủ động chọn và tách riêng."*
- **Ổn định:** không tự động refresh/nhảy thứ hạng khi đang đọc; chỉ cập nhật khi tải lại trang hoặc theo chu kỳ ≥ 10 phút có thông báo.
- **Dữ liệu ít:** hiển thị fallback biên tập + thông báo thân thiện, không hiện bảng trống.
- **Delta:** chỉ hiển thị khi có snapshot trước đó cùng window; nếu không, hiển thị nhãn "MỚI" cho bài publish trong 48h.
- **Schema:** `ItemList` theo thứ hạng; không đánh dấu `Article` cho toàn bộ danh sách.

### 7.6. Chống gian lận & trường hợp biên

| Tình huống | Xử lý |
|---|---|
| F5 / reload liên tục | Dedupe `view` 12h/session/bài; rate limit |
| Mở nhiều tab | Cùng sessionStorage → cùng session; view chỉ tính 1 lần |
| Bot/crawler | UA filter + rate limit + không có JS; không tính |
| Share ảo | Cap 5/session/bài/ngày; share chỉ tính từ hành động người dùng thật trên UI |
| Bài do editor tự xem | Không gửi event từ studio; event từ tài khoản admin/editor có thể bị loại nếu phát hiện (theo user id khi đăng nhập) |
| Bài cũ bất ngờ viral | Vẫn tính theo `published_at` + half-life; nếu được cập nhật thực chất, biên tập có thể đặt `Q` tối đa 1.2 — không có "reset tuổi" |
| Bài mới chưa có dữ liệu | Chưa vào top thuật toán đến khi đủ 20 unique views; vẫn có thể xuất hiện ở "Bài mới" |
| Traffic thấp | Fallback biên tập; không hiển thị "top" giả |
| Cron lỗi | Trang vẫn dùng snapshot cũ gần nhất; hiển thị "Cập nhật lần cuối ..."; alert cho admin |

### 7.7. Kiểm thử & giám sát

- Unit test công thức với bộ dữ liệu cố định: không view, ít view, 1 bài viral, 1 bài cũ, tie score, thiếu dữ liệu.
- Test dedupe/rate limit bằng request đồng thời; test bot UA.
- Dashboard nội bộ: số event nhận/giờ, tỷ lệ bị loại, số bài đủ ngưỡng, thời điểm snapshot gần nhất, độ lệch tổng view client vs tổng aggregate.
- Alert: cron fail, event volume tăng đột biến bất thường, snapshot cũ > 2 giờ.

---

## 8. Trend Radar (tình báo nội dung)

### 8.1. Nguồn tín hiệu

| Nguồn | Dữ liệu | Tần suất | Cách dùng |
|---|---|---|---|
| **Google Trends RSS VN** (`geo=VN`) | Chủ đề đang lên, traffic ước tính, tin liên quan | Mỗi giờ | Ứng viên trend; lọc theo 5 trụ cột |
| **Google Search Console** | Truy vấn có impressions tăng, vị trí 8–20 ("striking distance"), trang có CTR thấp, truy vấn mới xuất hiện | Hằng ngày (sync) | Cơ hội tối ưu bài có sẵn / viết mới |
| **Tìm kiếm nội bộ** | Truy vấn tăng, truy vấn 0 kết quả | Hằng ngày | Nhu cầu thật của độc giả; gợi ý bài/tag mới |
| **Biên tập / cộng đồng** | Tin nhắn độc giả, mạng xã hội, sự kiện, quan sát của chủ dự án | Liên tục (nhập tay) | Tín hiệu định tính, "matcha radar" |
| **Đối thủ / khoảng trống nội dung** (tuỳ chọn) | Chủ đề được báo lớn đưa tin nhưng thiếu góc nhìn sâu/giải thích | Hằng tuần | Chỉ học cách đặt câu hỏi, không copy nội dung |

> Không dùng dữ liệu GSC nội bộ của người khác; không scrape dữ liệu vi phạm điều khoản; không mua dữ liệu tìm kiếm bất hợp pháp.

### 8.2. Chấm điểm cơ hội

Mỗi tín hiệu/topic được cho điểm 0–5 ở 5 tiêu chí:

| Tiêu chí | Trọng số | Câu hỏi |
|---|---|---|
| Relevance (phù hợp) | 0.30 | Có thuộc 5 trụ cột và giọng Matcha @ News không? |
| Velocity (tốc độ) | 0.25 | Đang tăng nhanh đến mức nào? Còn kịp publish không? |
| Intent fit (đúng ý định) | 0.20 | Người tìm có muốn đọc bài giải thích/phóng sự không, hay chỉ cần tin ngắn? |
| Winnability (khả năng thắng) | 0.15 | Cạnh tranh thế nào? Ta có lợi thế/uy tín/góc nhìn gì? |
| Freshness/Timing | 0.10 | Thời điểm vàng là khi nào? |

```
opportunity_score = 2 × (0.30×Relevance + 0.25×Velocity + 0.20×IntentFit + 0.15×Winnability + 0.10×Freshness)
# thang 0–10
```

- Hiển thị thêm nhãn công sức (`S / M / L`) để biên tập cân đối; không trộn vào điểm.
- Ngưỡng đề xuất: `≥ 7.0` → shortlist; `5.0–6.9` → theo dõi; `< 5.0` → bỏ qua tuần này.
- Điểm do hệ thống đề xuất, **biên tập quyết định** (có thể sửa/ghi đè kèm lý do).

### 8.3. Quy trình vận hành (weekly loop)

1. **Thứ Hai:** cron tổng hợp tín hiệu; Trend Radar hiển thị top 10 cơ hội.
2. **Thứ Hai (30 phút):** biên tập shortlist 3–5 cơ hội; tạo brief (mẫu 4.2) ở trạng thái `brief_created`.
3. **Thứ Ba – Thứ Năm:** viết (người hoặc editorial agent soạn nháp), kiểm chứng nguồn, biên tập.
4. **Trong 24–72 giờ với tin nóng:** publish nếu còn kịp; nếu đã nguội → chuyển thành explainer/evergreen.
5. **Thứ Sáu:** đo lường nhanh (GSC + trending + đọc xong); ghi bài học vào biên bản tuần.
6. **Cuối tháng:** rà soát content decay, cập nhật pillar, làm mới bài cũ.

### 8.4. Ranh giới của AI agent trong Trend Radar

- Được phép: tổng hợp tín hiệu, gợi ý góc tiếp cận, soạn **brief nháp**, soạn **bản nháp bài** (nếu chủ dự án bật), gợi ý tiêu đề/meta, đề xuất internal link.
- Không được phép: tự publish, tự gửi newsletter, bịa nguồn/số liệu/trích dẫn, tạo bài từ nguồn chưa kiểm chứng, đăng nội dung của báo khác mà không có giá trị gia tăng.
- Mọi thông tin chưa xác minh đánh dấu `[CẦN KIỂM CHỨNG]`; biên tập viên con người chịu trách nhiệm cuối cùng.

---

## 9. SEO Cockpit (trong Studio)

### 9.1. Phân hệ

| Phân hệ | Nội dung | Nguồn dữ liệu |
|---|---|---|
| **Tổng quan** | Clicks, impressions, CTR, vị trí trung bình (7/28/90 ngày); số bài published; tỷ lệ index; CWV; sitemap/IndexNow status | GSC, DB, CrUX/PSI (tuỳ chọn) |
| **Cơ hội nội dung** | Striking distance; CTR thấp; bài suy giảm; cannibalization; bài chưa có internal link; bài thiếu meta/alt | GSC + DB |
| **On-page audit** | Checklist từng bài; tiêu đề/meta dài ngắn; từ khóa chính; số internal/external link; nguồn; alt ảnh; schema; ngày cập nhật; noindex/canonical | DB |
| **Kỹ thuật** | Lỗi 404, redirect 301, URL bị loại khỏi index (theo dõi mẫu), sitemap, robots, IndexNow log | DB + GSC |
| **Trend Radar** | Tín hiệu, điểm cơ hội, brief, trạng thái | Trends RSS, GSC, search logs, DB |
| **Báo cáo** | Xuất CSV/JSON; báo cáo tuần tự động qua email (tuỳ chọn) | Tổng hợp |

### 9.2. Định nghĩa các "cơ hội" (công thức gợi ý)

- **Striking distance:** truy vấn có vị trí 8–20, impressions 28 ngày ≥ 50, CTR dưới mức trung bình của vị trí đó → tối ưu title/meta, bổ sung đoạn trả lời, thêm internal link.
- **CTR thấp:** impressions 28 ngày ≥ 500, vị trí trung bình ≤ 10, CTR < 50% mức tham chiếu theo vị trí → viết lại tiêu đề/meta, thêm số liệu/lợi ích rõ ràng (không clickbait).
- **Content decay:** clicks/impressions 28 ngày gần nhất giảm ≥ 30% so với 28 ngày trước, impressions ≥ 200 → làm mới nội dung, cập nhật năm/số liệu, thêm mục mới.
- **Cannibalization:** ≥ 2 URL của site cùng nhận impressions cho một truy vấn (cùng ngày, cùng country) → chọn URL chính, internal link/301/gộp.
- **Thiếu nội dung (content gap):** truy vấn có impressions nhưng không có bài nào nhắm tới hoặc bài nhắm tới có vị trí > 30 → ứng viên Trend Radar/brief.
- **Mức tham chiếu CTR:** bảng nội bộ theo vị trí (cập nhật từ dữ liệu thật của site sau 60–90 ngày); trước đó dùng ngưỡng tham khảo thận trọng, không coi là chân lý.

### 9.3. Đồng bộ Google Search Console

- Service account (read-only) được thêm vào property; lưu private key trong env server.
- Cron `gsc-sync` hằng ngày: lấy dữ liệu 90 ngày gần nhất theo chiều `date`, `query`, `page`, `country`, `device` (và báo cáo Discover nếu có); upsert vào `gsc_query_stats` / `gsc_page_stats`; xử lý phân trang API và quota.
- Giới hạn hiển thị: GSC ẩn truy vấn ít impressions vì lý do riêng tư; cockpit ghi chú rõ.
- Khi API lỗi: giữ dữ liệu cũ, hiển thị cờ "Dữ liệu cập nhật lần cuối lúc ...", không chặn studio/publish.
- **URL Inspection API:** chỉ gọi cho URL ưu tiên (bài mới publish, bài quan trọng) do quota hạn chế; lưu kết quả gần nhất.

---

## 10. Đo lường & KPI

### 10.1. Phân tầng chỉ số

| Nhóm | Chỉ số | Nguồn | Tần suất |
|---|---|---|---|
| **Leading — kiểm soát được** | Số bài publish đúng lịch; % bài đạt checklist SEO; số bài pillar/cluster; số internal link/bài; tốc độ publish tin trending (giờ từ lúc tín hiệu đến publish); số brief Trend Radar được chốt | Nội bộ | Tuần |
| **Technical health** | % URL indexable được index; số lỗi 404/5xx; CWV good; sitemap lỗi; IndexNow success rate | GSC, CI, DB | Tuần/tháng |
| **Visibility** | Impressions, clicks, CTR, vị trí trung bình; số truy vấn top 10/20; Discover clicks | GSC | Tuần/tháng |
| **Engagement** | Tỷ lệ đọc xong; thời gian đọc trung bình; share/1.000 view; tỷ lệ quay lại | First-party + analytics | Tuần/tháng |
| **Growth** | Người đăng ký newsletter mới; open/click rate; organic engaged reads (North Star) | Resend + analytics | Tháng |
| **AI/Social referrals** | Lượt truy cập từ AI search/social; branded search | Analytics + GSC | Tháng |

### 10.2. Lộ trình 90 ngày đầu (mục tiêu gợi ý, không phải cam kết)

| Giai đoạn | Trọng tâm | Mục tiêu gợi ý |
|---|---|---|
| **0–30 ngày** | Index toàn bộ, sửa lỗi kỹ thuật, thiết lập nhịp 3 bài/tuần, 5 pillar rõ ràng | ≥ 90% bài publish được index; 0 lỗi critical; CWV lab đạt; có 12–20 bài nền |
| **30–60 ngày** | Tối ưu on-page theo GSC, internal link, bắt đầu Trend Radar, newsletter | Impressions tăng đều; ≥ 20 truy vấn có impressions; danh sách email ≥ 50 người (nếu có kênh phát) |
| **60–90 ngày** | Làm mới bài cũ, mở rộng cluster, thử tiêu đề/OG dựa trên CTR thấp, đo engaged reads | CTR trung bình ≥ 3–5% (tuỳ ngành); tỷ lệ đọc xong ≥ 45% (bài ngắn) / ≥ 30% (longform); quay lại 30 ngày ≥ 20% |

> Sau 90 ngày, đặt mục tiêu cụ thể dựa trên baseline thật; thứ hạng là kết quả, không phải cam kết.

### 10.3. Nghi thức review

- **Thứ Sáu hằng tuần (30 phút):** GSC 7 ngày, top rising queries, trending, bài publish, radar shortlist, lỗi kỹ thuật.
- **Đầu tháng (60 phút):** content decay, kế hoạch làm mới, internal link, CWV, index coverage, newsletter, pipeline cộng tác viên.
- **Mỗi quý:** content audit (giữ/cập nhật/gộp/301/xoá), technical audit, cập nhật pillar, rà soát chính sách AI/robots.

---

## 11. Checklist SEO

### 11.1. Trước khi publish (studio tự động kiểm + biên tập xác nhận)

- [ ] Tiêu đề, meta, slug, canonical, OG image, alt ảnh.
- [ ] Đoạn mở đầu trả lời câu hỏi chính; key takeaways.
- [ ] Internal link ≥ 3; external source ≥ 2 (bài tin/explainer); nguồn trong `sources`.
- [ ] H1 duy nhất; H2/H3 logic; TOC nếu > 1.200 từ.
- [ ] Không còn `[CẦN KIỂM CHỨNG]`; không lỗi chính tả nghiêm trọng.
- [ ] Ảnh có alt/credit; ảnh bìa ≥ 1200px chiều rộng.
- [ ] Tác giả + bio + ngày tháng khớp schema.
- [ ] JSON-LD preview hợp lệ; không noindex nhầm.
- [ ] Cập nhật internal link từ 1–2 bài cũ (khi publish).
- [ ] Chọn category, tag (chỉ tag thật sự liên quan), article_type, trending-eligible.

### 11.2. Sau khi publish (tự động + kiểm tra)

- [ ] URL trả 200, có trong sitemap + RSS, IndexNow đã gửi (nếu bật).
- [ ] GSC URL Inspection (với bài quan trọng) sau 24–72h.
- [ ] OG preview hiển thị đúng.
- [ ] Theo dõi impressions/CTR sau 7–14 ngày; cập nhật tiêu đề/meta nếu CTR thấp bất thường (không clickbait).
- [ ] Với bài thời sự: cập nhật diễn biến nếu cần; với evergreen: đưa vào lịch rà soát.

### 11.3. Audit định kỳ (hằng tháng)

- [ ] Index coverage: bài quan trọng nào chưa index? Vì sao?
- [ ] 404/redirect: có link nội bộ nào trỏ 404/301 chain không?
- [ ] Canonical/noindex: có bài public nào bị noindex nhầm không?
- [ ] Structured data: lỗi mới trong GSC Enhancement reports.
- [ ] CWV: URL nào "Poor"? nguyên nhân?
- [ ] Nội dung suy giảm: top 10 bài cần làm mới.
- [ ] Internal link: có bài mồ côi mới không?
- [ ] Sitemap/RSS: có bài publish nào bị thiếu không?

---

## 12. Những điều không làm (black-hat & anti-pattern)

- Mua bán backlink, trao đổi link hàng loạt, PBN, spam comment diễn đàn.
- Doorway pages, trang tag/category mỏng cho mọi biến thể từ khóa, trang "A là gì" tự động hàng loạt.
- Nhồi từ khóa, ẩn chữ, cloaking (nội dung khác cho bot và người), chuyển hướng lừa đảo.
- Nội dung copy/rewrite/spin từ báo khác không có giá trị gia tăng; ảnh không có bản quyền.
- Tự động publish bằng AI không qua biên tập; bịa tác giả, bịa trải nghiệm, bịa số liệu, bịa FAQ/rating.
- Đổi ngày `dateModified` giả; xoá bài cũ để né lịch sử; đổi slug không redirect.
- Nhồi schema không khớp nội dung; đánh dấu `FAQPage` cho câu hỏi không hiển thị.
- Popup che nội dung, quảng cáo tự phát, video autoplay có tiếng, infinite scroll không crawl được.
- Mua view/engagement để đẩy trending; chỉnh sửa số liệu trending; bán vị trí "Biên tập chọn" mà không ghi nhãn.

---

## 13. Rủi ro & ứng phó

| Rủi ro | Ứng phó |
|---|---|
| Google cập nhật thuật toán/core update | Bám sát tài liệu chính thức, ưu tiên chất lượng nội dung + trải nghiệm; không chạy theo mẹo; theo dõi GSC để phát hiện sớm |
| Bị phạt thủ công (manual action) | Không black-hat; kiểm tra GSC định kỳ; nếu có → sửa triệt để, giải trình |
| Discover/Top Stories không được chọn | Tối ưu điều kiện cần (ảnh lớn, tiêu đề trung thực, cập nhật nhanh, nội dung gốc); kiên trì, không thao túng |
| AI Overviews làm giảm CTR | Tối ưu answer-first + thương hiệu + trải nghiệm độc giả; đo lường referral AI; tập trung giá trị không thể tóm tắt trong 3 dòng |
| GSC API quota/lỗi | Cache, sync incremental, degrade cockpit; không chặn publish |
| Trend Radar đề xuất lệch hướng | Con người chốt; tiêu chí relevance cao (0.30); review hằng tuần |
| Trending bị spam/nhiễu | Dedupe, rate limit, bot filter, ngưỡng view, Q 0.8–1.2, giám sát bất thường |
| Nội dung mỏng do chạy theo số lượng | Checklist + pillar/cluster + review định kỳ; KPI là engaged reads, không phải số bài |

---

## 14. Tài liệu tham khảo chính thức (cập nhật khi Google thay đổi)

- Google Search Central — Search Essentials, SEO Starter Guide, Helpful Content, Spam Policies, Article/News structured data, Sitemap & News Sitemap, Discover guidelines: `https://developers.google.com/search/docs`
- Schema.org — Article, NewsArticle, BlogPosting, BreadcrumbList, Organization, Person, ItemList, ProfilePage: `https://schema.org`
- IndexNow: `https://www.indexnow.org`
- Google Trends (Việt Nam): `https://trends.google.com/trends/?geo=VN`
- Google Search Console Help & API: `https://support.google.com/webmasters`, `https://developers.google.com/webmaster-tools`

> Tài liệu này là chiến lược nội bộ, không thay thế tài liệu chính thức của Google/Bing. Khi có thay đổi chính sách, cập nhật tài liệu và checklist tương ứng.
