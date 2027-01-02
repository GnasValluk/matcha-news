/**
 * Quản lý thành viên `/studio/thanh-vien` (P3-08) — server component thuần.
 *
 * - Chỉ editor/admin vào được (guard route + query kiểm `role:change`).
 * - Lọc theo vai trò/từ khoá trên URL (GET thật), phân trang 10 thành viên.
 * - Mỗi dòng do server tính sẵn các vai trò đích được phép (`can("role:change")`):
 *   editor chỉ thấy Độc giả → Cộng tác viên; admin đổi được mọi vai trò của
 *   người khác; không ai tự đổi vai trò của chính mình.
 * - Đổi vai trò qua client leaf có xác nhận; server vẫn kiểm lại toàn bộ.
 */
import NextLink from "next/link";
import { Pagination } from "@/components/editorial/pagination";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconSearch } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { ROLE_LABELS, USER_ROLES, type UserRole } from "@/features/auth/roles";
import { MemberRoleControl } from "./member-role-control";
import { buildStudioMembersHref, hasActiveStudioMemberFilters } from "./model";
import {
  STUDIO_CONTRIBUTOR_MAX_QUERY,
  STUDIO_MEMBERS_PATH,
  type StudioMembersData,
} from "./types";

const SECONDARY_LINK_CLASS =
  "inline-flex min-h-10 items-center justify-center rounded-[var(--radius-sm)] border-[1.5px] border-ink bg-sheet px-3.5 font-sans text-caption font-semibold text-ink no-underline transition-[background-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-sunk";

const NOTICE_CLASS =
  "mt-5 rounded-[var(--radius-md)] border border-line bg-[var(--color-note-surface)] p-4 font-sans text-ui text-[var(--color-on-note)]";

const ROLE_TONE: Partial<Record<UserRole, "pending" | "positive" | "attention" | "muted">> = {
  reader: "muted",
  contributor: "positive",
  author: "positive",
  editor: "pending",
  admin: "attention",
};

export interface StudioMembersViewProps {
  data: StudioMembersData;
}

function buildRoleHref(role: UserRole | null, q: string): string {
  return buildStudioMembersHref({ role, q }, 1);
}

