/**
 * View danh sách bài viết Studio (P3-03) — server component thuần.
 *
 * - URL là nguồn sự thật của bộ lọc: form GET thật (`q`, `status`, `category`,
 *   `author`) + phân trang `page` giữ nguyên bộ lọc qua `Pagination`.
 * - Chỉ editor+ thấy bộ lọc/ cột tác giả; server đã kẹp phạm vi quyền trước khi
 *   dữ liệu tới view.
 * - DB lỗi (`ok: false`) → thông báo chưa tải được, không hiện empty state giả.
 * - Matchi chỉ xuất hiện ở empty state (chưa có bài / không khớp bộ lọc).
 */
import NextLink from "next/link";
import { Pagination } from "@/components/editorial/pagination";
import { PostTable } from "@/components/studio/post-table";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconPlus, IconSearch } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  buildStudioPostListHref,
  hasActiveStudioPostFilters,
} from "./posts-model";
import { POST_STATUS_LABELS, POST_STATUS_VALUES } from "./status";
import { getWorkflowNotice } from "./workflow-model";
import {
  STUDIO_NEW_POST_PATH,
  STUDIO_POSTS_MAX_QUERY,
  STUDIO_POSTS_PATH,
  type StudioPostListData,
  type StudioWorkflowAction,
} from "./types";

export interface StudioPostsViewProps {
  data: StudioPostListData;
  createdNotice?: boolean;
  /** Thao tác workflow vừa hoàn tất sau khi chuyển về danh sách (`?cap-nhat=`). */
  workflowNotice?: StudioWorkflowAction | null;
}

const PRIMARY_LINK_CLASS =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-matcha px-4 font-sans text-ui font-semibold text-on-matcha shadow-[var(--shadow-print)] transition-[background-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:-translate-y-px hover:bg-matcha-hover active:translate-y-0 active:shadow-[var(--shadow-press)]";

const SECONDARY_LINK_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] border-[1.5px] border-ink bg-sheet px-5 font-sans text-ui font-semibold text-ink no-underline transition-[background-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-sunk active:shadow-[var(--shadow-press)]";

const NOTICE_CLASS =
  "mt-5 rounded-[var(--radius-md)] border border-line bg-[var(--color-note-surface)] p-4 font-sans text-ui text-[var(--color-on-note)]";

const SUCCESS_CLASS =
  "mt-5 rounded-[var(--radius-md)] border border-line bg-matcha-soft p-4 font-sans text-ui text-ink";

const STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  ...POST_STATUS_VALUES.map((status) => ({
    value: status,
    label: POST_STATUS_LABELS[status],
  })),
];

