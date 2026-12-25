# Font tĩnh cho OG image (P2-11)

`next/og` (Satori) không đọc được woff2 và không tải font từ Google Fonts lúc render,
nên 3 file TTF tĩnh dưới đây được commit trực tiếp để route `/api/og/...` đọc bằng
`fs` (Node runtime). Web vẫn dùng `next/font/google` trong `src/app/layout.tsx`;
đây chỉ là bản sao cho ảnh chia sẻ.

| File | Nguồn | Giấy phép |
|---|---|---|
| `Fraunces72pt-SemiBold.ttf` | [undercasetype/Fraunces](https://github.com/undercasetype/Fraunces) (`fonts/ttf/Fraunces72pt-SemiBold.ttf`) | SIL Open Font License 1.1 — `OFL-Fraunces.txt` |
| `BeVietnamPro-SemiBold.ttf` | [Google Fonts — Be Vietnam Pro](https://github.com/google/fonts/tree/main/ofl/bevietnampro) | SIL Open Font License 1.1 — `OFL-BeVietnamPro.txt` |
| `BeVietnamPro-Regular.ttf` | [Google Fonts — Be Vietnam Pro](https://github.com/google/fonts/tree/main/ofl/bevietnampro) | SIL Open Font License 1.1 — `OFL-BeVietnamPro.txt` |

Cả 3 file đã kiểm tra có đủ glyph tiếng Việt (dấu thanh, chữ hoa/thường) bằng
`fontkit`; test `tests/unit/og.test.tsx` render trực tiếp chuỗi dài có dấu để chống
hồi quy cắt dấu/tràn dòng. Khi Next đóng gói route trên serverless, các file này
được trace kèm qua `outputFileTracingIncludes` trong `next.config.ts`.
