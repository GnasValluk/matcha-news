# Architecture Decision Records (ADR)

Ghi lại các quyết định kiến trúc quan trọng: bối cảnh, lựa chọn, hệ quả. Khi một quyết định thay đổi, **không sửa ADR cũ** — tạo ADR mới thay thế và đánh dấu ADR cũ là `Superseded by ADR-XXXX`.

| ADR | Tiêu đề | Trạng thái | Ngày |
|---|---|---|---|
| [ADR-0001](0001-tech-stack.md) | Tech stack: Next.js + Supabase + Drizzle + Vercel | Accepted | 21/12/2026 |
| [ADR-0002](0002-contributor-mode.md) | Cơ chế cộng tác viên: đăng ký + duyệt (`apply`) | Accepted | 21/12/2026 |
| [ADR-0003](0003-language-strategy.md) | Ngôn ngữ: tiếng Việt trước, sẵn sàng cho `/en` | Accepted | 21/12/2026 |
| [ADR-0004](0004-domain-hosting-env.md) | Domain, hosting, môi trường & cron | Accepted (một phần chi tiết vận hành chờ Phase 0) | 21/12/2026 |
| ADR-0005 | Nội dung: Tiptap JSON + HTML sanitize, không MDX cho user | Proposed | — |
| ADR-0006 | Tìm kiếm: Postgres FTS trước, adapter cho Meilisearch/Typesense | Proposed | — |
| ADR-0007 | Trending: first-party events + Upstash dedupe, snapshot theo giờ | Proposed | — |
| ADR-0008 | Cron: Vercel Cron (Pro) hoặc GitHub Actions (Hobby) | Proposed | — |

## Mẫu ADR

```md
# ADR-XXXX — <tiêu đề>
- Trạng thái: Proposed | Accepted | Superseded by ADR-YYYY | Deprecated
- Ngày: dd/mm/yyyy
- Người quyết định: ...
- Liên quan: D?, docs/...

## Bối cảnh
## Quyết định
## Hệ quả (tích cực / đánh đổi / việc cần làm)
## Phương án đã cân nhắc
```
