/**
 * Hàng chờ đơn cộng tác `/studio/don-cong-tac` (P3-08) — server component thuần.
 *
 * - Chỉ editor trở lên vào được (guard route + query kiểm `application:review`).
 * - Lọc theo trạng thái/từ khoá trên URL (GET thật), phân trang 10 đơn.
 * - Khối chế độ nhận cộng tác (`contributions.mode`): admin đổi trực tiếp bằng
 *   client leaf, editor khác chỉ xem; đổi xong trang `/cong-tac` áp dụng ngay.
 * - Mỗi đơn hiện trạng thái, ứng viên, phần giới thiệu, bài mẫu (chỉ http(s)),
 *   kết quả duyệt và nút duyệt/từ chối do server tính sẵn theo `can()`.
 * - Lỗi DB trả `ok: false` → báo chưa tải được, không hiện empty state giả.
 */
import NextLink from "next/link";
import { Pagination } from "@/components/editorial/pagination";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconSearch } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { ROLE_LABELS } from "@/features/auth/roles";
import { ApplicationReviewControls } from "./application-review-controls";
import { ContributionsModeControl } from "./contributions-mode-control";
import {
  buildStudioApplicationsHref,
  hasActiveStudioApplicationFilters,
} from "./model";
import {
  APPLICATION_FILTER_LABELS,
  APPLICATION_FILTER_STATUSES,
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_TONES,
  CONTRIBUTIONS_MODE_DESCRIPTIONS,
  CONTRIBUTIONS_MODE_LABELS,
  CONTRIBUTOR_PUBLIC_PATH,
  STUDIO_APPLICATIONS_PATH,
  STUDIO_CONTRIBUTOR_MAX_QUERY,
  type ContributorApplicationFilterStatus,
  type StudioApplicationsData,
} from "./types";

const SECONDARY_LINK_CLASS =
  "inline-flex min-h-10 items-center justify-center rounded-[var(--radius-sm)] border-[1.5px] border-ink bg-sheet px-3.5 font-sans text-caption font-semibold text-ink no-underline transition-[background-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-sunk";

const NOTICE_CLASS =
  "mt-5 rounded-[var(--radius-md)] border border-line bg-[var(--color-note-surface)] p-4 font-sans text-ui text-[var(--color-on-note)]";

const EMPTY_COPY: Readonly<
  Record<ContributorApplicationFilterStatus, { title: string; description: string }>
> = {
  pending: {
    title: "Không có đơn cộng tác nào đang chờ duyệt",
    description:
      "Đơn do Độc giả gửi từ trang /cong-tac sẽ xuất hiện ở đây để biên tập viên xem xét, duyệt hoặc từ chối kèm lý do.",
  },
  all: {
    title: "Chưa có đơn cộng tác nào",
    description:
      "Khi cổng cộng tác mở và có người gửi đơn, toàn bộ lịch sử đơn sẽ nằm ở đây kèm trạng thái và người xử lý.",
  },
  approved: {
    title: "Chưa có đơn nào được duyệt",
    description: "Đơn đã duyệt sẽ hiện ở đây kèm người duyệt và thời điểm nâng vai trò Cộng tác viên.",
  },
  rejected: {
    title: "Chưa có đơn nào bị từ chối",
    description: "Đơn bị từ chối sẽ hiện ở đây kèm lý do phản hồi gửi cho ứng viên.",
  },
  withdrawn: {
    title: "Chưa có đơn nào được rút",
    description: "Ứng viên có thể rút đơn đang chờ duyệt; các đơn đã rút sẽ được lưu lại ở đây.",
  },
};

export interface StudioApplicationsViewProps {
  data: StudioApplicationsData;
}

