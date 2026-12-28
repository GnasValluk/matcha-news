/**
 * View thư viện media Studio (P3-05) — server component thuần.
 *
 * - URL là nguồn sự thật của bộ lọc: `status` (`active`/`archived`), `q`, `page`.
 * - Form lọc GET thật (không JS), phân trang giữ nguyên bộ lọc.
 * - Tải ảnh ở client leaf gọi Route Handler; sửa mô tả/lưu trữ ở client leaf gọi
 *   Server Action. Mọi phân quyền đã được server kiểm tra trước khi tới view.
 * - DB lỗi (`ok: false`) → thông báo chưa tải được, không hiện empty state giả.
 * - Matchi chỉ xuất hiện ở empty state (chưa có ảnh / không khớp bộ lọc).
 */
import NextLink from "next/link";
import { Pagination } from "@/components/editorial/pagination";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconSearch } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StudioMediaCard } from "./media-card";
import { MediaUploadPanel } from "./media-upload-panel";
import {
  buildStudioMediaListHref,
  hasActiveStudioMediaFilters,
} from "./media-model";
import {
  STUDIO_MEDIA_ARCHIVE_GRACE_DAYS,
  STUDIO_MEDIA_MAX_QUERY,
  STUDIO_MEDIA_PATH,
  type StudioMediaArchiveNotice,
  type StudioMediaListData,
} from "./types";

export interface StudioMediaViewProps {
  data: StudioMediaListData;
  archiveNotice?: StudioMediaArchiveNotice | null;
}