export function StudioMembersView({ data }: StudioMembersViewProps) {
  const filtersActive = hasActiveStudioMemberFilters(data.filters);
  const hasItems = data.ok && data.items.length > 0;
  const showEmpty = data.ok && data.items.length === 0;
  const totalAll = data.totalMembers;

  return (
    <main
      id="main-content"
      className="studio-members mx-auto w-full max-w-[var(--container)] px-4 py-6 md:px-8 md:py-8"
    >
      <header className="border-b border-line pb-5">
        <p className="font-sans text-label text-hojicha uppercase">Matcha @ News · Studio</p>
        <h1 className="mt-1.5 font-heading text-h1 text-ink">Thành viên</h1>
        <p className="mt-2 max-w-[72ch] font-sans text-ui text-muted">
          Danh sách tài khoản và vai trò truy cập Studio. Biên tập viên chỉ duyệt được Độc giả thành
          Cộng tác viên; Quản trị viên quản lý các vai trò còn lại. Không ai tự đổi vai trò của
          chính mình.
        </p>
        <p className="mt-2 max-w-[72ch] font-sans text-caption text-muted">
          Mọi thay đổi có hiệu lực ngay ở lần kiểm tra quyền kế tiếp, được ghi audit log{" "}
          <code>member.role_change</code> và không cần deploy lại.
        </p>
      </header>

      {data.forbidden ? (
        <p role="status" className={NOTICE_CLASS}>
          Bạn không đủ quyền quản lý thành viên. Chỉ biên tập viên trở lên mới vào được mục này.{" "}
          <NextLink
            href="/studio"
            className="font-semibold text-[var(--color-on-note)] underline decoration-[1.5px] underline-offset-4"
          >
            Về trang tổng quan
          </NextLink>
        </p>
      ) : !data.ok ? (
        <p role="status" className={NOTICE_CLASS}>
          Chưa tải được danh sách thành viên từ cơ sở dữ liệu. Bạn thử{" "}
          <a
            href={STUDIO_MEMBERS_PATH}
            className="font-semibold text-[var(--color-on-note)] underline decoration-[1.5px] underline-offset-4"
          >
            tải lại trang
          </a>{" "}
          sau ít phút.
        </p>
      ) : (
        <>
          <nav aria-label="Lọc thành viên theo vai trò" className="studio-review-tabs">
            <ul className="studio-review-tabs__list">
              <li>
                <NextLink
                  href={buildRoleHref(null, data.filters.q)}
                  aria-current={data.filters.role === null ? "page" : undefined}
                  className="studio-review-tab"
                  data-active={data.filters.role === null ? "true" : undefined}
                >
                  <span>Tất cả</span>
                  <span className="studio-review-tab__count" aria-label={`${totalAll} thành viên`}>
                    {totalAll}
                  </span>
                </NextLink>
              </li>
              {USER_ROLES.map((role) => {
                const active = data.filters.role === role;
                const count = data.counts[role] ?? 0;
                return (
                  <li key={role}>
                    <NextLink
                      href={buildRoleHref(role, data.filters.q)}
                      aria-current={active ? "page" : undefined}
                      className="studio-review-tab"
                      data-active={active ? "true" : undefined}
                    >
                      <span>{ROLE_LABELS[role]}</span>
                      <span className="studio-review-tab__count" aria-label={`${count} thành viên`}>
                        {count}
                      </span>
                    </NextLink>
                  </li>
                );
              })}
            </ul>
          </nav>

          <form
            key={`${data.filters.role ?? "all"}|${data.filters.q}`}
            role="search"
            aria-label="Tìm thành viên"
            action={STUDIO_MEMBERS_PATH}
            method="get"
            className="mt-5 rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)] md:p-5"
          >
            {data.filters.role ? (
              <input type="hidden" name="role" value={data.filters.role} />
            ) : null}
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <Input
                label="Tìm thành viên"
                name="q"
                type="search"
                defaultValue={data.filters.q}
                maxLength={STUDIO_CONTRIBUTOR_MAX_QUERY}
                placeholder="Tên hiển thị, tài khoản hoặc slug…"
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
                Tìm thành viên
              </Button>
            </div>
            {filtersActive ? (
              <p className="mt-3 font-sans text-caption text-muted">
                Đang áp dụng bộ lọc.{" "}
                <NextLink
                  href={STUDIO_MEMBERS_PATH}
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
                {data.meta.totalItems} thành viên.
              </p>
              <ol className="studio-review-list">
                {data.items.map((item) => (
                  <li key={item.id}>
                    <article
                      className="studio-review-card"
                      aria-labelledby={`member-title-${item.id}`}
                    >
                      <div className="studio-review-card__head">
                        <div className="min-w-0">
                          <span
                            className="studio-status-badge"
                            data-tone={ROLE_TONE[item.role] ?? "muted"}
                            data-role={item.role}
                          >
                            {item.roleLabel}
                          </span>
                          <h2
                            id={`member-title-${item.id}`}
                            className="studio-review-card__title"
                          >
                            {item.displayName}
                            {item.isSelf ? (
                              <span className="studio-member-self"> · Bạn</span>
                            ) : null}
                          </h2>
                          <p className="mt-1 font-sans text-caption text-muted">
                            @{item.username} · Tham gia từ{" "}
                            {item.createdAtIso ? (
                              <time dateTime={item.createdAtIso}>{item.createdAtLabel}</time>
                            ) : (
                              item.createdAtLabel
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="studio-member-role-row">
                        {item.canChangeRole ? (
                          <MemberRoleControl
                            userId={item.id}
                            memberName={item.displayName}
                            currentRole={item.role}
                            options={item.roleOptions}
                          />
                        ) : (
                          <p className="font-sans text-caption text-muted">
                            {item.blockedReason ??
                              "Bạn không có quyền đổi vai trò của thành viên này."}
                          </p>
                        )}
                      </div>
                    </article>
                  </li>
                ))}
              </ol>
              <Pagination
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                basePath={buildStudioMembersHref(data.filters, 1)}
                label="Phân trang thành viên"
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
                  title="Không có thành viên nào khớp từ khoá"
                  description="Thử bỏ bớt từ khoá hoặc đổi vai trò để xem thêm thành viên."
                  action={
                    <NextLink
                      href={buildRoleHref(data.filters.role, "")}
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
                  title="Chưa có thành viên nào ở vai trò này"
                  description="Tài khoản mới đăng ký sẽ bắt đầu ở vai trò Độc giả; khi được duyệt đơn cộng tác, họ chuyển sang Cộng tác viên."
                  action={
                    <NextLink href={STUDIO_MEMBERS_PATH} className={SECONDARY_LINK_CLASS}>
                      Xem tất cả thành viên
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
