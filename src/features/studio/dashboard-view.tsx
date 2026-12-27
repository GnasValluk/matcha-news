/**
 * View dashboard Studio theo vai trò (P3-02) — server component thuần.
 *
 * - Một `<h1>`; toàn bộ số liệu/thông báo lấy từ `StudioDashboardData` đã tính
 *   theo quyền ở server, không đọc lại role từ client.
 * - `data.ok = false` (DB lỗi): thẻ số hiện "—", thay vì bảng trống ghi rõ là
 *   chưa tải được; không bịa số hay thông báo.
 * - Matchi chỉ xuất hiện ở empty state khi chưa có bài viết nào.
 */
import NextLink from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { IconArrowRight, IconLogout, IconPlus } from "@/components/ui/icons";
import { NotificationPanel } from "@/components/studio/notification-panel";
import { PostTable } from "@/components/studio/post-table";
import { StatCard } from "@/components/studio/stat-card";
import { StudioIcon } from "@/components/studio/studio-icon";
import type { StudioDashboardData, StudioViewer } from "./types";
import { ROLE_DASHBOARD_DESCRIPTIONS } from "./model";

export interface StudioDashboardViewProps {
  data: StudioDashboardData;
  viewer: StudioViewer;
  signOut: () => Promise<void>;
  /** Đang quay về từ guard của một mục không đủ quyền (`?loi=khong-du-quyen`). */
  forbiddenNotice?: boolean;
}

const NOTICE_CLASS =
  "mt-5 rounded-[var(--radius-md)] border border-line bg-[var(--color-note-surface)] p-4 font-sans text-ui text-[var(--color-on-note)]";

