# 02 — Design System & Art Direction

**Dự án:** Matcha @ News
**Phiên bản:** 0.9 — Định hướng thị giác (P1-01, P1-02, P1-03, P1-04, P1-05, P1-06, P1-07, P1-08, P1-09 đã hiện thực)
**Cập nhật:** 22/12/2026

---

## 1. Triết lý thẩm mỹ

> **"Kyoto kissaten × tạp chí giấy indie Việt Nam."**
> Một quán matcha nhỏ trong hiệu sách cũ: giấy washi, mực xanh rêu, hơi trà bay lên, một tờ báo gấp gọn trên bàn gỗ, và một sinh vật nhỏ đang đọc cùng bạn.

### 5 nguyên tắc

1. **Ấm và tĩnh (cozy, không buồn ngủ).** Nền giấy ấm, màu matcha dịu, khoảng thở rộng. Không dùng trắng tinh `#FFFFFF` cho nền chính, không đen tuyền cho chữ.
2. **Dễ thương có tiết chế.** Matchi và các chi tiết thủ công (tape, stamp, mép xé) xuất hiện đúng lúc, đúng chỗ. Mỗi khung hình tối đa **1–2 chi tiết trang trí**.
3. **Biên tập trước, trang trí sau.** Lưới tạp chí rõ ràng, thứ bậc chữ mạnh, ảnh có chủ đích. Nếu hiệu ứng cạnh tranh với nội dung → bỏ.
4. **Thủ công nhưng chính xác.** Nét viền hơi "in" (letterpress), con dấu lệch nhẹ, tape dán không hoàn hảo — nhưng căn lề, khoảng cách, contrast và alignment phải chính xác đến từng pixel.
5. **Nghệ thuật có hệ thống.** Mọi trang đều có "chữ ký" riêng (số kỳ, folio, drop cap, con dấu) nhưng tất cả đến từ cùng một bộ token và component.

### Chống mẫu (anti-patterns)

- Không glassmorphism, không gradient neon, không bóng đổ đen đậm kiểu app.
- Không bo tròn `rounded-3xl` tràn lan; hình chữ nhật giấy hơi bo 4–6px mới là chất liệu chính.
- Không emoji làm icon; không icon nhiều màu; không font script khó đọc.
- Không carousel tự chạy, không parallax nặng, không animation nảy liên tục, không scroll-jacking.
- Không sticker/tape trên mọi card; không texture đè lên vùng chữ dài; không màu mè làm giảm tương phản.
- Không giao diện "AI mặc định": không gradient tím-xanh, không bố cục landing page SaaS, không minh hoạ vector kiểu corporate Memphis.

---

## 2. Nhận diện thương hiệu

### 2.1. Tên & tagline

- **Tên hiển thị:** `Matcha @ News` (giữ khoảng cách quanh `@`; chữ `M`, `N` viết hoa).
- **Tagline chính:** *Tin tức ủ chậm. Góc nhìn chín kỹ.*
- **Chữ ký ngắn:** `ủ chậm — đọc kỹ — nghĩ sâu` (dùng ở footer, newsletter).

### 2.2. Wordmark & logo

- **Wordmark chính:** chữ `Matcha` đặt bằng **Fraunces** (weight ~700, `SOFT` cao, `WONK` bật nhẹ) + ký hiệu `@` được vẽ riêng như **một con dấu tròn matcha có mầm lá** + chữ `News` đặt bằng **Be Vietnam Pro** in hoa nhỏ, giãn chữ nhẹ. Không dùng logo dạng chữ cong tay khó đọc.
- **Logo dọc (cho OG, footer, tem):** `Matcha` / dấu `@` / `NEWS` xếp tầng hoặc kẹp giữa hai đường kẻ mảnh.
- **Khoảng trống an toàn:** tối thiểu bằng chiều cao chữ `M` ở mọi phía.
- **Kích thước tối thiểu:** wordmark ngang ≥ 140px; biểu tượng ≥ 24px.
- **Biểu tượng ứng dụng / favicon:**
  - Favicon 16–32px: ký hiệu `@` lá trà đơn giản trên nền matcha-700 (đọc được ở 16px).
  - App icon 180/512px: mặt Matchi tối giản trên nền matcha-700 bo góc 22%.
- **Nền sử dụng:** trên `paper` dùng bản mực xanh `ink`/`matcha-700`, dấu `@` màu `persimmon-600`; trên nền `matcha-900` dùng bản màu `paper`. Không đặt logo lên ảnh phức tạp nếu không có nền giấy/đệm tương phản.
- **Không làm:** kéo giãn, đổi font, thêm bóng đổ, xoay quá 8°, đổi màu `@` sang màu ngoài bảng, đặt sát mép.

> **Đã hiện thực ở P1-04 (22/12/2026):** asset gốc trong `public/brand/`, sinh lại bằng `pnpm build && pnpm brand:export` (`scripts/export-brand-assets.mjs` — chỉ là devDependency build-time `fontkit` + `sharp`, không vào bundle client). Glyph Fraunces/Be Vietnam Pro được chuyển thành path nên SVG hiển thị độc lập với font; offline không gọi mạng. `src/lib/brand.ts` là nguồn đường dẫn/kích thước/màu; `src/app/layout.tsx` gắn icons + OG/Twitter mặc định; `src/app/manifest.ts` xuất `/manifest.webmanifest`; `/lab` mục 09 trưng bày; `tests/unit/brand.test.ts` khoá kích thước, byte budget, an toàn SVG, palette token và contrast.
>
> | Asset | Kích thước | Dùng cho |
> |---|---|---|
> | `wordmark-horizontal-{light,dark}.svg/.png` | 592×98 (PNG cao 220) | Masthead, OG, ấn phẩm — bản sáng trên `paper`, bản tối trên Quán đêm / `matcha-900` |
> | `wordmark-vertical-{light,dark}.svg/.png` | 282×213 (PNG cao 360) | Tem, footer, ấn phẩm dọc |
> | `mark.svg` + `favicon-16/32.png` | 512 vuông (favicon 16/32) | Favicon SVG/PNG, link rel icon |
> | `app-icon.svg` / `app-icon-square.svg` → `app-icon-192/512.png`, `app-icon-maskable-512.png`, `apple-touch-icon.png` | 180/192/512 vuông | Manifest, Apple touch, maskable (nền tràn viền) |
> | `social-avatar.svg` → `social-avatar-512.png` | 512×512 | Avatar social |
> | `og-logo.svg` → `og-logo-1200x630.png` | 1200×630, 32KB | OG/Twitter mặc định (fallback tĩnh tới P2-11) |
>
> Màu trong SVG chỉ lấy từ primitive trong `tokens.css`; bản tối của wordmark dùng toàn `paper`, bản sáng dùng `ink` + `matcha-700` + dấu `@` `persimmon-600` (đều đạt ≥ AA, đã test).

### 2.3. Con dấu & tem (stamp system)

- Con dấu tròn/elip viền đôi, mực `persimmon-600`, xoay nhẹ −3° đến +2°, có hiệu ứng mực in hơi khuyết (mask noise).
- Nhãn dùng: `MỚI`, `CẬP NHẬT`, `NỔI BẬT`, `MATCHA CHỌN`, `XU HƯỚNG`, `ĐÃ ĐỌC`, `Ủ CHÍN`.
- Mỗi thẻ bài tối đa **một** con dấu. Không dùng con dấu cho mọi bài.

---

## 3. Màu sắc

### 3.1. Bảng màu gốc (primitives)

**Light — "Trang giấy"**

| Token | Hex | Vai trò |
|---|---|---|
| `--paper` | `#F7F2E7` | Nền chính (giấy washi ấm) |
| `--paper-raised` | `#FCF8EF` | Mặt giấy nổi (card, sheet) |
| `--paper-sunk` | `#EEE7D7` | Vùng chìm, nền phụ, viền tape |
| `--ink` | `#1F2A22` | Chữ chính, đường viền đậm |
| `--ink-muted` | `#536257` | Chữ phụ, meta, caption |
| `--matcha-900` | `#243B2B` | Nền đậm, code block, hover primary |
| `--matcha-700` | `#36573F` | Accent chính, nút primary, link |
| `--matcha-600` | `#4E7452` | Accent phụ, success, chữ nhấn |
| `--matcha-500` | `#6F9461` | **Chỉ trang trí**: chart, viền, minh hoạ |
| `--matcha-300` | `#A9C293` | Minh hoạ, nền nhãn nhạt |
| `--matcha-200` | `#C9D9B7` | Focus halo, nền nhấn nhạt |
| `--matcha-100` | `#E4EDD7` | Nền callout/tag nhạt |
| `--hojicha-600` | `#8A5A3C` | Accent nâu trà rang, nhãn Công nghệ |
| `--hojicha-300` | `#D8B48F` | Tape, minh hoạ, viền |
| `--kinako-200` | `#EFE0C2` | Giấy note, tape vàng kem |
| `--persimmon-600` | `#B14A38` | Con dấu, nhấn đỏ son, lỗi, destructive |
| `--line` | `rgba(31, 42, 34, 0.14)` | Viền mảnh 1px |