export function StudioApplicationsView({ data }: StudioApplicationsViewProps) {
  const filtersActive = hasActiveStudioApplicationFilters(data.filters);
  const hasItems = data.ok && data.items.length > 0;
  const showEmpty = data.ok && data.items.length === 0;
  const emptyCopy = EMPTY_COPY[data.filters.status];

  return (
    <main
      id="main-content"
      className="studio-applications mx-auto w-full max-w-[var(--container)] px-4 py-6 md:px-8 md:py-8"
    >
      <header className="border-b border-line pb-5">
        <p className="font-sans text-label text-hojicha uppercase">Matcha @ News · Studio</p>
        <h1 className="mt-1.5 font-heading text-h1 text-ink">Đơn cộng tác</h1>
        <p className="mt-2 max-w-[72ch] font-sans text-ui text-muted">
          Hàng chờ đơn xin cộng tác: đọc phần giới thiệu và bài mẫu, duyệt để nâng Độc giả lên Cộng
          tác viên hoặc từ chối kèm lý do. Mọi thao tác được kiểm tra lại quyền ở máy chủ và ghi
          audit log.
        </p>
        <p className="mt-2 font-sans text-caption text-muted">
          Trang công khai:{" "}
          <NextLink
            href={CONTRIBUTOR_PUBLIC_PATH}
            className="font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
          >
            {CONTRIBUTOR_PUBLIC_PATH} — Gửi bài cho Matcha @ News
          </NextLink>
        </p>
      </header>

      {data.forbidden ? (
        <p role="status" className={NOTICE_CLASS}>
          Bạn không đủ quyền xem hàng chờ đơn cộng tác. Chỉ biên tập viên trở lên mới vào được mục
          này.{" "}
          <NextLink
            href="/studio"
            className="font-semibold text-[var(--color-on-note)] underline decoration-[1.5px] underline-offset-4"
          >
            Về trang tổng quan
          </NextLink>
        </p>
      ) : !data.ok ? (
        <p role="status" className={NOTICE_CLASS}>
          Chưa tải được danh sách đơn cộng tác từ cơ sở dữ liệu. Bạn thử{" "}
          <a
            href={STUDIO_APPLICATIONS_PATH}
            className="font-semibold text-[var(--color-on-note)] underline decoration-[1.5px] underline-offset-4"
          >
            tải lại trang
          </a>{" "}
          sau ít phút.
        </p>
      ) : (
        <>
          {data.canConfigureSite ? (
            <div className="mt-5">
              <ContributionsModeControl
                currentMode={data.contributionsMode}
                modeOk={data.modeOk}
              />
            </div>
          ) : (
            <section
              aria-labelledby="contributor-mode-readonly-heading"
              className="mt-5 rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)] md:p-5"
            >
              <p className="font-sans text-label text-hojicha uppercase">Chế độ nhận cộng tác</p>
              <h2
                id="contributor-mode-readonly-heading"
                className="mt-1.5 font-heading text-h3 text-ink"
              >
                {data.modeOk
                  ? CONTRIBUTIONS_MODE_LABELS[data.contributionsMode]
                  : "Chưa đọc được cấu hình"}
              </h2>
              <p className="mt-1.5 max-w-[68ch] font-sans text-caption text-muted">
                {data.modeOk
                  ? CONTRIBUTIONS_MODE_DESCRIPTIONS[data.contributionsMode]
                  : "Cơ sở dữ liệu chưa phản hồi nên chưa xác định được chế độ đang bật."}{" "}
                Chỉ quản trị viên mới đổi được chế độ này.
              </p>
            </section>
          )}

          <nav aria-label="Trạng thái đơn cộng tác" className="studio-review-tabs">
            <ul className="studio-review-tabs__list">
              {APPLICATION_FILTER_STATUSES.map((status) => {
                const active = data.filters.status === status;
                const count = data.counts[status] ?? 0;
                return (
                  <li key={status}>
                    <NextLink
                      href={buildStudioApplicationsHref({ status, q: data.filters.q }, 1)}
                      aria-current={active ? "page" : undefined}
                      className="studio-review-tab"
                      data-active={active ? "true" : undefined}
                    >
                      <span>{APPLICATION_FILTER_LABELS[status]}</span>
                      <span className="studio-review-tab__count" aria-label={`${count} đơn`}>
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
            aria-label="Tìm trong đơn cộng tác"
            action={STUDIO_APPLICATIONS_PATH}
            method="get"
            className="mt-5 rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)] md:p-5"
          >
            {data.filters.status !== "pending" ? (
              <input type="hidden" name="status" value={data.filters.status} />
            ) : null}
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <Input
                label="Tìm đơn cộng tác"
                name="q"
                type="search"
                defaultValue={data.filters.q}
                maxLength={STUDIO_CONTRIBUTOR_MAX_QUERY}
                placeholder="Tên ứng viên, tài khoản hoặc nội dung giới thiệu…"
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
                Tìm đơn
              </Button>
            </div>
            {filtersActive ? (
              <p className="mt-3 font-sans text-caption text-muted">
                Đang áp dụng bộ lọc.{" "}
                <NextLink
                  href={STUDIO_APPLICATIONS_PATH}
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
                đơn cộng tác.
              </p>
              <ol className="studio-review-list">
                {data.items.map((item) => (
                  <li key={item.id}>
                    <article
                      className="studio-review-card"
                      aria-labelledby={`application-title-${item.id}`}
                    >
                      <div className="studio-review-card__head">
                        <div className="min-w-0">
                          <span
                            className="studio-status-badge"
                            data-tone={APPLICATION_STATUS_TONES[item.status]}
                            data-status={item.status}
                          >
                            {APPLICATION_STATUS_LABELS[item.status]}
                          </span>
                          <h2
                            id={`application-title-${item.id}`}
                            className="studio-review-card__title"
                          >
                            {item.applicantName}
                          </h2>
                          <p className="mt-1 font-sans text-caption text-muted">
                            @{item.applicantUsername} · Vai trò hiện tại:{" "}
                            {ROLE_LABELS[item.applicantRole]}
                          </p>
                        </div>
                      </div>

                      <p className="studio-workflow-meta">
                        Gửi lúc{" "}
                        {item.createdAtIso ? (
                          <time dateTime={item.createdAtIso}>{item.createdAtLabel}</time>
                        ) : (
                          item.createdAtLabel
                        )}
                      </p>

                      <p className="studio-contributor-message">{item.message}</p>

                      {item.sampleUrls.length > 0 ? (
                        <div>
                          <h3 className="font-sans text-label text-hojicha uppercase">
                            Bài mẫu / liên kết tham khảo
                          </h3>
                          <ul className="studio-contributor-links">
                            {item.sampleUrls.map((url) => (
                              <li key={url}>
                                <a
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow ugc"
                                  className="font-sans text-caption text-matcha underline decoration-[1.5px] underline-offset-4 break-all hover:text-ink"
                                >
                                  {url}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <p className="font-sans text-caption text-muted">
                          Ứng viên không đính kèm liên kết bài mẫu.
                        </p>
                      )}

                      {item.status !== "pending" ? (
                        <div className="studio-contributor-decision">
                          <p>
                            Xử lý bởi <strong>{item.reviewerName ?? "—"}</strong>
                            {item.reviewedAtLabel ? (
                              <>
                                {" "}
                                lúc{" "}
                                {item.reviewedAtIso ? (
                                  <time dateTime={item.reviewedAtIso}>
                                    {item.reviewedAtLabel}
                                  </time>
                                ) : (
                                  item.reviewedAtLabel
                                )}
                              </>
                            ) : null}
                          </p>
                          {item.reviewNote ? (
                            <p className="studio-contributor-decision__note">
                              <span className="font-semibold">Ghi chú phản hồi: </span>
                              {item.reviewNote}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <div className="studio-review-card__actions">
                          <ApplicationReviewControls
                            applicationId={item.id}
                            applicantName={item.applicantName}
                            canApprove={item.canApprove}
                            canReject={item.canReject}
                            approveBlockedReason={item.approveBlockedReason}
                          />
                        </div>
                      )}
                    </article>
                  </li>
                ))}
              </ol>
              <Pagination
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                basePath={buildStudioApplicationsHref(data.filters, 1)}
                label="Phân trang đơn cộng tác"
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
                  title="Không có đơn nào khớp từ khoá"
                  description="Thử bỏ bớt từ khoá hoặc đổi trạng thái để xem thêm đơn cộng tác."
                  action={
                    <NextLink
                      href={buildStudioApplicationsHref(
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
                  title={emptyCopy.title}
                  description={emptyCopy.description}
                  action={
                    <NextLink href={STUDIO_APPLICATIONS_PATH} className={SECONDARY_LINK_CLASS}>
                      Về đơn chờ duyệt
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