const SECONDARY_LINK_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] border-[1.5px] border-ink bg-sheet px-5 font-sans text-ui font-semibold text-ink no-underline transition-[background-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-sunk active:shadow-[var(--shadow-press)]";

const NOTICE_CLASS =
  "mt-5 rounded-[var(--radius-md)] border border-line bg-[var(--color-note-surface)] p-4 font-sans text-ui text-[var(--color-on-note)]";

const SUCCESS_CLASS =
  "mt-5 rounded-[var(--radius-md)] border border-line bg-matcha-soft p-4 font-sans text-ui text-ink";

const STATUS_LABELS = {
  active: "Đang hoạt động",
  archived: "Đã lưu trữ",
} as const;

export function StudioMediaView({ data, archiveNotice = null }: StudioMediaViewProps) {
  const filtersActive = hasActiveStudioMediaFilters(data.filters);
  const listBaseHref = buildStudioMediaListHref(data.filters, 1);
  const filterKey = `${data.filters.status}|${data.filters.q}`;
  const hasItems = data.ok && data.items.length > 0;
  const showEmpty = data.ok && data.items.length === 0;

  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-[var(--container)] px-4 py-6 md:px-8 md:py-8"
    >
      <header className="border-b border-line pb-5">
        <p className="font-sans text-label text-hojicha uppercase">Matcha @ News · Studio</p>
        <h1 className="mt-1.5 font-heading text-h1 text-ink">Media</h1>
        <p className="mt-2 max-w-[68ch] font-sans text-ui text-muted">
          {data.canViewAll
            ? "Thư viện ảnh dùng chung của tòa soạn. Bạn thấy toàn bộ ảnh, sửa được mô tả ảnh của mình và ảnh của mọi người nếu là biên tập viên trở lên; ảnh đã lưu trữ không còn hiện trong thư viện chọn ảnh của trình soạn thảo."
            : "Ảnh do chính bạn tải lên. Bạn sửa được mô tả và lưu trữ ảnh của mình; ảnh đã lưu trữ không còn hiện trong thư viện chọn ảnh của trình soạn thảo."}
        </p>
      </header>

      {archiveNotice ? (
        <div role="status" className={SUCCESS_CLASS}>
          <p className="font-semibold">Đã lưu trữ ảnh.</p>
          {archiveNotice.inUse ? (
            <>
              <p className="mt-1">
                Ảnh đang được dùng ở {archiveNotice.references.length} nơi nên vẫn được giữ
                nguyên, không xoá cứng:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {archiveNotice.references.map((reference, index) => (
                  <li key={`${reference.kind}-${index}`}>{reference.label}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-1">
              Ảnh chưa được dùng ở bài viết, chuyên mục hay hồ sơ nào. Ảnh sẽ được dọn hẳn sau{" "}
              {STUDIO_MEDIA_ARCHIVE_GRACE_DAYS} ngày nếu không còn tham chiếu.
            </p>
          )}
        </div>
      ) : null}

      {data.canUpload ? (
        <div className="mt-6">
          <MediaUploadPanel />
        </div>
      ) : null}

      {!data.ok ? (
        <p role="status" className={NOTICE_CLASS}>
          Chưa tải được thư viện media từ cơ sở dữ liệu. Bạn thử{" "}
          <a
            href={STUDIO_MEDIA_PATH}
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
            aria-label="Lọc thư viện media"
            action={STUDIO_MEDIA_PATH}
            method="get"
            className="mt-6 rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)] md:p-5"
          >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-12 xl:items-end">
              <div className="sm:col-span-2 xl:col-span-6">
                <Input
                  label="Tìm ảnh"
                  name="q"
                  type="search"
                  defaultValue={data.filters.q}
                  maxLength={STUDIO_MEDIA_MAX_QUERY}
                  placeholder="Mô tả, chú thích hoặc nguồn ảnh…"
                  leading={<IconSearch size={18} />}
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="search"
                />
              </div>
              <div className="xl:col-span-3">
                <Select
                  label="Trạng thái"
                  name="status"
                  defaultValue={data.filters.status}
                  options={[
                    { value: "active", label: STATUS_LABELS.active },
                    { value: "archived", label: STATUS_LABELS.archived },
                  ]}
                />
              </div>
              <div className="sm:col-span-2 xl:col-span-3">
                <Button
                  type="submit"
                  leadingIcon={<IconSearch size={18} />}
                  className="w-full sm:w-auto"
                >
                  Lọc ảnh
                </Button>
              </div>
            </div>
            {filtersActive ? (
              <p className="mt-3 font-sans text-caption text-muted">
                Đang áp dụng bộ lọc.{" "}
                <NextLink
                  href={STUDIO_MEDIA_PATH}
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
                Hiển thị {data.meta.firstItem}–{data.meta.lastItem} trên tổng {data.meta.totalItems}{" "}
                ảnh{data.filters.status === "archived" ? " đã lưu trữ" : ""}.
              </p>
              <ul
                className="studio-media-grid"
                aria-label={
                  data.filters.status === "archived"
                    ? "Danh sách ảnh đã lưu trữ"
                    : "Danh sách ảnh đang hoạt động"
                }
              >
                {data.items.map((item) => (
                  <StudioMediaCard key={item.id} item={item} />
                ))}
              </ul>
              <Pagination
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                basePath={listBaseHref}
                label="Phân trang thư viện media Studio"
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
                  title="Không có ảnh nào khớp bộ lọc"
                  description="Thử bỏ bớt từ khoá hoặc chuyển lại trạng thái Đang hoạt động để xem thêm ảnh."
                  action={
                    <NextLink href={STUDIO_MEDIA_PATH} className={SECONDARY_LINK_CLASS}>
                      Xoá bộ lọc
                    </NextLink>
                  }
                />
              ) : (
                <EmptyState
                  scene="search-empty"
                  headingLevel="h2"
                  title="Thư viện media chưa có ảnh nào"
                  description={
                    data.canUpload
                      ? "Tải ảnh đầu tiên lên bằng ô phía trên. Ảnh sẽ được tự tối ưu sang WebP và sẵn sàng để chèn vào bài viết."
                      : "Chưa có ảnh nào trong phạm vi quyền của bạn."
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