**Dark — "Quán đêm"** (không phải đảo màu cơ học; là ánh đèn vàng trong quán lúc tối)

| Token | Hex | Vai trò |
|---|---|---|
| `--paper` | `#15201A` | Nền chính xanh rêu tối |
| `--paper-raised` | `#1C2A22` | Mặt giấy nổi |
| `--paper-sunk` | `#101813` | Vùng chìm |
| `--ink` | `#F0E9D8` | Chữ chính (kem ấm, không trắng tinh) |
| `--ink-muted` | `#B7C2B2` | Chữ phụ |
| `--matcha-300` | `#A9C293` | Accent chính trên nền tối |
| `--matcha-400` | `#8FB07B` | Accent phụ |
| `--hojicha-300` | `#D8B48F` | Accent nâu trà |
| `--persimmon-300` | `#E58A77` | Con dấu, lỗi trên nền tối |
| `--line-dark` | `rgba(240, 233, 216, 0.16)` | Viền mảnh |

> Dark mode bật bằng `data-theme="dark"` trên `<html>`, khởi tạo từ `localStorage` + `prefers-color-scheme`, có script inline nhỏ chống nháy trắng. Toggle gọi là **"Quán đêm"** (aria-label: "Bật/tắt chế độ tối").

### 3.2. Token ngữ nghĩa (component chỉ dùng nhóm này)

| Token ngữ nghĩa | Light | Dark |
|---|---|---|
| `--color-bg` | `--paper` | `--paper` (dark) |
| `--color-surface` | `--paper-raised` | `--paper-raised` (dark) |
| `--color-surface-muted` | `--paper-sunk` | `--paper-sunk` (dark) |
| `--color-text` | `--ink` | `--ink` (dark) |
| `--color-text-muted` | `--ink-muted` | `--ink-muted` (dark) |
| `--color-accent` | `--matcha-700` | `--matcha-300` |
| `--color-accent-hover` | `--matcha-900` | `--matcha-200` |
| `--color-on-accent` | `--paper` (light) | `--paper` (dark `#15201A`) |
| `--color-accent-soft` | `--matcha-100` | `#243B2B` |
| `--color-secondary` | `--hojicha-600` | `--hojicha-300` |
| `--color-stamp` | `--persimmon-600` | `--persimmon-300` |
| `--color-border` | `--line` | `--line-dark` |
| `--color-focus` | `--persimmon-600` | `--ink` (dark) |
| `--color-focus-halo` | `--matcha-200` | `rgba(169, 194, 147, 0.35)` |
| `--color-success` | `--matcha-600` | `--matcha-300` |
| `--color-danger` | `--persimmon-600` | `--persimmon-300` |
| `--color-inverse-surface` | `--matcha-900` | `--paper` (dark) |
| `--color-on-inverse` | `--paper` | `--ink` (dark) |
| `--color-on-inverse-muted` | `--matcha-200` | `--ink-muted` (dark) |
| `--color-on-inverse-accent` | `--matcha-300` | `--matcha-300` |
| `--color-focus-on-inverse` | `--matcha-200` | `--matcha-300` |
| `--color-note-surface` | `--kinako-200` | `--kinako-200` |
| `--color-on-note` | `--matcha-900` | `--matcha-900` |
| `--color-on-note-muted` | `--matcha-700` | `--matcha-700` |

### 3.3. Kiểm tra tương phản (đã tính toán)

| Cặp màu | Light trên `paper` / `paper-raised` | Dark trên `paper` / `paper-raised` | Kết luận |
|---|---|---|---|
| `ink` trên nền | 13.32 / 14.03 | 13.84 / 12.36 | AAA — thân bài, tiêu đề |
| `ink-muted` trên nền | 5.78 / 6.09 | 9.07 / 8.10 | AA — meta, caption, chữ phụ |
| `matcha-700` trên nền (light) / `matcha-300` (dark) | 7.26 / 7.64 | 8.64 / 7.71 | AAA — link, accent, nút |
| `matcha-600` trên nền (light) / `matcha-400` (dark) | 4.77 / 5.02 | 6.91 / 6.17 | AA — chỉ dùng chữ ≥ 16px hoặc nhãn đậm |
| `hojicha-600` trên nền (light) / `hojicha-300` (dark) | 5.21 / 5.49 | 8.65 / 7.73 | AA — nhãn, chữ phụ |
| `persimmon-600` trên nền (light) / `persimmon-300` (dark) | 4.82 / 5.07 | 6.57 / 5.87 | AA — lỗi, stamp, nhấn |
| `matcha-500` trên nền giấy | 3.09 / 3.26 | — | **Không dùng cho chữ**; chỉ trang trí |

- Chữ trên nút primary: `--color-on-accent` trên `--color-accent` đạt 7.26 (light) / 8.64 (dark) — AAA.
- Bề mặt đảo (tooltip, toast đậm — P1-06; footer, rail tối — P1-07): `--color-on-inverse` trên `--color-inverse-surface` đạt 10.84 (light) / 13.84 (dark) — AAA. `--color-on-accent` trên `--color-danger` đạt 4.82 (light) / 6.57 (dark) và trên `--color-success` đạt 4.77 (light) / 8.64 (dark) — AA; các cặp này đã khai báo trong `CONTRAST_CHECKS`.
- Token bổ sung ở P1-07 (đã khai báo trong `CONTRAST_CHECKS`): `--color-on-inverse-muted` trên nền đảo 8.12/9.07 (AAA), `--color-on-inverse-accent` 6.24/8.64 (AA), `--color-focus-on-inverse` 8.12/8.64 (UI), `--color-on-note` trên `--color-note-surface` (`kinako-200`) 9.28 (AAA), `--color-on-note-muted` 4.47 (AA). Giấy note giữ màu kem ở cả hai theme; `on-note*` luôn là mực xanh đậm.
- Màu `kinako-200`, `hojicha-300`, `matcha-300` (trên nền sáng) **không dùng làm màu chữ**; chỉ làm nền/trang trí.
- Trạng thái không bao giờ chỉ phân biệt bằng màu: luôn kèm icon/chữ (ví dụ xu hướng tăng có mũi tên + `+3`).
- **Đã tự động hoá (P1-01, 21/12/2026):** `src/lib/contrast.ts` (công thức WCAG 2.x) + `src/lib/token-contrast.ts` đọc trực tiếp `src/styles/tokens.css` và kiểm tra mọi cặp chữ/nền ngữ nghĩa ở cả hai theme trong `pnpm test` (và CI). Bảng kết quả hiển thị tại `/lab` mục 07. Thêm màu/chữ mới phải khai báo cặp trong `CONTRAST_CHECKS`; test sẽ đỏ nếu tụt dưới ngưỡng.

### 3.4. Quy tắc dùng màu

- **Tỷ lệ 70–20–10:** 70% giấy + mực, 20% matcha (nhãn, link, nút), 10% accent (hojicha, persimmon, kinako) làm điểm nhấn.
- Mỗi màn hình chỉ có **một** vùng màu đậm lớn (nút primary, banner, hoặc ảnh bìa) để mắt biết dừng ở đâu.
- Nền giấy không dùng trắng tinh; không dùng đen `#000` cho chữ.
- Hình minh hoạ dùng palette token + tối đa 1 màu accent ngoài bảng (nếu thật cần) và phải được brand duyệt.

---

## 4. Typography

### 4.1. Font family (đã kiểm tra Vietnamese subset)