const PRIMARY_LINK_CLASS =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-matcha px-4 font-sans text-ui font-semibold text-on-matcha shadow-[var(--shadow-print)] transition-[background-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:-translate-y-px hover:bg-matcha-hover active:translate-y-0 active:shadow-[var(--shadow-press)]";

const CARD_CLASS =
  "rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)] md:p-5";

export function StudioDashboardView({
  data,
  viewer,
  signOut,
  forbiddenNotice = false,
}: StudioDashboardViewProps) {
  const postsNav = data.shortcuts.find((item) => item.key === "posts") ?? null;
  const hasRecent = data.ok && data.recentPosts.length > 0;
  const showEmpty = data.ok && data.recentPosts.length === 0;

  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-[var(--container)] px-4 py-6 md:px-8 md:py-8"
    >
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div className="min-w-0">
          <p className="font-sans text-label text-hojicha uppercase">Matcha @ News · Studio</p>
          <h1 className="mt-1.5 font-heading text-h1 text-ink">Xin chào, {viewer.displayName}</h1>
          <p className="mt-2 max-w-[68ch] font-sans text-ui text-muted">
            {ROLE_DASHBOARD_DESCRIPTIONS[data.role]}
          </p>
          <p className="mt-2 font-sans text-caption text-muted">
            Vai trò: <strong className="font-semibold text-ink">{viewer.roleLabel}</strong>
            {viewer.email ? (
              <>
                {" "}
                · <span className="break-all">{viewer.email}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.canCreatePost ? (
            <NextLink href="/studio/bai-viet/moi" className={PRIMARY_LINK_CLASS}>
              <IconPlus size={18} aria-hidden="true" />
              Viết bài mới
            </NextLink>
          ) : null}
          <form action={signOut}>
            <Button type="submit" variant="secondary" size="sm" leadingIcon={<IconLogout size={18} />}>
              Đăng xuất
            </Button>
          </form>
        </div>
      </header>

      {forbiddenNotice ? (
        <p role="status" className={NOTICE_CLASS}>
          Bạn không đủ quyền truy cập mục vừa chọn với vai trò{" "}
          <strong className="font-semibold">{viewer.roleLabel}</strong>. Các mục hiện trong điều
          hướng bên trái là những mục vai trò của bạn được phép dùng.
        </p>
      ) : null}

      {!data.ok ? (
        <p role="status" className={NOTICE_CLASS}>
          Chưa tải được số liệu bài viết từ cơ sở dữ liệu. Các thẻ số liệu bên dưới đang để
          trống thay vì đoán số; bạn thử{" "}
          <a
            href="/studio"
            className="font-semibold text-[var(--color-on-note)] underline decoration-[1.5px] underline-offset-4"
          >
            tải lại trang
          </a>{" "}
          sau ít phút.
        </p>
      ) : null}

      <section aria-labelledby="studio-stats-heading" className="mt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="studio-stats-heading" className="font-heading text-h3 text-ink">
            Tóm tắt theo vai trò
          </h2>
          {data.ok ? (
            <p className="font-sans text-caption text-muted">
              Tổng {data.totalPosts} bài trong phạm vi quyền của bạn.
            </p>
          ) : null}
        </div>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {data.stats.map((stat) => (
            <StatCard key={stat.id} stat={stat} />
          ))}
        </dl>
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <section aria-labelledby="studio-recent-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="studio-recent-heading" className="font-heading text-h3 text-ink">
                {data.showAuthor ? "Bài viết gần đây trong tòa soạn" : "Bài viết gần đây của bạn"}
              </h2>
              {postsNav ? (
                <NextLink
                  href={postsNav.href}
                  className="inline-flex min-h-10 items-center gap-1 rounded-[var(--radius-xs)] font-sans text-caption font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
                >
                  Xem bài viết
                  <IconArrowRight size={16} aria-hidden="true" />
                </NextLink>
              ) : null}
            </div>

            {hasRecent ? (
              <PostTable
                posts={data.recentPosts}
                showAuthor={data.showAuthor}
                className="mt-3"
              />
            ) : showEmpty ? (
              <div className="mt-3 rounded-[var(--radius-md)] border border-dashed border-line bg-sheet">
                <EmptyState
                  scene="search-empty"
                  headingLevel="h3"
                  title="Chưa có bài viết nào"
                  description={
                    data.canCreatePost
                      ? "Bạn chưa có bài viết nào trong Studio. Bắt đầu từ một bản nháp — bài mới luôn ở trạng thái nháp và qua biên tập trước khi xuất bản."
                      : "Chưa có bài viết nào trong phạm vi quyền của bạn."
                  }
                  action={
                    data.canCreatePost ? (
                      <NextLink href="/studio/bai-viet/moi" className={PRIMARY_LINK_CLASS}>
                        <IconPlus size={18} aria-hidden="true" />
                        Viết bài đầu tiên
                      </NextLink>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <p className="mt-3 rounded-[var(--radius-md)] border border-dashed border-line bg-sheet p-4 font-sans text-ui text-muted">
                Chưa tải được danh sách bài viết gần đây. Bạn thử tải lại trang sau ít phút.
              </p>
            )}
          </section>

          {data.shortcuts.length > 0 ? (
            <section aria-labelledby="studio-shortcuts-heading" className={CARD_CLASS}>
              <h2 id="studio-shortcuts-heading" className="font-heading text-h3 text-ink">
                Lối tắt theo vai trò
              </h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {data.shortcuts.map((item) => (
                  <li key={item.key}>
                    <NextLink
                      href={item.href}
                      className="flex min-h-11 items-start gap-3 rounded-[var(--radius-sm)] border border-line bg-page p-3 transition-colors duration-[var(--duration-fast)] hover:border-ink hover:bg-matcha-soft"
                    >
                      <StudioIcon name={item.icon} size={20} className="mt-0.5 text-matcha" />
                      <span className="min-w-0">
                        <span className="block font-sans text-ui font-semibold text-ink">
                          {item.label}
                        </span>
                        <span className="mt-0.5 block font-sans text-caption text-muted">
                          {item.description}
                        </span>
                      </span>
                    </NextLink>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="space-y-6 xl:col-span-4">
          <NotificationPanel notifications={data.notifications} loadingFailed={!data.ok} />
        </div>
      </div>
    </main>
  );
}
