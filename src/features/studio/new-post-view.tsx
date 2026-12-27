/**
 * View tạo bài mới trong Studio (P3-03) — server component thuần.
 * Không bịa danh sách chuyên mục khi DB lỗi; chỉ dựng form khi có chuyên mục thật.
 */
import NextLink from "next/link";
import { NewPostForm } from "./new-post-form";
import { STUDIO_POSTS_PATH, type StudioNewPostOptions } from "./types";

export interface StudioNewPostViewProps {
  options: StudioNewPostOptions;
}

const NOTICE_CLASS =
  "rounded-[var(--radius-md)] border border-line bg-[var(--color-note-surface)] p-4 font-sans text-ui text-[var(--color-on-note)]";

export function StudioNewPostView({ options }: StudioNewPostViewProps) {
  const hasCategories = options.ok && options.categories.length > 0;

  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-[var(--container)] px-4 py-6 md:px-8 md:py-8"
    >
      <header className="border-b border-line pb-5">
        <p className="font-sans text-label text-hojicha uppercase">Matcha @ News · Studio</p>
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="font-heading text-h1 text-ink">Viết bài mới</h1>
          <NextLink
            href={STUDIO_POSTS_PATH}
            className="inline-flex min-h-10 items-center gap-1 rounded-[var(--radius-xs)] font-sans text-caption font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
          >
            ← Danh sách bài viết
          </NextLink>
        </div>
        <p className="mt-2 max-w-[68ch] font-sans text-ui text-muted">
          Bắt đầu một bản nháp mới. Mọi bài mới đều ở trạng thái Bản nháp và phải qua biên tập
          trước khi xuất bản.
        </p>
      </header>

      <div className="mt-6 max-w-3xl">
        {!options.ok ? (
          <p role="status" className={NOTICE_CLASS}>
            Chưa tải được danh sách chuyên mục từ cơ sở dữ liệu nên chưa thể tạo bài. Bạn thử tải
            lại trang sau ít phút.
          </p>
        ) : !hasCategories ? (
          <p role="status" className={NOTICE_CLASS}>
            Chưa có chuyên mục nào trong cơ sở dữ liệu nên chưa thể tạo bài viết. Hãy nhờ biên tập
            viên tạo chuyên mục trước.
          </p>
        ) : (
          <section
            aria-labelledby="studio-new-post-heading"
            className="rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)] md:p-6"
          >
            <h2 id="studio-new-post-heading" className="font-heading text-h3 text-ink">
              Thông tin bản nháp
            </h2>
            <p className="mt-1 font-sans text-caption text-muted">
              Bài sẽ được lưu ngay vào danh sách bài viết ở trạng thái{" "}
              <strong className="font-semibold text-ink">Bản nháp</strong> và chưa xuất bản.
            </p>
            <NewPostForm categories={options.categories} />
          </section>
        )}
      </div>
    </main>
  );
}