| Vai trò | Font | Biến thể | Ghi chú |
|---|---|---|---|
| **Display / tiêu đề lớn** | **Fraunces** | Variable, opsz 9–144, wght 300–900; `SOFT` ~50, `WONK` 0–1 | Cá tính biên tập, mềm ấm; dùng cho H1–H3, số thứ hạng, drop cap |
| **Thân bài** | **Newsreader** | Variable, opsz 6–72, wght 300–800 | Đọc dài thoải mái, giàu chất tạp chí; dùng cho đoạn văn, dek, trích dẫn |
| **UI / nhãn / nút** | **Be Vietnam Pro** | 400, 500, 600, 700 | Rõ ràng, hiện đại, tiếng Việt đẹp; dùng cho nav, nút, form, meta, caption |

- Nạp bằng `next/font/google` với `subsets: ['vietnamese', 'latin']`, `display: 'swap'`, CSS variable (`--font-display`, `--font-body`, `--font-ui`) và fallback có `size-adjust` để hạn chế CLS.
- Chỉ preload font thực sự dùng ở above-the-fold (Fraunces cho tiêu đề + Newsreader cho đoạn đầu); không preload cả 3 family × nhiều weight.
- Không thêm font thứ tư khi chưa được duyệt. Icon là SVG, không phải icon font.

### 4.2. Thang chữ

| Token | Font | Size (fluid) | Line-height | Tracking | Dùng cho |
|---|---|---|---|---|---|
| `display-xl` | Fraunces 600–700 | `clamp(3rem, 7vw, 6rem)` | 1.05 | −0.03em | Hero trang chủ |
| `display-lg` | Fraunces 600 | `clamp(2.5rem, 5vw, 4.5rem)` | 1.05 | −0.025em | Feature, tiêu đề section lớn |
| `h1` | Fraunces 600 | `clamp(2rem, 4.2vw, 3.5rem)` | 1.1 | −0.02em | Tiêu đề bài viết |
| `h2` | Fraunces 600 | `clamp(1.5rem, 2.6vw, 2.25rem)` | 1.18 | −0.015em | Heading section, H2 trong bài |
| `h3` | Fraunces 600 | `clamp(1.25rem, 1.8vw, 1.5rem)` | 1.28 | −0.01em | Card title, H3 trong bài |
| `h4` | Be Vietnam Pro 600 | `1rem` | 1.4 | 0 | Nhãn nhóm, tiêu đề phụ nhỏ |
| `dek` | Newsreader 400 | `clamp(1.125rem, 1.6vw, 1.375rem)` | 1.5 | 0 | Đoạn mở đầu, mô tả dưới H1 |
| `body-lg` | Newsreader 400 | `1.1875rem – 1.25rem` (19–20px) | 1.72 | 0 | Thân bài |
| `body` | Newsreader 400 | `1.0625rem – 1.125rem` (17–18px) | 1.65 | 0 | Đoạn văn phụ, mobile body |
| `ui` | Be Vietnam Pro 400–600 | `0.875rem – 1rem` | 1.5 | 0 | Nav, nút, form, meta |
| `label` | Be Vietnam Pro 600–700 | `0.75rem` (12px) | 1.2 | +0.08em, uppercase | Nhãn category, stamp, meta nhỏ |
| `caption` | Be Vietnam Pro 400 | `0.8125rem` (13px) | 1.45 | 0 | Chú thích ảnh, credit, ngày đọc |
| `quote` | Fraunces 500 | `clamp(1.5rem, 2.8vw, 2.25rem)` | 1.25 | −0.015em | Pull quote |

- **Thân bài:** max-width `68ch` (khoảng 700px), căn trái (không justify), đoạn cách nhau `1.1em`, `text-wrap: pretty` cho đoạn và `text-wrap: balance` cho tiêu đề.
- **Tiếng Việt:** line-height tiêu đề không dưới 1.05 để dấu không bị cắt; không đặt `overflow: hidden` sát dòng chữ; kiểm tra bộ ký tự `Ắ Ằ Ẳ Ẵ Ặ Ệ Ổ Ợ Ự Ữ Ỹ ỹ` trên mọi cỡ; tránh letter-spacing âm ở chữ thường có dấu.
- **Italic:** hạn chế với tiếng Việt; mặc định nhấn bằng weight 600 hoặc màu `--color-accent`, chỉ dùng italic sau khi QA kỹ dấu tiếng Việt.
- **Số & ngày:** dùng `font-variant-numeric: tabular-nums` cho số liệu, bảng trending, thống kê.
- **Drop cap:** Fraunces 700, ~4.2 dòng, chỉ bật từ ≥ 768px; ký tự đầu phải là chữ cái tiếng Việt hợp lệ (xử lý cả chữ có dấu).

> **Đã hiện thực ở Phase 0 (token v0, 21/12/2026):** `src/styles/tokens.css` chứa primitive + semantic + thang chữ/khoảng cách/bo góc/bóng/z-index/motion; `src/app/globals.css` ánh xạ sang Tailwind v4 bằng alias riêng để tránh trùng tên token: `bg-page`, `bg-sheet`, `bg-sunk`, `text-ink`, `text-muted`, `text-matcha`, `bg-matcha`, `bg-matcha-soft`, `text-on-matcha`, `text-hojicha`, `text-persimmon`, `border-line`; font: `font-heading` (Fraunces), `font-prose` (Newsreader), `font-sans` (Be Vietnam Pro); cỡ chữ: `text-display-xl` … `text-quote` (line-height/tracking/weight đi kèm). Component chỉ dùng token/utility này, không hard-code hex. Xem trực quan tại `/lab` (noindex). **P1-01 (21/12/2026):** đã bổ sung test contrast tự động cho toàn bộ cặp chữ/nền ngữ nghĩa (light + dark) — `src/lib/contrast.ts`, `src/lib/token-contrast.ts`, `tests/unit/contrast.test.ts`, `tests/unit/token-contrast.test.ts` — và bảng kiểm tra trực quan ở `/lab` mục 07. Bộ token đầy đủ cho button/card/mascot và tinh chỉnh dark sâu hơn sẽ làm cùng P1-06/P1-05 khi có component thật. **P1-02 (22/12/2026):** mọi vai trò chữ có thêm token `--leading-*`, `--tracking-*`, `--weight-*` trong `tokens.css`; `globals.css` ánh xạ `--text-*` 100% về token (không literal); `--type-ui` thành fluid `15–16px`; h4 dùng `Be Vietnam Pro` (`font-sans text-h4`, `base.css` h4 dùng `--font-stack-ui`); font stack fallback `--font-stack-{display,body,ui}`; `layout.tsx` nạp đúng 3 font `vietnamese + latin`, `display: swap`, `adjustFontFallback: true`, fallback `Georgia/Times/serif` & `system-ui/Segoe UI/sans-serif`, chỉ preload Fraunces + Newsreader; `/lab` mục 04–05 hiển thị đủ 29 chữ cái hoa/thường + 60 nguyên âm thanh điệu hoa + 60 thường ở cả 3 font; `tests/unit/typography.test.ts` khoá bất biến này.

---

## 5. Layout, lưới & khoảng cách

### 5.1. Breakpoints

| Token | Min-width | Lưới | Gutter | Margin ngoài |
|---|---|---|---|---|
| `xs` | 0 | 4 cột | 16px | 20px |
| `sm` | 480px | 4 cột | 20px | 24px |
| `md` | 768px | 8 cột | 24px | 32px |
| `lg` | 1024px | 12 cột | 24px | 40px |
| `xl` | 1280px | 12 cột | 32px | 48px |
| `2xl` | 1440px | 12 cột, container giới hạn | 32px | auto |

- Container: `--container-narrow: 760px`, `--container-prose: 720px` (68ch), `--container: 1200px`, `--container-wide: 1320px`.
- Khoảng cách dọc giữa các section: `clamp(64px, 9vw, 128px)`; trong section: 24/32/48px.

### 5.2. Spacing scale (4px base)

`4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128` (px) → token `--space-1` … `--space-32`.

