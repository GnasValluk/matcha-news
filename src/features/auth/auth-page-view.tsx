import { Footer } from "@/components/editorial/footer";
import { Masthead } from "@/components/editorial/masthead";
import { getCurrentDate } from "@/lib/date";
import { AuthForm } from "./auth-form";
import { AUTH_PAGE_META } from "./metadata";
import { ROLE_LABELS } from "./roles";
import type { AuthPageKind } from "./types";

export interface AuthPageViewProps {
  kind: AuthPageKind;
  /** Ngày masthead — truyền để test ổn định. */
  today?: Date | string;
}

const ROLE_GUIDE = [
  {
    label: ROLE_LABELS.reader,
    detail: "Đọc bài, lưu bài trên máy và gửi đơn cộng tác khi cổng cộng tác mở.",
  },
  {
    label: `${ROLE_LABELS.contributor} · ${ROLE_LABELS.author}`,
    detail: "Viết bản nháp và gửi biên tập duyệt; tác giả được tự xuất bản bài của mình.",
  },
  {
    label: `${ROLE_LABELS.editor} · ${ROLE_LABELS.admin}`,
    detail: "Duyệt bài, quản lý chuyên mục, media, bản tin và cấu hình tòa soạn.",
  },
] as const;

/** Khung trang đăng nhập/đăng ký (server component): 1 `<h1>`, form tối giản, không JSON-LD. */
export function AuthPageView({ kind, today }: AuthPageViewProps) {
  const meta = AUTH_PAGE_META[kind];
  const isLogin = kind === "login";
  const mastheadDate = today ?? getCurrentDate();

  return (
    <>
      <Masthead date={mastheadDate} />

      <main id="main-content" className="bg-page text-ink">
        <div className="mx-auto w-full max-w-[var(--container)] px-5 py-10 md:px-8 md:py-14 xl:px-6">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-10">
            <section aria-labelledby="auth-heading" className="lg:col-span-5">
              <p className="font-sans text-label text-hojicha uppercase">Khu vực tài khoản</p>
              <h1 id="auth-heading" className="mt-2 font-heading text-display-lg text-ink">
                {meta.title}
              </h1>
              <p className="mt-4 max-w-[46ch] font-prose text-body-lg text-muted">
                {isLogin
                  ? "Dùng email nhận mã xác nhận 6 số hoặc tài khoản Google để vào Studio. Không cần nhớ mật khẩu."
                  : "Tạo tài khoản bằng email hoặc Google để lưu bài và gửi đơn cộng tác. Tài khoản mới bắt đầu với vai trò Độc giả."}
              </p>

              <div className="mt-8 rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)]">
                <h2 className="font-sans text-label text-hojicha uppercase">
                  Vai trò trong tòa soạn
                </h2>
                <ul className="mt-3 space-y-3">
                  {ROLE_GUIDE.map((item) => (
                    <li key={item.label} className="font-sans text-caption text-muted">
                      <span className="block font-semibold text-ink">{item.label}</span>
                      {item.detail}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 border-t border-line pt-3 font-sans text-caption text-muted">
                  Quyền vào Studio do tòa soạn cấp; hệ thống không bao giờ nhận vai trò từ trình duyệt.
                </p>
              </div>
            </section>

            <section aria-labelledby="auth-form-heading" className="lg:col-span-6 lg:col-start-7">
              <div className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-7">
                <h2 id="auth-form-heading" className="font-heading text-h3 text-ink">
                  {isLogin ? "Vào bằng email hoặc Google" : "Bắt đầu bằng email hoặc Google"}
                </h2>
                <p className="mt-1.5 font-sans text-caption text-muted">
                  Không cần mật khẩu. Tài khoản mới mặc định là Độc giả; quyền vào Studio do tòa soạn
                  cấp.
                </p>
                <div className="mt-6">
                  <AuthForm mode={kind} />
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
