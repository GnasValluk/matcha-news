/**
 * Hàng đợi duyệt bài `/studio/duyet-bai` (P3-07) — server component thuần.
 *
 * - Chỉ editor trở lên vào được (guard route + query đều kiểm `post:edit_any`).
 * - Lọc theo trạng thái/từ khoá nằm trên URL (GET thật), phân trang 10 bài.
 * - Mỗi bài hiển thị trạng thái, người viết, mục, lịch xuất bản, điều kiện
 *   xuất bản bắt buộc còn thiếu và các nút thao tác do server tính sẵn.
 * - Lỗi DB trả `ok: false` → báo chưa tải được, không hiện empty state giả.
 * - Matchi chỉ xuất hiện ở empty state.
 */
import NextLink from "next/link";
import { Pagination } from "@/components/editorial/pagination";
import { StatusBadge } from "@/components/studio/status-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconSearch } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { POST_STATUS_LABELS } from "./status";
import { StudioReviewItemActions } from "./review-item-actions";
import {
  buildStudioReviewQueueHref,
  getWorkflowNotice,
  hasActiveStudioReviewFilters,
} from "./workflow-model";
import {
  STUDIO_REVIEW_MAX_QUERY,
  STUDIO_REVIEW_PATH,
  STUDIO_REVIEW_QUEUE_STATUSES,
  type StudioReviewQueueData,
  type StudioReviewQueueStatus,
  type StudioWorkflowAction,
} from "./types";

export interface StudioReviewViewProps {
  data: StudioReviewQueueData;
  /** Thao tác vừa thành công (từ `?cap-nhat=`) để hiện thông báo một lần. */
  notice?: StudioWorkflowAction | null;
}

const SECONDARY_LINK_CLASS =
  "inline-flex min-h-10 items-center justify-center rounded-[var(--radius-sm)] border-[1.5px] border-ink bg-sheet px-3.5 font-sans text-caption font-semibold text-ink no-underline transition-[background-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-sunk";

const SUCCESS_CLASS =
  "mt-5 rounded-[var(--radius-md)] border border-line bg-matcha-soft p-4 font-sans text-ui text-ink";

const NOTICE_CLASS =
  "mt-5 rounded-[var(--radius-md)] border border-line bg-[var(--color-note-surface)] p-4 font-sans text-ui text-[var(--color-on-note)]";

const EMPTY_COPY: Readonly<Record<StudioReviewQueueStatus, { title: string; description: string }>> = {
  in_review: {
    title: "Chưa có bài nào đang chờ duyệt",
    description:
      "Bài do cộng tác viên hoặc tác giả gửi duyệt sẽ xuất hiện ở đây để bạn đọc, yêu cầu chỉnh sửa hoặc xuất bản.",
  },
  changes_requested: {
    title: "Không có bài nào đang chờ tác giả chỉnh sửa",
    description:
      "Bài bạn đã trả kèm phản hồi biên tập sẽ nằm ở đây cho tới khi tác giả gửi duyệt lại.",
  },
  scheduled: {
    title: "Chưa có bài nào được lên lịch",
    description:
      "Bài đã đặt lịch xuất bản trong tương lai sẽ hiện ở đây kèm thời gian dự kiến lên sóng.",
  },
  draft: {
    title: "Chưa có bản nháp nào trong tòa soạn",
    description:
      "Bản nháp của tác giả và cộng tác viên sẽ xuất hiện ở đây để biên tập viên nắm tiến độ trước khi gửi duyệt.",
  },
};