### 5.3. Hình khối, viền, bóng

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--radius-xs` | 2px | Tem, input nhỏ |
| `--radius-sm` | 4px | Nút, card, tag |
| `--radius-md` | 6px | Sheet lớn, dialog |
| `--radius-lg` | 10px | Ảnh bìa, khung minh hoạ |
| `--radius-full` | 999px | **Chỉ** avatar, chấm trạng thái, pill đếm nhỏ |
| `--border-hairline` | 1px solid `--color-border` | Mặc định |
| `--border-strong` | 1.5px solid `--color-text` | Nút secondary, khung nhấn |
| `--shadow-paper` | `0 1px 2px rgba(31,42,34,.06), 0 12px 32px -18px rgba(31,42,34,.25)` | Card nổi nhẹ |
| `--shadow-lift` | `0 2px 0 rgba(31,42,34,.10), 0 18px 36px -20px rgba(31,42,34,.35)` | Hover card, dialog |
| `--shadow-press` | `inset 0 2px 4px rgba(31,42,34,.18)` | Nút khi nhấn |
| `--shadow-print` | `3px 3px 0 rgba(31,42,34,.12)` | Tem/stamp offset (dùng tiết chế) |

- Dark mode: giảm cường độ shadow, tăng viền `--color-border` thay vì đổ bóng đen.
- Z-index: `sticky 20`, `header 30`, `overlay 40`, `dialog 50`, `toast 60`, `tooltip 70`, `grain 80` (lớp grain phủ toàn trang, `pointer-events: none`).

---

## 6. Chất liệu giấy & chi tiết thủ công

| Chi tiết | Cách làm | Giới hạn |
|---|---|---|
| **Giấy (paper base)** | Nền `--paper` + nhiễu grain SVG `feTurbulence` dạng data URI (≤ 2KB) phủ opacity 3–4% light / 4–5% dark; thêm gradient tuyến tính rất nhẹ mô phỏng sợi giấy | Không phủ texture lên vùng chữ dài ở opacity cao; không dùng ảnh nền lớn |
| **Tờ giấy (paper sheet)** | `--color-surface`, viền 1px, radius 4–6px, `--shadow-paper`; mép dưới có thể dày 1px đậm hơn (cảm giác letterpress) | Không bóng kính, không viền kép khắp nơi |
| **Washi tape** | Dải tape SVG/CSS dài 72–120px, cao 20–28px, hai đầu răng cưa nhẹ (`clip-path`), xoay −4° đến +4°, màu `kinako-200`/`matcha-200`/`hojicha-300` với opacity 55–75%, một vài sợi dọc | Tối đa 1–2 tape mỗi khung hình; không dán lên chữ; `aria-hidden` |
| **Con dấu (stamp)** | Hai vòng viền, chữ in hoa, xoay nhẹ, mask nhiễu mực | Tối đa 1 tem/thẻ; không dùng cho mọi trạng thái |
| **Mép xé (torn edge)** | SVG mask răng cưa mềm ở divider hoặc đáy hero | Chỉ dùng ở divider/hero; không cắt ngang thân bài |
| **Folio & số kỳ** | Nhãn nhỏ `MNS · SỐ 01` hoặc số trang ở lề trái/phải trên desktop | Ẩn trên mobile; `aria-hidden` nếu chỉ trang trí |
| **Đánh dấu cọ (brush highlight)** | SVG nét cọ mảnh dưới từ khóa/tiêu đề, màu `matcha-300` hoặc `kinako-200` | 1 lần mỗi màn hình; không làm giảm contrast chữ |
| **Ghi chú bên lề** | Giấy note `kinako-200`/`matcha-100`, tape nhỏ, xoay ±1.5°, nội dung phụ | Chỉ cho callout thật sự phụ; không lạm dụng |
| **Colophon** | Cuối trang: font, màu, lời cảm ơn, "Made with matcha & care", năm | Nhỏ, tinh tế, không chiếm chỗ CTA |

**Quy tắc vàng:** nếu một trang có tape + stamp + torn edge + sticker + highlight cùng lúc → đã quá tay. Chọn **một nhân vật chính** cho mỗi màn hình.

> **Đã hiện thực ở P1-03 (22/12/2026):** `src/styles/texture.css` (import sau `base.css` trong `globals.css`) cung cấp `.washi-tape` (`--kinako/--matcha/--hojicha`, `--short 72px` … `--long 120px`, `--slim 20px`, `--tilt-left/right` ±4°), `.stamp-ink` (`--rect`, `--straight`, `--tilt-right`; viền đôi + mask mực in bằng SVG), `.torn-edge` (`--flip`; màu `--torn-color`) và grain toàn trang qua `body::before` (`z-index: var(--z-grain)` = 80, `pointer-events: none`, ẩn khi `@media print`). Ba asset SVG là data URI nội tuyến ≤ 2KB (không raster/URL ngoài), màu đi từ token; opacity nằm ở token `--texture-grain-opacity` (3.5% light / 4.2% dark) và `--texture-decor-opacity` (1 light / 0.82 dark — tape/stamp/mép xé dịu lại ở Quán đêm). Xem mẫu ở `/lab` mục 08; `tests/unit/texture.test.ts` khoá giới hạn kích thước/xoay/opacity, an toàn SVG và luật dark mode.

---

## 7. Thư viện component

> Tên component là tên gọi thống nhất giữa `brand`, `frontend` và `backend` khi giao việc. Tất cả dùng token ngữ nghĩa, không hard-code.

### 7.1. Core UI (`src/components/ui`)

| Component | Biến thể / trạng thái | Ghi chú thiết kế |
|---|---|---|
| `Button` | `primary`, `secondary`, `ghost`, `danger`; `sm/md/lg`; icon trái/phải; loading; disabled | Primary: nền `--color-accent`, chữ `--color-on-accent`, radius 4px, hover nhấc nhẹ + `--shadow-print`; active nhấn xuống. Loading dùng vòng xoắn nét mảnh kiểu khuấy trà |
| `IconButton` | ghost, outline; size 44×44 tối thiểu | Luôn có `aria-label`; icon SVG 24px, nét 1.5px |
| `Link` | inline, muted, nav | Gạch chân offset 4px, dày 1.5px; hover đổi sang `--color-accent` + animated underline (tôn trọng reduced motion) |
| `Tag` | category, filter, removable | Hình vé giấy nhỏ, radius 4px, **không pill**; category có chấm màu; active dùng nền `--color-accent` |
| `Stamp` | tròn, chữ nhật, xoay nhẹ | `aria-hidden` nếu chỉ trang trí; nếu mang nghĩa ("Mới") thì có text đọc được |
| `Input`, `Textarea`, `Select` | default, focus, error, disabled, with prefix/suffix | Nền `--color-surface`, viền 1px, focus ring; label luôn hiển thị (không placeholder-only); thông báo lỗi gắn `aria-describedby` |
| `Checkbox`, `Radio` | default, checked, error | Vùng bấm ≥ 44px; dấu check nét mực |
| `Dialog`, `Sheet` | modal center, bottom sheet mobile, side sheet studio | Nền giấy, viền mảnh, tiêu đề Fraunces; dùng Radix để bẫy focus, đóng bằng Esc, trả focus |
| `Dropdown`, `Popover` | menu, filter | Mặt giấy nổi, bóng nhẹ, item ≥ 40px |
| `Tabs` | underline, segmented | Underline nét mực; không dùng pill màu mè |
| `Toast` | success, error, info | Góc dưới phải, tự ẩn 5s, có nút đóng; `role="status"`/`alert` |
| `Tooltip` | top/bottom | Nền `--color-inverse-surface`, chữ `--color-on-inverse`, radius 4px |
| `Skeleton` | text, card, image | Nền `--color-surface-muted` với shimmer rất nhẹ (tắt khi reduced motion) |
| `EmptyState` | icon/minh hoạ, tiêu đề, mô tả, CTA | Dùng Matchi scene tương ứng; thân thiện, không đổ lỗi người dùng |
| `Breadcrumb` | — | Ngăn bằng dấu `/` mảnh hoặc lá nhỏ; có JSON-LD `BreadcrumbList` |

> **Đã hiện thực ở P1-06 (22/12/2026):** `src/components/ui/` gồm 19 module + barrel `index.ts` (`Button`, `IconButton`, `Link`, `Tag`, `Stamp`, `Spinner`, `icons`, `field`, `Input`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`/`RadioItem`, `Dialog`, `Sheet`, `Dropdown`, `Tabs`, `Toast`, `Tooltip`, `Skeleton`, `EmptyState`). Tương tác dùng `radix-ui` 1.9.1 (dependency UI duy nhất, theo ADR-0001); `Select` dùng `<select>` native bọc token; `"use client"` chỉ ở module tương tác, `Button`/`Spinner`/`EmptyState` render được từ Server Component. `src/styles/ui.css` chứa overlay `color-mix`, keyframes dialog/sheet/dropdown/tooltip/toast, `.ui-skeleton` và tắt toàn bộ khi `prefers-reduced-motion: reduce`. Token mới `--color-inverse-surface`/`--color-on-inverse` (AAA ở cả hai theme). `/lab` mục 11 trưng bày đủ variant/state tĩnh + bản tương tác; `tests/unit/ui-kit.test.tsx` (16 test: SSR markup, aria/state, guard token/a11y/`"use client"`/dependency). `Breadcrumb`/`Popover` chưa hiện thực trong P1-06 (để P1-07 hoặc phase sau khi có ngữ cảnh sử dụng); `Radio` đã có trong kit qua `RadioGroup`/`RadioItem`. **Cập nhật P1-07:** `Breadcrumb` đã có trong `src/components/editorial/breadcrumb.tsx` (kèm JSON-LD `BreadcrumbList`); `Popover` vẫn chưa cần.