export function StudioPostsView({
  data,
  createdNotice = false,
  workflowNotice = null,
}: StudioPostsViewProps) {
  const filtersActive = hasActiveStudioPostFilters(data.filters);
  const listBaseHref = buildStudioPostListHref(data.filters, 1);
  const categoryOptions = [{ value: "", label: "Tất cả chuyên mục" }, ...data.categories];
  const authorOptions = [{ value: "", label: "Tất cả tác giả" }, ...data.authors];
  const filterKey = [
    data.filters.status ?? "",
    data.filters.category ?? "",
    data.filters.author ?? "",
    data.filters.q,
  ].join("|");
  const hasItems = data.ok && data.items.length > 0;
  const showEmpty = data.ok && data.items.length === 0;

  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-[var(--container)] px-4 py-6 md:px-8 md:py-8"
    >
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div className="min-w-0">
          <p className="font-sans text-label text-hojicha uppercase">Matcha @ News · Studio</p>
          <h1 className="mt-1.5 font-heading text-h1 text-ink">Bài viết</h1>
          <p className="mt-2 max-w-[68ch] font-sans text-ui text-muted">
            {data.canFilterAuthor
              ? "Danh sách bài viết trong toàn tòa soạn. Lọc theo trạng thái, chuyên mục, tác giả hoặc tìm theo tiêu đề — mọi bộ lọc nằm trên URL để chia sẻ lại được."
              : "Danh sách bài viết do chính bạn tạo. Lọc theo trạng thái, chuyên mục hoặc tìm theo tiêu đề — mọi bộ lọc nằm trên URL."}
          </p>
        </div>
        {data.canCreatePost ? (
          <NextLink href={STUDIO_NEW_POST_PATH} className={PRIMARY_LINK_CLASS}>
            <IconPlus size={18} aria-hidden="true" />
            Viết bài mới
          </NextLink>
        ) : null}
      </header>

      {createdNotice ? (
        <p role="status" className={SUCCESS_CLASS}>
          Đã tạo bản nháp mới. Bài đang ở trạng thái Bản nháp, chưa xuất bản và sẽ qua biên tập
          trước khi lên trang công khai.
        </p>
      ) : null}

      {workflowNotice ? (
        <p role="status" className={SUCCESS_CLASS}>
          {getWorkflowNotice(workflowNotice)}
        </p>
      ) : null}

      {!data.ok ? (
        <p role="status" className={NOTICE_CLASS}>
          Chưa tải được danh sách bài viết từ cơ sở dữ liệu. Bạn thử{" "}
          <a
            href={STUDIO_POSTS_PATH}
            className="font-semibold text-[var(--color-on-note)] underline decoration-[1.5px] underline-offset-4"
          >
            tải lại trang
          </a>{" "}
          sau ít phút.
        </p>
      ) : (
        <>
          <form
            key={filterKey}
            role="search"
            aria-label="Lọc danh sách bài viết"
            action={STUDIO_POSTS_PATH}
            method="get"
            className="mt-6 rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)] md:p-5"
          >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-12 xl:items-end">
              <div className="sm:col-span-2 xl:col-span-3">
                <Input
                  label="Tìm bài viết"
                  name="q"
                  type="search"
                  defaultValue={data.filters.q}
                  maxLength={STUDIO_POSTS_MAX_QUERY}
                  placeholder="Tiêu đề, mô tả hoặc slug…"
                  leading={<IconSearch size={18} />}
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="search"
                />
              </div>
              <div className="xl:col-span-2">
                <Select
                  label="Trạng thái"
                  name="status"
                  defaultValue={data.filters.status ?? ""}
                  options={STATUS_OPTIONS}
                />
              </div>
              <div className="xl:col-span-3">
                <Select
                  label="Chuyên mục"
                  name="category"
                  defaultValue={data.filters.category ?? ""}
                  options={categoryOptions}
                />
              </div>
              {data.canFilterAuthor ? (
                <div className="xl:col-span-2">
                  <Select
                    label="Tác giả"
                    name="author"
                    defaultValue={data.filters.author ?? ""}
                    options={authorOptions}
                  />
                </div>
              ) : null}
              <div className="sm:col-span-2 xl:col-span-2">
                <Button
                  type="submit"
                  leadingIcon={<IconSearch size={18} />}
                  className="w-full sm:w-auto"
                >
                  Lọc bài
                </Button>
              </div>
            </div>
            {filtersActive ? (
              <p className="mt-3 font-sans text-caption text-muted">
                Đang áp dụng bộ lọc.{" "}
                <NextLink
                  href={STUDIO_POSTS_PATH}
                  className="inline-flex min-h-9 items-center rounded-[var(--radius-xs)] font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
                >
                  Xoá bộ lọc
                </NextLink>
              </p>
            ) : null}
          </form>

          {hasItems ? (
            <>
              <p role="status" aria-live="polite" className="mt-5 font-sans text-caption text-muted">
                Hiển thị {data.meta.firstItem}–{data.meta.lastItem} trên tổng{" "}
                {data.meta.totalItems} bài viết.
              </p>
              <PostTable
                posts={data.items}
                showAuthor={data.showAuthor}
                className="mt-2"
                regionLabel="Bảng danh sách bài viết"
                captionText={
                  data.showAuthor
                    ? "Danh sách bài viết trong tòa soạn"
                    : "Danh sách bài viết của bạn"
                }
              />
              <Pagination
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                basePath={listBaseHref}
                label="Phân trang bài viết Studio"
                className="mt-6"
              />
            </>
          ) : null}

          {showEmpty ? (
            <div className="mt-6 rounded-[var(--radius-md)] border border-dashed border-line bg-sheet">
              {filtersActive ? (
                <EmptyState
                  scene="search-empty"
                  headingLevel="h2"
                  title="Không có bài nào khớp bộ lọc"
                  description="Thử bỏ bớt từ khoá hoặc chọn lại trạng thái, chuyên mục, tác giả để xem thêm bài viết."
                  action={
                    <NextLink href={STUDIO_POSTS_PATH} className={SECONDARY_LINK_CLASS}>
                      Xoá bộ lọc
                    </NextLink>
                  }
                />
              ) : (
                <EmptyState
                  scene="search-empty"
                  headingLevel="h2"
                  title="Chưa có bài viết nào"
                  description={
                    data.canCreatePost
                      ? "Bạn chưa có bài viết nào trong Studio. Bắt đầu từ một bản nháp — bài mới luôn ở trạng thái nháp và qua biên tập trước khi xuất bản."
                      : "Chưa có bài viết nào trong phạm vi quyền của bạn."
                  }
                  action={
                    data.canCreatePost ? (
                      <NextLink href={STUDIO_NEW_POST_PATH} className={PRIMARY_LINK_CLASS}>
                        <IconPlus size={18} aria-hidden="true" />
                        Viết bài đầu tiên
                      </NextLink>
                    ) : undefined
                  }
                />
              )}
            </div>
          ) : null}
        </>
      )}
    </main>
  );
}