export function StudioReviewView({ data, notice = null }: StudioReviewViewProps) {
  const filtersActive = hasActiveStudioReviewFilters(data.filters);
  const listBaseHref = buildStudioReviewQueueHref(data.filters, 1);
  const hasItems = data.ok && data.items.length > 0;
  const showEmpty = data.ok && data.items.length === 0;
  const searchCopy = EMPTY_COPY[data.filters.status];

  return (
    <main
      id="main-content"
      className="studio-review mx-auto w-full max-w-[var(--container)] px-4 py-6 md:px-8 md:py-8"
    >
      <header className="border-b border-line pb-5">
        <p className="font-sans text-label text-hojicha uppercase">Matcha @ News · Studio</p>
        <h1 className="mt-1.5 font-heading text-h1 text-ink">Duyệt bài</h1>
        <p className="mt-2 max-w-[72ch] font-sans text-ui text-muted">
          Hàng đợi biên tập: đọc bài chờ duyệt, gửi yêu cầu chỉnh sửa kèm phản hồi, lên lịch hoặc xuất
          bản. Mọi thao tác đều được kiểm tra lại quyền ở máy chủ, tự lưu phiên bản và ghi audit log.
        </p>
      </header>

      {notice ? (
        <p role="status" className={SUCCESS_CLASS}>
          {getWorkflowNotice(notice)}
        </p>
      ) : null}

      {data.forbidden ? (
        <p role="status" className={NOTICE_CLASS}>
          Bạn không đủ quyền xem hàng đợi duyệt bài. Chỉ biên tập viên trở lên mới vào được mục này.{" "}
          <NextLink
            href="/studio"
            className="font-semibold text-[var(--color-on-note)] underline decoration-[1.5px] underline-offset-4"
          >
            Về trang tổng quan
          </NextLink>
        </p>
      ) : !data.ok ? (
        <p role="status" className={NOTICE_CLASS}>
          Chưa tải được hàng đợi duyệt từ cơ sở dữ liệu. Bạn thử{" "}
          <a
            href={STUDIO_REVIEW_PATH}
            className="font-semibold text-[var(--color-on-note)] underline decoration-[1.5px] underline-offset-4"
          >
            tải lại trang
          </a>{" "}
          sau ít phút.
        </p>
      ) : (
        <>
          <nav aria-label="Trạng thái hàng đợi duyệt" className="studio-review-tabs">
            <ul className="studio-review-tabs__list">
              {STUDIO_REVIEW_QUEUE_STATUSES.map((status) => {
                const active = data.filters.status === status;
                const count = data.counts[status] ?? 0;
                return (
                  <li key={status}>
                    <NextLink
                      href={buildStudioReviewQueueHref({ status, q: data.filters.q }, 1)}
                      aria-current={active ? "page" : undefined}
                      className="studio-review-tab"
                      data-active={active ? "true" : undefined}
                    >
                      <span>{POST_STATUS_LABELS[status]}</span>
                      <span className="studio-review-tab__count" aria-label={`${count} bài`}>
                        {count}
                      </span>
                    </NextLink>
                  </li>
                );
              })}
            </ul>
          </nav>

          <form
            key={`${data.filters.status}|${data.filters.q}`}
            role="search"
            aria-label="Tìm trong hàng đợi duyệt"
            action={STUDIO_REVIEW_PATH}
            method="get"
            className="mt-5 rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)] md:p-5"
          >
            {data.filters.status !== "in_review" ? (
              <input type="hidden" name="status" value={data.filters.status} />
            ) : null}
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <Input
                label="Tìm bài trong hàng đợi"
                name="q"
                type="search"
                defaultValue={data.filters.q}
                maxLength={STUDIO_REVIEW_MAX_QUERY}
                placeholder="Tiêu đề, mô tả hoặc slug…"
                leading={<IconSearch size={18} />}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
              />
              <Button
                type="submit"
                leadingIcon={<IconSearch size={18} />}
                className="w-full sm:w-auto"
              >
                Tìm bài
              </Button>
            </div>
            {filtersActive ? (
              <p className="mt-3 font-sans text-caption text-muted">
                Đang áp dụng bộ lọc.{" "}
                <NextLink
                  href={STUDIO_REVIEW_PATH}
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
              <ol className="studio-review-list">
                {data.items.map((item) => (
                  <li key={item.id}>
                    <article
                      className="studio-review-card"
                      aria-labelledby={`review-title-${item.id}`}
                    >
                      <div className="studio-review-card__head">
                        <div className="min-w-0">
                          <StatusBadge status={item.status} />
                          <h2
                            id={`review-title-${item.id}`}
                            className="studio-review-card__title"
                          >
                            {item.title}
                          </h2>
                        </div>
                        <NextLink href={item.editHref} className={SECONDARY_LINK_CLASS}>
                          Mở trong trình soạn thảo
                        </NextLink>
                      </div>

                      {item.dek ? <p className="studio-review-card__dek">{item.dek}</p> : null}

                      <p className="studio-workflow-meta">
                        Tác giả: {item.authorName ?? "—"}
                        {" · "}
                        Chuyên mục: {item.categoryName ?? "Chưa có chuyên mục"}
                        {" · "}
                        Cập nhật:{" "}
                        {item.updatedAtIso ? (
                          <time dateTime={item.updatedAtIso}>{item.updatedAtLabel}</time>
                        ) : (
                          item.updatedAtLabel
                        )}
                        {item.status === "scheduled" ? (
                          <>
                            {" · "}
                            Lên lịch:{" "}
                            {item.scheduledForIso ? (
                              <time dateTime={item.scheduledForIso}>{item.scheduledForLabel}</time>
                            ) : (
                              item.scheduledForLabel
                            )}
                          </>
                        ) : null}
                      </p>

                      <div
                        className="studio-review-readiness"
                        data-ready={item.publishReady ? "true" : "false"}
                      >
                        {item.publishReady ? (
                          <p>Đã đạt đủ các mục bắt buộc để xuất bản.</p>
                        ) : item.blockingLabels.length > 0 ? (
                          <>
                            <p>
                              Còn {item.blockingCount} mục bắt buộc chưa đạt trước khi xuất bản:
                            </p>
                            <ul className="studio-review-readiness__list">
                              {item.blockingLabels.map((label) => (
                                <li key={label}>{label}</li>
                              ))}
                            </ul>
                          </>
                        ) : (
                          <p>Chưa đạt đủ điều kiện bắt buộc để xuất bản.</p>
                        )}
                      </div>

                      <div className="studio-review-card__actions">
                        <StudioReviewItemActions
                          postId={item.id}
                          options={item.actions}
                          scheduledForLocal={item.scheduledForLocal}
                          filters={data.filters}
                          page={data.meta.page}
                        />
                      </div>
                    </article>
                  </li>
                ))}
              </ol>
              <Pagination
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                basePath={listBaseHref}
                label="Phân trang hàng đợi duyệt"
                className="mt-6"
              />
            </>
          ) : null}

          {showEmpty ? (
            <div className="mt-6 rounded-[var(--radius-md)] border border-dashed border-line bg-sheet">
              {data.filters.q ? (
                <EmptyState
                  scene="search-empty"
                  headingLevel="h2"
                  title="Không có bài nào khớp từ khoá"
                  description="Thử bỏ bớt từ khoá hoặc đổi trạng thái để xem thêm bài viết trong hàng đợi."
                  action={
                    <NextLink
                      href={buildStudioReviewQueueHref(
                        { status: data.filters.status, q: "" },
                        1,
                      )}
                      className={SECONDARY_LINK_CLASS}
                    >
                      Xoá từ khoá
                    </NextLink>
                  }
                />
              ) : (
                <EmptyState
                  scene="search-empty"
                  headingLevel="h2"
                  title={searchCopy.title}
                  description={searchCopy.description}
                  action={
                    <NextLink href={STUDIO_REVIEW_PATH} className={SECONDARY_LINK_CLASS}>
                      Về bài chờ duyệt
                    </NextLink>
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