### 7.2. Editorial components (`src/components/editorial`)

| Component | Mô tả | Quy tắc |
|---|---|---|
| `Masthead` | Thanh trên: thứ/ngày tiếng Việt + số kỳ + nút tìm kiếm + "Quán đêm"; hàng chính: wordmark + nav (Trang chủ, Xu hướng, Chủ đề, Bản tin, Giới thiệu) | Sticky phiên bản gọn khi cuộn; mobile dùng `Sheet` menu toàn màn hình |
| `Footer` | Colophon, 3 nhóm link, mạng xã hội, Matchi ngủ trên chồng báo, "Made with matcha & care" | Không nhồi link SEO; chỉ link thật sự hữu ích |
| `ArticleCard` — `Feature` | Bố cục 7/5: ảnh bìa khung giấy + tape, tiêu đề `display-lg`, dek, meta | Dùng 1 lần ở hero trang chủ |
| `ArticleCard` — `Sheet` | Card giấy đứng: ảnh 16:10, category + stamp, tiêu đề `h3`, trích 2–3 dòng, meta | Hover nhấc 2px + tiêu đề gạch chân cọ |
| `ArticleCard` — `Clipping` | Hàng ngang gọn: thumbnail 96–120px + tiêu đề + meta | Dùng cho "Bài mới", related, search results |
| `ArticleCard` — `Note` | Giấy note `kinako-200` + tape + trích lý do biên tập chọn + chữ ký Matchi nhỏ | Chỉ 2–3 thẻ/section "Matcha chọn" |
| `ArticleCard` — `Rank` | Số thứ hạng Fraunces lớn + tiêu đề + meta + delta (`+3`, `MỚI`) | Dùng cho trending & rail |
| `TrendingList` | Danh sách `Rank`, tab 24h/7d/30d, ghi chú tiêu chí + "cập nhật lúc" | Không auto-refresh nhảy số; tách "Biên tập chọn" |
| `SectionHeading` | Nhãn nhỏ + tiêu đề Fraunces + link "Xem tất cả" + nét cọ | Thống nhất toàn site |
| `NewsletterForm` | Lá thư giấy: tiêu đề, mô tả, input email, checkbox đồng ý, nút; trạng thái thành công có Matchi cầm phong thư | Double opt-in; không popup tự động che nội dung |
| `SearchDialog` | Overlay ⌘K: input lớn Fraunces, kết quả nhóm, gợi ý "đang được tìm", phím điều hướng | Mở bằng nút hoặc ⌘/Ctrl+K; đóng Esc; trả focus |
| `TOC` | Mục lục sticky bên phải bài viết, active section theo IntersectionObserver; mobile dạng accordion | `aria-label="Mục lục"`; không che nội dung |
| `Breadcrumb` | Đường dẫn Chủ đề › Bài viết | Kèm JSON-LD |

> **Đã hiện thực ở P1-07 (22/12/2026):** `src/components/editorial/` gồm `masthead.tsx`, `footer.tsx`, `article-card.tsx` (5 variant `feature`/`sheet`/`clipping`/`note`/`rank`), `trending-list.tsx`, `section-heading.tsx`, `breadcrumb.tsx`, `toc.tsx`, `newsletter-form.tsx`, `search-dialog.tsx` + barrel `index.ts`; `src/components/seo/json-ld.tsx` (`JsonLd`, `serializeJsonLd` chống đóng thẻ `<script>`); `src/lib/site.ts` (nav, 3 nhóm link footer, 5 chuyên mục, colophon, chữ ký "ủ chậm — đọc kỹ — nghĩ sâu"); `src/lib/date.ts` thêm `getCurrentDate`/`getCurrentSiteYear`; `src/styles/editorial.css` import sau `ui.css` (hover nhấc thẻ, gạch chân nét cọ, `.masthead-sheet`, `.toc-link`, `.footer-torn` dùng `--color-bg` để mép xé hiện trên nền tối, focus sáng trên nền đảo, tắt chuyển động khi `prefers-reduced-motion`). Token mới `--color-on-inverse-muted`/`--color-on-inverse-accent`/`--color-focus-on-inverse` + cặp giấy note `--color-note-surface`/`--color-on-note`/`--color-on-note-muted` (đã vào `CONTRAST_CHECKS`). Responsive chốt: `<768px` menu `Sheet` toàn màn hình + nút tìm kiếm icon luôn hiện; tablet `768–1023px` hiện nav rút gọn 4 mục đầu; desktop `≥1024px` đủ 5 mục; wordmark mobile 1.75rem (gọn 1.5rem), tablet+ 2.5rem (gọn 2rem). Masthead sticky tự gọn khi cuộn >48px, đổi theme ghi `localStorage` `mn-theme` + `MutationObserver` đồng bộ `aria-pressed`; nhận `activeHref` từ server thay vì hook router. Footer nền tối ở cả hai theme nên luôn dùng wordmark bản mực sáng (`wordmark-horizontal-dark.svg`). `SearchDialog`: ⌘K/Ctrl+K, Esc, trả focus có điều kiện (`isConnected`), Enter trong ô chọn gợi ý active (bỏ qua khi đang IME composing) còn nút "Tìm toàn trang" luôn submit GET `/tim-kiem`, input không `focus:outline-none` để giữ focus ring toàn cục. `NewsletterForm`: validate email + consent, honeypot, `POST /api/newsletter` (double opt-in), trạng thái thành công có Matchi `letter-newsletter`, tiêu đề theo `headingLevel`. `/lab` mục 12 (tĩnh + tương tác, `searchHotkey={false}` vì nhiều demo); `tests/unit/editorial.test.tsx` (20 test: SSR markup, aria/JSON-LD, guard token/a11y/`"use client"`, contract nguồn). Nav "Chủ đề" tạm trỏ `/#chu-de` chờ trang danh mục ở P2-06. Chưa QA trình duyệt thật (axe/Playwright ở Phase 5).

### 7.3. Article components (`src/components/article`)

| Component | Mô tả |
|---|---|
| `ArticleHeader` | Category + stamp, H1, dek, tác giả (avatar + tên + link), ngày đăng/cập nhật (`<time>`), thời gian đọc, nút lưu/chia sẻ |
| `ReadingProgress` | Thanh mảnh 2px trên cùng (nét cọ matcha/persimmon), `aria-hidden`; chỉ chạy phía client |
| `Prose` | Định dạng toàn bộ nội dung bài: heading, đoạn, link, danh sách, trích dẫn, hình, code, bảng, callout, nguồn |
| `PullQuote` | Fraunces 500 lớn, dấu ngoặc kép trang trí mờ, đường kẻ mảnh trên/dưới |
| `Sidenote` | Callout "Ghi chú bên lề" dạng giấy note + tape; trên desktop có thể đặt lề phải, trên mobile inline |
| `Figure` | Ảnh trong khung giấy, caption + credit; tỷ lệ giữ chỗ trước khi load |
| `SourceList` | "Nguồn & đọc thêm": danh sách đánh số, link ngoài có icon, `rel="noopener noreferrer"` |
| `AuthorCard` | Avatar, bio ngắn, link trang tác giả, social; cuối bài |
| `RelatedPosts` | 3 bài liên quan (ưu tiên cùng category/tag), dùng `Sheet`/`Clipping` |
| `ShareBar` | Copy link, Facebook, X, LinkedIn, native share (nếu hỗ trợ); không nhúng SDK mạng xã hội |
| `SaveButton` | Lưu bài: khách dùng `localStorage`, hiển thị trạng thái "Đã lưu"; đồng bộ tài khoản ở phase sau |

