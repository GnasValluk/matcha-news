# AGENTS.md — Hợp đồng làm việc cho coding agent

> Đọc file này **trước khi làm bất cứ điều gì** trong repo Matcha @ News.
> Đây là luật chung. Khi mâu thuẫn: yêu cầu trực tiếp của chủ dự án > tài liệu trong `docs/` > file này > sở thích cá nhân của agent.

## 0. Trạng thái hiện tại

- **Giai đoạn:** Phase 0 — Blueprint đã chốt D1–D4 ngày 21/12/2026 (`docs/adr/0001..0004`).
- **Chưa có code, chưa có `package.json`, chưa có database.** Chỉ bắt đầu scaffold khi chủ dự án ra lệnh bắt đầu Phase 0.
- Khi bắt đầu viết code, cập nhật mục "Trạng thái" và mục "Lệnh" trong file này trước.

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

## 4. Lệnh dự kiến (sẽ kích hoạt sau khi scaffold)

```bash
pnpm dev              # chạy local
pnpm build            # build production
pnpm lint             # ESLint
pnpm typecheck        # tsc --noEmit
pnpm test             # unit + integration (Vitest)
pnpm test:e2e         # Playwright
pnpm db:generate      # tạo migration từ schema
pnpm db:migrate       # chạy migration
pnpm db:seed          # seed dữ liệu mẫu
pnpm analyze          # bundle analyzer (khi cần)
```

> Khi scaffold xong, thay mục này bằng lệnh thật đã kiểm chứng.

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
