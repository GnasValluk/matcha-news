/**
 * View xem trước bài viết Studio (P3-04) — server component thuần.
 * HTML luôn được compile lại từ Tiptap JSON ở server bằng renderer allowlist
 * P2-03 (`compileTiptapContent`), không bao giờ nhận HTML thô từ trình duyệt.
 */
import NextLink from "next/link";
import { Prose } from "@/components/article/prose";
import { StatusBadge } from "@/components/studio/status-badge";
import type { StudioPreviewData } from "./types";

export interface StudioPreviewViewProps {
  data: StudioPreviewData;
}

const NOTE_CLASS =
  "rounded-[var(--radius-md)] border border-line bg-[var(--color-note-surface)] p-4 font-sans text-ui text-[var(--color-on-note)]";

export function StudioPreviewView({ data }: StudioPreviewViewProps) {
  const { post } = data;
  const displayTitle = post.title.trim() || "Bài viết chưa có tiêu đề";

  return (
    <main
      id="main-content"
      className="studio-preview mx-auto w-full max-w-[var(--container)] px-4 py-6 md:px-8 md:py-8"
    >
      <header className="border-b border-line pb-5">
        <p className="font-sans text-label text-hojicha uppercase">
          Matcha @ News · Studio · Bản xem trước nội bộ
        </p>
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="max-w-[42ch] font-heading text-h1 text-ink">{displayTitle}</h1>
          <NextLink
            href={post.editHref}
            className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-[var(--radius-xs)] font-sans text-caption font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
          >
            ← Quay lại chỉnh sửa
          </NextLink>
        </div>
        {post.dek ? (
          <p className="mt-3 max-w-[68ch] font-prose text-dek text-muted">{post.dek}</p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-caption text-muted">
          <StatusBadge status={post.status} />
          <span>Chuyên mục: {post.categoryName ?? "Chưa có chuyên mục"}</span>
          <span>Tác giả: {post.authorName ?? "—"}</span>
          <span>
            Lưu lần cuối:{" "}
            {post.updatedAtIso ? (
              <time dateTime={post.updatedAtIso}>{post.updatedAtLabel}</time>
            ) : (
              post.updatedAtLabel
            )}
          </span>
          <span>
            {data.wordCount} từ · {data.readingMinutes} phút đọc
          </span>
        </div>
      </header>

      <p role="note" className={`mt-5 ${NOTE_CLASS}`}>
        Đây là bản xem trước nội bộ, không được index và không xuất hiện trên trang công khai. Nội
        dung lấy từ bản đã lưu gần nhất trên máy chủ; nếu vừa gõ thêm, chờ dòng “Đã lưu lúc …” rồi mở
        lại xem trước.
      </p>

      <div className="studio-preview-layout mt-6">
        {data.toc.length > 0 ? (
          <nav aria-label="Mục lục bài viết" className="studio-preview-toc">
            <p className="font-sans text-label text-hojicha uppercase">Trong bài</p>
            <ol className="mt-2 grid gap-1.5">
              {data.toc.map((entry) => (
                <li
                  key={entry.id}
                  className={entry.level >= 3 ? "pl-3 font-sans text-caption" : "font-sans text-caption"}
                >
                  <a
                    href={`#${entry.id}`}
                    className="text-ink underline decoration-[1.5px] underline-offset-2 hover:text-matcha"
                  >
                    {entry.text}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        ) : null}

        <article aria-label="Nội dung bài viết xem trước" className="studio-preview-article">
          {data.html ? (
            <Prose html={data.html} />
          ) : (
            <p role="status" className={NOTE_CLASS}>
              Bài viết chưa có nội dung nào để xem trước. Quay lại trình soạn thảo để viết thêm.
            </p>
          )}
        </article>
      </div>
    </main>
  );
}