### 7.4. Studio components (`src/components/studio`)

- Dùng cùng token nhưng **mật độ cao hơn, trang trí ít hơn**: không tape/stamp lên form, chỉ giữ nền giấy, typography và màu matcha.
- `StudioSidebar` (nền `--matcha-900`, chữ `--paper`), `StudioTopbar`, `StatCard`, `PostTable`, `StatusBadge` (màu + chữ), `EditorShell` (Tiptap + toolbar nổi), `SeoPanel`, `SeoChecklist`, `SerpPreview`, `OgPreview`, `MediaPicker`, `RevisionDrawer`, `TrendRadarTable`, `GscOverview`, `OpportunityList`.
- Editor có **focus mode** (ẩn sidebar, nền giấy rộng, typography giống trang đọc) để chủ dự án viết thoải mái.

---

## 8. Linh vật Matchi

### 8.1. Câu chuyện & ngoại hình

**Matchi** là một viên mochi matcha bé xíu sống trong quán, chuyên ngồi canh tờ báo và khuấy trà giúp bạn. Tên = **Matcha + Mochi**.

- **Thân:** tròn mềm như một viên mochi/viên kem matcha, màu `matcha-300` (bóng) với `matcha-200` (vùng sáng) và `matcha-500` (vùng tối) — chỉ 3 sắc phẳng, không gradient bóng loáng.
- **Đầu:** một **mầm trà non** hai lá màu `matcha-700` mọc trên đỉnh, lay nhẹ khi cử động.
- **Mặt:** mắt hạt đậu màu `ink`, má `kinako-200`/`persimmon-300` rất nhạt, miệng nét mảnh; không có mũi cầu kỳ.
- **Trang phục:** tạp dề giấy màu `paper-raised` với dấu **`@`** thêu màu `persimmon-600` — chi tiết nối với tên thương hiệu.
- **Phụ kiện:** thìa gỗ nhỏ/khăn giấy tùy scene; không mang vũ khí, không đeo kính râm, không mặc đồ hiệu.
- **Tỷ lệ:** đầu–thân gần như một khối (1:1.1), tay chân mập ngắn, cao ~1.2 lần rộng. Khi đứng cạnh chén trà, Matchi chỉ cao bằng nửa chén.
- **Chất liệu nét:** viền `ink` nét tròn 2px (ở cỡ 24px) đến 4px (ở cỡ lớn), hơi rung tay; tô phẳng + grain giấy nhẹ + 2–3 nét gạch bóng. **Không 3D, không render bóng kính, không giống ảnh AI.**

### 8.2. Bộ biểu cảm (8)

| # | Tên | Biểu hiện | Dùng ở |
|---|---|---|---|
| 1 | Tò mò (mặc định) | Mắt mở tròn, đầu nghiêng nhẹ, mầm trà vươn | Hero, nhãn "Matchi" |
| 2 | Vui | Mắt cong hình vòm, má hồng, tay vẫy | Newsletter thành công, chào mừng |
| 3 | Tập trung | Mắt nheo nhẹ, cầm thìa/bút, mầm trà thẳng | Trạng thái đang tải, đang đọc |
| 4 | Suy tư | Tay chống cằm, hơi trà cuộn trên đầu | Gợi ý chủ đề, Trend Radar |
| 5 | Buồn ngủ | Mắt lim dim, ngáp, mầm trà rũ | Footer, chế độ tối, cuối bài |
| 6 | Ngạc nhiên | Mắt mở to, mầm trà dựng đứng | Kết quả bất ngờ, 404 nhẹ nhàng |
| 7 | Tự hào | Tay chống hông, ngực ưỡn, stamp nhỏ | Đã lưu, đã đăng ký, thành tích |
| 8 | Áy náy | Mắt nhìn lệch, giọt mồ hôi, cười gượng | 404, 500, lỗi mạng, lỗi form |

### 8.3. Scene sử dụng (6)

| Scene | Mô tả | Vị trí |
|---|---|---|
| `hero-peek` | Matchi nhìn qua mép một tờ báo lớn, hơi trà bay lên | Hero trang chủ (desktop; mobile bản gọn) |
| `search-empty` | Matchi cầm kính lúp soi bản đồ giấy, đầu nghiêng | Tìm kiếm không có kết quả |
| `lost-404` | Matchi ngồi giữa các tờ báo xếp lộn, cầm bản đồ, bên cạnh chén trà | 404 |
| `letter-newsletter` | Matchi hai tay ôm phong thư có con dấu `@` | Newsletter thành công / CTA bản tin |
| `spilled-tea-500` | Matchi áy náy bên chén trà đổ, tay cầm khăn giấy | 500 / lỗi mạng |
| `sleep-footer` | Matchi ngủ trên chồng báo gấp, mầm trà rũ, chén trà cạnh bên | Footer, trạng thái cuối trang |

**Spot nhỏ (không tính scene):** `matchi-whisk` (loading), `matchi-leaf` (thành công), `matchi-sip` (đang tải thêm), `matchi-face` (avatar tác giả mẫu).

### 8.4. Quy tắc sử dụng

- **Tần suất:** tối đa **1 Matchi scene / khung hình**; ngoại lệ duy nhất là footer (scene ngủ) + một spot nhỏ ở nơi khác nếu thật cần. Không đặt Matchi lên mọi card.
- **Không bao giờ** đặt Matchi trong thân bài, trong bảng dữ liệu, trong editor (trừ sticker hướng dẫn ở empty state), hoặc che CTA/nội dung.
- **Kích thước tối thiểu:** mặt icon 24px; spot 40px; scene 120px (mobile) / 200px (desktop).
- **Khoảng trống an toàn:** bằng 1/2 chiều rộng thân Matchi.
- **Màu:** chỉ dùng palette token. Không đổi màu tạp dề, không thêm phụ kiện ngoài canon khi chưa duyệt.
- **Biến dạng:** không kéo giãn, không lật gương tùy tiện (trừ khi scene cần), không xoay > 8°.
- **Accessibility:** illustration trang trí → `alt=""` + `aria-hidden="true"`; illustration mang nghĩa (empty state, 404) → alt tiếng Việt mô tả ngắn, ví dụ: *"Matchi cầm kính lúp tìm trên bản đồ giấy."*
- **Chuyển động:** mắt chớp mỗi ~6s, hơi trà cuộn 6–8s, mầm trà lay 5s; tất cả dừng khi `prefers-reduced-motion: reduce`. Không nhún nhảy liên tục, không phát sáng.
- **Tinh tế:** Matchi là "người bạn nhỏ trong lề", không phải mascot quảng cáo. Nét vẽ đẹp, tiết chế, đúng chất minh hoạ in.

### 8.5. Bộ asset bàn giao (Phase 1)

- `matchi-character-sheet.svg` (pose gốc, tỷ lệ, bảng màu, nét).
- 8 biểu cảm: `matchi-exp-*.svg`.
- 6 scene: `matchi-scene-*.svg` (có bản rút gọn cho mobile nếu cần).
- Spot: `matchi-spot-whisk.svg`, `matchi-spot-leaf.svg`, `matchi-spot-sip.svg`, `matchi-face.svg`.
- Ứng dụng: favicon (`@` lá trà), app icon (mặt Matchi), watermark OG (một màu, opacity thấp), sticker "Đã đọc".
- Tất cả lưu SVG gốc (viewBox sạch, không nhúng raster, không chứa `<script>`/external href) trong `public/mascot/` hoặc `src/assets/mascot/`; PNG export 512/1024 cho OG/social.

