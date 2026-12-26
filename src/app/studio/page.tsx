import type { Metadata } from "next";
import NextLink from "next/link";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/features/auth/actions";
import { ROLE_LABELS } from "@/features/auth/roles";
import { requireStudioUser } from "@/features/auth/session";

/** Trang Studio tối thiểu chứng minh guard (P3-01); shell đầy đủ ở P3-02. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Studio",
  robots: { index: false, follow: false },
};

export default async function StudioPage() {
  const user = await requireStudioUser();
  const roleLabel = ROLE_LABELS[user.profile.role];

  return (
    <main id="main-content" className="mx-auto w-full max-w-[var(--container)] px-5 py-10 md:px-8 md:py-14">
      <header className="border-b border-line pb-6">
        <p className="font-sans text-label text-hojicha uppercase">Matcha @ News · Studio</p>
        <h1 className="mt-2 font-heading text-display-lg text-ink">Xin chào, {user.profile.displayName}</h1>
        <p className="mt-3 max-w-[60ch] font-prose text-body-lg text-muted">
          Bạn đang đăng nhập với vai trò <strong className="font-semibold text-ink">{roleLabel}</strong>.
          Khung Studio đầy đủ (danh sách bài, trình soạn thảo, media, quy trình duyệt) sẽ được dựng ở
          P3-02; trang này xác nhận phiên và phân quyền đã hoạt động.
        </p>
      </header>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)]">
          <h2 className="font-heading text-h3 text-ink">Tài khoản</h2>
          <dl className="mt-4 space-y-2 font-sans text-ui">
            <div>
              <dt className="text-caption text-muted">Tên hiển thị</dt>
              <dd className="font-medium text-ink">{user.profile.displayName}</dd>
            </div>
            <div>
              <dt className="text-caption text-muted">Tên đăng nhập</dt>
              <dd className="font-mono text-caption break-all text-ink">{user.profile.username}</dd>
            </div>
            <div>
              <dt className="text-caption text-muted">Email</dt>
              <dd className="font-sans text-ui break-all text-ink">{user.email ?? "Chưa có email"}</dd>
            </div>
            <div>
              <dt className="text-caption text-muted">Vai trò</dt>
              <dd className="font-medium text-ink">
                {roleLabel} <span className="font-mono text-caption text-muted">({user.profile.role})</span>
              </dd>
            </div>
          </dl>
        </section>

        <section className="flex flex-col items-start gap-3 rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)]">
          <h2 className="font-heading text-h3 text-ink">Điều hướng</h2>
          <NextLink
            href="/"
            className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] px-2 font-sans text-ui font-medium text-ink underline decoration-[1.5px] underline-offset-4 hover:text-matcha"
          >
            Về trang chủ Matcha @ News
          </NextLink>
          <form action={signOutAction} className="mt-2">
            <Button type="submit" variant="secondary">
              Đăng xuất
            </Button>
          </form>
        </section>
      </div>
    </main>
  );
}