> **Đã hiện thực ở P1-05 (22/12/2026):** `public/mascot/` gồm 19 SVG + 2 PNG, sinh bởi `scripts/build-mascot-assets.mjs` (`pnpm mascot:build`, chỉ dùng `sharp` devDependency sẵn có; glyph `@` lấy từ `public/brand/app-icon.svg`). Metadata đường dẫn/kích thước/alt/usage + `MASCOT_RULES` ở `src/lib/mascot.ts`; `/lab` mục 10 trưng bày tờ đặc tả + 8 biểu cảm + 6 scene + 4 spot; `tests/unit/mascot.test.ts` (7 test). Chưa gắn vào trang public nào — `EmptyState` ở P1-06 đã dùng scene theo ngữ cảnh; chờ P2-09/P2-10; khi gắn phải theo §8.4 (không vào thân bài).
>
> | Nhóm | File | Kích thước |
> |---|---|---|
> | Tờ đặc tả | `matchi-character-sheet.svg` | 960×600 |
> | 8 biểu cảm | `matchi-exp-{curious,happy,focused,thoughtful,sleepy,surprised,proud,apologetic}.svg` | 512×560 |
> | 6 scene | `matchi-scene-{hero-peek,search-empty,lost-404,letter-newsletter,spilled-tea-500,sleep-footer}.svg` | 480×360 |
> | Spot | `matchi-spot-{whisk,leaf,sip}.svg`, `matchi-face.svg` | 96×96 (sip 128×128), mặt 256×256 |
> | PNG | `matchi-face-512.png`, `matchi-face-1024.png` | 512 / 1024 vuông |
>
> Quy ước SVG: viewBox sạch, `role="img"` + `<title>`/`aria-label`, mọi hình là path/shape (không `<text>`, `font-family`, raster hay URL ngoài), màu chỉ từ primitive `tokens.css`.

---

## 9. Minh hoạ, ảnh bìa & hình ảnh

### 9.1. Phong cách minh hoạ

**"Paper-cut editorial":** cắt giấy phẳng nhiều lớp (2–3 lớp), nét mực 1.5–2px hơi rung, mảng màu token, một màu accent, grain giấy nhẹ, có thể thêm họa tiết chấm halftone rất nhỏ. Góc nhìn phẳng 2D, không gian chéo nhẹ kiểu tranh in. Không nhân vật mắt to kiểu anime, không gradient bóng, không phong cách corporate Memphis.

### 9.2. Motif theo trụ cột

| Trụ cột | Motif chính | Motif phụ |
|---|---|---|
| Thời cuộc | Tờ báo gấp, đài radio cũ, bản đồ giấy, đồng hồ quả quýt | Tàu điện, cột mốc, loa giấy |
| Văn hoá – Nghệ thuật | Sách mở, cuộn phim, băng cassette, đèn lồng giấy | Hoa sen, sân khấu giấy, bút lông |
| Công nghệ | Máy tính retro, vệ tinh giấy, dây cáp hoá dây trà | Màn hình CRT, bàn phím, robot giấy |
| Đời sống | Cửa sổ nắng, chậu cây, ấm trà, phong thư | Mèo ngủ, bàn ăn, chăn gấp |
| Góc nhìn | Sổ tay mở, bút máy, hai chiếc ghế đối diện | Khung thoại giấy, cán cân giấy |

### 9.3. 5 mẫu ảnh bìa (cover templates)

1. **Matcha cup** — chén matcha lớn + hơi trà + motif bài viết đặt trong thìa.
2. **Paper collage** — 3 lớp giấy xé + hình minh hoạ chính + tape ở góc.
3. **Editorial frame** — khung kép mảnh, minh hoạ chính giữa, chừa lề rộng kiểu bìa tạp chí.
4. **Pattern + motif** — nền hoạ tiết lá trà/chấm bi nhỏ, một motif lớn lệch tâm.
5. **Typographic poster** — chữ lớn (rút từ tiêu đề) + một motif nhỏ; dùng cho Góc nhìn, trích dẫn.

- Tỷ lệ chuẩn: **1600×900** (16:9) cho ảnh bìa bài; **1200×630** cho OG; **1080×1350** cho social (phase sau).
- Không đặt chữ tiêu đề lên ảnh bìa chính (tránh trùng lặp với H1 và khó đọc trên mobile); riêng OG image có chữ theo template.
- Luôn có `alt` mô tả nội dung ảnh; ảnh trang trí thuần tuý dùng `alt=""`.

> **Đã hiện thực ở P1-08 (22/12/2026):** `scripts/build-illustration-assets.mjs` (`pnpm illustrations:build`, dùng `sharp` sẵn có, không phụ thuộc `.next`) sinh `public/illustrations/`: 5 cover SVG 1600×900 (`cover-{matcha-cup,paper-collage,editorial-frame,pattern-motif,typographic-poster}.svg`) + 5 PNG OG tĩnh 1200×630 (`*-og.png`, ≤ 25KB mỗi file) để dùng làm fallback/OG động; 5 spot 320×320 (`spots/spot-{slug}.svg`) và 5 pattern 160×160 (`patterns/pattern-{slug}.svg`) khớp 5 slug trụ cột. SVG phẳng kiểu paper-cut, không `<text>`/raster/script/href ngoài, màu chỉ từ primitive `tokens.css`; riêng `pattern-motif` lặp tile bằng `<pattern>` nội bộ. Metadata/alt/usage/`ILLUSTRATION_SECTION_KITS`/`ILLUSTRATION_LICENSE` (tác phẩm gốc, không asset bên thứ ba) và `ILLUSTRATION_RULES` nằm ở `src/lib/illustrations.ts`; `/lab` mục 13 trưng bày cover + OG + spot + pattern; `tests/unit/illustrations.test.ts` (6 test).

### 9.4. Ảnh thật (nếu dùng)

- Chỉ dùng ảnh có giấy phép rõ ràng (tự chụp, CC có ghi công, mua bản quyền). Lưu credit + nguồn trong `media.credit`.
- Tông ấm, ít bão hoà, chừa khoảng thở; có thể đặt trong khung giấy + caption.
- Không dùng ảnh AI tạo người thật, sự kiện thật hoặc giả làm ảnh tư liệu. Nếu dùng ảnh minh hoạ AI, phải ghi rõ trong caption/credit và tuân thủ chính sách nội dung.

### 9.5. OG image động

- Kích thước **1200×630**, nền giấy + grain nhẹ, lề 48px, nhãn category + stamp nhỏ, tiêu đề Fraunces tối đa 3–4 dòng (tự co chữ theo độ dài), tên tác giả + ngày, wordmark + watermark Matchi/illustration ở góc.
- Render bằng `next/og` với font Fraunces/Be Vietnam Pro (file tĩnh trong repo); cache immutable theo phiên bản nội dung; fallback ảnh tĩnh nếu render lỗi.
- Bắt buộc test chuỗi tiếng Việt có dấu dài ("Trí tuệ nhân tạo và tương lai của báo chí Việt Nam") để không bị cắt dấu hoặc tràn dòng.
- Bổ sung `og:image:width`, `og:image:height`, `og:image:alt`; Twitter dùng `summary_large_image`.

---

## 10. Chuyển động (Motion)

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--duration-fast` | 120ms | Hover, focus, underline, nhấn nút |
| `--duration-base` | 200ms | Dialog, dropdown, toast, nhấc thẻ 2px |
| `--duration-slow` | 320ms | Sheet, accordion, vào màn hình nhẹ |
| `--duration-ambient` | 7000ms | Hơi trà, mầm trà, chớp mắt (chu kỳ chậm) |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Vào màn hình, hover, đổi trạng thái nhanh |
| `--ease-gentle` | `cubic-bezier(0.3, 0.7, 0.2, 1)` | Nhấc thẻ, mở dialog, chuyển cảnh mềm |

> **Đã hiện thực ở P1-09 (22/12/2026):** giá trị thật nằm trong `src/styles/tokens.css` và `MOTION_TOKENS` (`src/lib/design-tokens.ts`); `/lab` mục 14 trưng bày bảng token + mẫu vào màn hình / nhấc thẻ / ambient, với `src/styles/lab.css` chỉ dùng `var(--duration-*)` + `var(--ease-*)` và tắt toàn bộ animation/transition khi `prefers-reduced-motion: reduce`. `src/styles/base.css`, `ui.css`, `editorial.css`, `lab.css` đều có nhánh reduced-motion.

- **Nguyên tắc:** chuyển động để giải thích quan hệ nhân–quả hoặc tạo cảm giác giấy, không để "cho vui". Không bounce lò xo tràn lan; không animation lặp gây mất tập trung khi đang đọc.
- **Hover card:** nhấc 2px + bóng tăng nhẹ trong 140–220ms; tiêu đề gạch chân kiểu nét cọ.
- **Dialog/Sheet:** fade + scale từ 0.98 → 1 (dialog) hoặc trượt từ cạnh (sheet), 180–240ms.
- **Page transition:** tùy chọn, dùng View Transitions API (progressive enhancement), fade 180ms; không chặn điều hướng.
- **Ambient:** hơi trà, mầm trà, chớp mắt; tạm dừng khi tab ẩn/ngoài viewport; **tắt hoàn toàn** khi `prefers-reduced-motion: reduce`.
- **Không dùng:** parallax theo cuộn, scroll-jacking, carousel tự chạy, video nền tự phát, hiệu ứng lật 3D, loading spinner quá 1s mà không có skeleton.

---

## 11. Accessibility (mục tiêu WCAG 2.2 AA)

- **Tương phản:** mọi cặp chữ/nền đạt AA (bảng ở mục 3.3); không dùng màu làm tín hiệu duy nhất.
- **Bàn phím:** mọi chức năng dùng được không cần chuột; thứ tự focus logic; skip link "Bỏ qua tới nội dung chính"; focus ring rõ trên cả nền sáng/tối (`outline: 2px solid var(--color-focus); outline-offset: 2px; box-shadow: 0 0 0 4px var(--color-focus-halo)`).
- **Vùng bấm:** tối thiểu 44×44px trên mobile (WCAG 2.2 target size); icon button có padding đủ.
- **Ngữ nghĩa:** `header/nav/main/article/aside/footer`, mỗi trang một `h1`, heading không nhảy cấp; `<time datetime>`; `lang="vi"`.
- **Hình ảnh:** alt có nghĩa hoặc rỗng nếu trang trí; ảnh bìa có alt mô tả; caption/credit liên kết bằng `figure`/`figcaption`.
- **Form:** label hiển thị; lỗi cụ thể, gắn `aria-describedby` + `aria-invalid`; không tự xoá dữ liệu khi lỗi; thông báo thành công qua `role="status"`.
- **Dialog/Menu:** dùng Radix primitives; bẫy focus; Esc đóng; trả focus về nút mở.
- **Chuyển động:** tôn trọng `prefers-reduced-motion`; không auto-play media có tiếng; nếu có embed video phải có phụ đề.
- **Co giãn:** zoom 200% không vỡ layout; reflow ở 320px không cuộn ngang; vùng chữ không bị cắt khi tăng cỡ chữ.
- **Đọc:** thân bài 19–20px desktop, 17–18px mobile; line-height 1.7; dòng không quá 68ch; không căn đều hai bên.
- **Dark mode:** kiểm tra lại toàn bộ contrast, ảnh, placeholder, disabled state, biểu đồ trending.
- **Kiểm thử:** axe tự động trong CI + kiểm tra thủ công bàn phím + trình đọc màn hình (VoiceOver iOS/NVDA) trước launch.

---

## 12. Hành vi responsive theo trang

| Trang / khu vực | Desktop (≥ 1024px) | Tablet (768–1023px) | Mobile (< 768px) |
|---|---|---|---|
| **Masthead** | Thanh trên + hàng chính đầy đủ; sticky gọn khi cuộn | Rút gọn nav còn 4 mục chính | Logo + nút tìm kiếm + menu `Sheet`; thanh trên ẩn bớt |
| **Home hero** | Lưới 12 cột: feature 7 cột (ảnh + tiêu đề lớn), cột 5 là Matchi + "Matcha chọn" + trending top 3 | Feature full width, Matchi nhỏ cạnh tiêu đề hoặc ẩn | Một cột: tiêu đề → ảnh → dek → meta; Matchi bản gọn dưới meta |
| **Trending rail** | Danh sách dọc 5 mục, số thứ hạng lớn | 5 mục gọn | Danh sách dọc, không cuộn ngang ẩn nội dung |
| **Bài viết** | Lưới 12: ray trái 2 (share/lưu/folio), nội dung 7 (thân bài 68ch), ray phải 3 (TOC sticky) | Nội dung trung tâm; TOC accordion dưới header; share thanh dưới | Một cột, margin 20px; TOC accordion; share bar cố định đáy (ẩn khi cuộn xuống? giữ gọn) |
| **Trending page** | Danh sách lớn + cột phải giải thích tiêu chí | Danh sách + ghi chú | Danh sách gọn; tab 24h/7d/30d sticky dưới masthead |
| **Search dialog** | Overlay giữa, rộng 640px | Tương tự | Toàn màn hình |
| **Studio** | Sidebar cố định + vùng làm việc + panel phải (SEO) | Sidebar thu gọn icon; panel SEO thành drawer | Ưu tiên viết + publish; một số bảng cuộn ngang có kiểm soát; cảnh báo trải nghiệm tốt nhất trên desktop |

---

## 13. Checklist QA thiết kế (dùng trước mỗi PR UI)

> **Đã hiện thực ở P1-09 (22/12/2026):** `/lab` mục 15 (`qa-showcase.tsx`) liệt kê đủ 12 mục dưới đây kèm nhãn nguồn bằng chứng (`src/lib/lab-qa.ts` — `QA_CHECKLIST`): **Tự động** (token/typography/contrast/reduced-motion trong `pnpm check`), **Tự động + thủ công**, hoặc **Thủ công** (responsive, dark mode, keyboard, decor, nội dung thật). `pnpm audit:a11y` chạy axe-core + jsdom trên `.next/server/app/lab.html` sau build (0 lỗi serious/critical; jsdom không đo màu/layout nên contrast do `token-contrast.test.ts` phụ trách, còn QA trình duyệt thật thuộc Phase 5).

- [ ] Chỉ dùng token; không hard-code hex, font, shadow, duration.
- [ ] Đúng vai trò font; tiếng Việt có dấu hiển thị trọn vẹn ở mọi cỡ, không bị cắt dấu.
- [ ] Contrast AA cho mọi trạng thái (hover, focus, disabled, error, dark mode).
- [ ] 320 / 360 / 768 / 1024 / 1440px không vỡ layout, không cuộn ngang.
- [ ] Dark mode không nháy trắng, ảnh/minh hoạ vẫn rõ, contrast đạt.
- [ ] Bàn phím đi hết chức năng; focus ring rõ; Esc đóng dialog; skip link hoạt động.
- [ ] `prefers-reduced-motion` tắt ambient/motion không cần thiết.
- [ ] Tối đa 1–2 chi tiết trang trí/khung hình; không lặp tape/stamp vô tội vạ.
- [ ] Matchi đúng vùng sử dụng, không che chữ, alt/aria đúng.
- [ ] Ảnh có kích thước, tỷ lệ, alt, credit; không layout shift.
- [ ] Không có chữ mẫu kiểu Lorem ipsum; nội dung tiếng Việt tự nhiên.
- [ ] Trạng thái rỗng/lỗi/loading đều có thiết kế (không màn hình trắng).

---

## 14. Bàn giao Phase 1 (Design Deliverables)

- [x] `src/styles/tokens.css` đầy đủ primitive + semantic + dark theme; script test contrast trong CI — **P0-06/P1-01** (bổ sung token inverse P1-06, token note P1-07).
- [x] Cấu hình font (next/font) + thang chữ + fallback; trang mẫu kiểm tra dấu tiếng Việt — **P0-06/P1-02** (`/lab` mục 04–05).
- [x] Bộ asset giấy: grain, tape, stamp, torn edge, brush underline (CSS/SVG nhẹ) — **P1-03, 22/12/2026**.
- [x] Wordmark, logo dọc, favicon, app icon, avatar social, OG logo (SVG + PNG) — **P1-04, 22/12/2026** (`public/brand/` + `src/lib/brand.ts`).
- [x] Hồ sơ Matchi + 8 biểu cảm + 6 scene + spot — **P1-05, 22/12/2026** (`public/mascot/` + `src/lib/mascot.ts`); watermark OG động ở P2-11.
- [x] 5 cover template + motif minh hoạ 5 trụ cột — **P1-08, 22/12/2026** (`public/illustrations/` + `src/lib/illustrations.ts`, `/lab` mục 13).
- [ ] Core UI kit + Editorial components + Article components (trạng thái đầy đủ) — Core UI kit **P1-06**, Editorial components **P1-07** (22/12/2026) đã xong; Article components thuộc Phase 2.
- [x] `/lab` styleguide (noindex) + checklist QA thiết kế — **P1-09, 22/12/2026**: đủ 15 mục 01–15 (token, chữ, bề mặt, contrast, chất liệu, nhận diện, Matchi, UI kit, editorial, illustration, chuyển động, QA checklist); `pnpm audit:a11y` (axe-core + jsdom) chạy trong CI sau Build, 0 lỗi serious/critical; `/lab` `noindex, nofollow`.
- [ ] Brand sign-off từ chủ dự án trước khi bước sang Phase 2 UI.
