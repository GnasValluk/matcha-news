/**
 * Trang công khai `/cong-tac` — "Gửi bài cho Matcha @ News" (P3-08).
 *
 * Server component thuần, nhận dữ liệu đã dựng (`PublicContributorPageData`):
 * - Hiển thị đúng theo cờ `contributions.mode` (off / invite_only / apply) đọc
 *   từ DB mỗi request — đổi trong Studio có hiệu lực ngay, không cần deploy.
 * - Khách chưa đăng nhập: CTA đăng nhập/đăng ký kèm `next=/cong-tac`.
 * - Reader: xem trạng thái đơn gần nhất (chờ duyệt/đã rút/bị từ chối kèm lý do)
 *   hoặc form gửi đơn + rút đơn khi đang chờ.
 * - Một `<h1>`, breadcrumb không JSON-LD riêng, Matchi chỉ ở newsletter/footer.
 * - Chỉ dùng token ngữ nghĩa; không bịa email/liên hệ khi chưa có.
 */
import NextLink from "next/link";
import { Breadcrumb, type BreadcrumbItem } from "@/components/editorial/breadcrumb";
import { Footer } from "@/components/editorial/footer";
import { Masthead } from "@/components/editorial/masthead";
import { NewsletterForm } from "@/components/editorial/newsletter-form";
import { IconArrowRight } from "@/components/ui/icons";
import { ROLE_LABELS } from "@/features/auth/roles";
import { SIGNUP_PATH, buildAuthPageHref, buildLoginHref } from "@/features/auth/paths";
import { getCurrentDate } from "@/lib/date";
import { ContributorApplicationForm } from "./application-form";
import {
  PUBLIC_CONTRIBUTOR_COPY,
  canReaderReapply,
  shouldShowApplicationForm,
} from "./model";
import {
  APPLICATION_STATUS_LABELS,
  CONTRIBUTIONS_MODE_LABELS,
  CONTRIBUTOR_PUBLIC_PATH,
  type ContributorApplicationStatus,
  type PublicContributorPageData,
} from "./types";
import { WithdrawApplicationButton } from "./withdraw-application-button";

const CONTAINER = "mx-auto w-full max-w-[var(--container)] px-5 md:px-8 xl:px-6";

const CARD_CLASS =
  "rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-6";

const STATUS_NOTE_CLASS =
  "rounded-[var(--radius-sm)] border border-line bg-[var(--color-note-surface)] p-4 font-sans text-caption text-[var(--color-on-note)]";

const SECONDARY_LINK_CLASS =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-sm)] border-[1.5px] border-ink bg-sheet px-4 font-sans text-ui font-semibold text-ink no-underline transition-colors duration-[var(--duration-fast)] hover:bg-sunk";

const STEPS = [
  {
    title: "1. Tạo tài khoản Độc giả",
    detail: "Đăng ký bằng email hoặc Google. Tài khoản mới luôn bắt đầu ở vai trò Độc giả.",
  },
  {
    title: "2. Gửi đơn ngắn",
    detail:
      "Giới thiệu bản thân, chủ đề muốn viết và vài bài mẫu. Mỗi tài khoản chỉ có một đơn đang chờ duyệt.",
  },
  {
    title: "3. Biên tập xem xét",
    detail:
      "Biên tập viên phản hồi qua email. Khi được duyệt, tài khoản nâng lên Cộng tác viên và bạn viết bản nháp trong Studio.",
  },
  {
    title: "4. Bài đi qua biên tập",
    detail:
      "Cộng tác viên gửi bài chờ duyệt; biên tập viên đọc, yêu cầu sửa hoặc xuất bản. Không có chuyện tự động xuất bản.",
  },
] as const;

const CRITERIA = [
  "Bài viết gốc, không sao chép hoặc dịch lại nội dung có bản quyền.",
  "Ưu tiên phân tích có nguồn rõ ràng; số liệu và trích dẫn phải kiểm chứng được.",
  "Tôn trọng nguyên tắc biên tập: không giật tít gây hiểu nhầm, không bịa nguồn.",
  "Cam kết phản hồi yêu cầu chỉnh sửa của biên tập trước khi bài lên sóng.",
] as const;

function statusOf(data: PublicContributorPageData): ContributorApplicationStatus | null {
  return data.application?.status ?? null;
}

function ApplicationStatusCard({ data }: { data: PublicContributorPageData }) {
  const application = data.application;
  if (!application) return null;
  const status = application.status;
  const headingId = `contributor-application-${status}-heading`;

  if (status === "pending") {
    return (
      <section aria-labelledby={headingId} className={CARD_CLASS}>
        <p className="font-sans text-label text-hojicha uppercase">Đơn cộng tác của bạn</p>
        <h2 id={headingId} className="mt-2 font-heading text-h3 text-ink">
          {APPLICATION_STATUS_LABELS.pending}
        </h2>
        <p className="mt-2 max-w-[62ch] font-prose text-body text-muted">
          Tòa soạn đã nhận đơn gửi lúc{" "}
          {application.createdAtIso ? (
            <time dateTime={application.createdAtIso}>{application.createdAtLabel}</time>
          ) : (
            application.createdAtLabel
          )}
          . Biên tập viên sẽ xem xét và phản hồi qua email tài khoản của bạn.
        </p>
        <p className={`mt-4 ${STATUS_NOTE_CLASS}`}>
          Trong lúc chờ, bạn vẫn đọc và lưu bài bình thường. Nếu cần chỉnh sửa hoặc gửi lại, hãy rút
          đơn đang chờ rồi gửi đơn mới.
        </p>
        <div className="mt-4">
          <WithdrawApplicationButton />
        </div>
      </section>
    );
  }

  if (status === "approved") {
    return (
      <section aria-labelledby={headingId} className={CARD_CLASS}>
        <p className="font-sans text-label text-hojicha uppercase">Đơn cộng tác của bạn</p>
        <h2 id={headingId} className="mt-2 font-heading text-h3 text-ink">
          {APPLICATION_STATUS_LABELS.approved}
        </h2>
        <p className="mt-2 max-w-[62ch] font-prose text-body text-muted">
          Đơn xin cộng tác của bạn đã được duyệt. Tài khoản của bạn đã được nâng lên vai trò Cộng
          tác viên.
        </p>
      </section>
    );
  }

  // rejected hoặc withdrawn — người dùng được gửi đơn mới.
  const canReapply = canReaderReapply(application);
  return (
    <section aria-labelledby={headingId} className={CARD_CLASS}>
      <p className="font-sans text-label text-hojicha uppercase">Đơn cộng tác gần nhất</p>
      <h2 id={headingId} className="mt-2 font-heading text-h3 text-ink">
        {APPLICATION_STATUS_LABELS[status]}
      </h2>
      <p className="mt-2 max-w-[62ch] font-prose text-body text-muted">
        {status === "withdrawn"
          ? "Bạn đã rút đơn cộng tác trước đó."
          : "Tòa soạn chưa thể duyệt đơn cộng tác gần nhất của bạn."}
        {application.reviewedAtLabel ? (
          <>
            {" "}
            Xử lý lúc{" "}
            {application.reviewedAtIso ? (
              <time dateTime={application.reviewedAtIso}>{application.reviewedAtLabel}</time>
            ) : (
              application.reviewedAtLabel
            )}
            .
          </>
        ) : null}
      </p>
      {application.reviewNote ? (
        <p className={`mt-4 ${STATUS_NOTE_CLASS}`}>
          <span className="font-semibold">Phản hồi từ biên tập: </span>
          {application.reviewNote}
        </p>
      ) : null}
      {canReapply ? (
        <p className="mt-3 font-sans text-caption text-muted">
          Bạn có thể bổ sung thêm bài mẫu hoặc chỉnh phần giới thiệu rồi gửi đơn mới bên dưới.
        </p>
      ) : null}
    </section>
  );
}

function ContributorStatusPanel({ data }: { data: PublicContributorPageData }) {
  if (!data.modeOk) {
    return (
      <section aria-labelledby="contributor-status-heading" className={CARD_CLASS}>
        <h2 id="contributor-status-heading" className="font-heading text-h3 text-ink">
          Chưa tải được cấu hình nhận cộng tác
        </h2>
        <p role="status" className="mt-2 max-w-[62ch] font-sans text-ui text-muted">
          Hệ thống đang gặp sự cố tạm thời nên chưa thể nhận đơn. Bạn quay lại trang này sau ít
          phút nhé.
        </p>
      </section>
    );
  }

  if (data.mode === "off") {
    return (
      <section aria-labelledby="contributor-status-heading" className={CARD_CLASS}>
        <p className="font-sans text-label text-hojicha uppercase">
          {CONTRIBUTIONS_MODE_LABELS.off}
        </p>
        <h2 id="contributor-status-heading" className="mt-2 font-heading text-h3 text-ink">
          Cổng cộng tác đang tạm đóng
        </h2>
        <p className="mt-2 max-w-[62ch] font-prose text-body text-muted">
          Matcha @ News tạm dừng nhận đơn cộng tác mới. Bạn vẫn có thể đọc bài, đăng ký bản tin
          hoặc quay lại sau khi tòa soạn mở lại.
        </p>
      </section>
    );
  }

  if (data.mode === "invite_only") {
    return (
      <section aria-labelledby="contributor-status-heading" className={CARD_CLASS}>
        <p className="font-sans text-label text-hojicha uppercase">
          {CONTRIBUTIONS_MODE_LABELS.invite_only}
        </p>
        <h2 id="contributor-status-heading" className="mt-2 font-heading text-h3 text-ink">
          Hiện chỉ nhận cộng tác viên theo lời mời
        </h2>
        <p className="mt-2 max-w-[62ch] font-prose text-body text-muted">
          Tòa soạn đang mời trực tiếp từng cộng tác viên và chưa mở form nhận đơn công khai. Nếu
          được mời, bạn sẽ nhận thông tin tài khoản từ biên tập viên.
        </p>
      </section>
    );
  }

  if (!data.isAuthenticated) {
    const loginHref = buildLoginHref(CONTRIBUTOR_PUBLIC_PATH);
    const signupHref = buildAuthPageHref(SIGNUP_PATH, CONTRIBUTOR_PUBLIC_PATH);
    return (
      <section aria-labelledby="contributor-status-heading" className={CARD_CLASS}>
        <p className="font-sans text-label text-hojicha uppercase">Bắt đầu</p>
        <h2 id="contributor-status-heading" className="mt-2 font-heading text-h3 text-ink">
          Đăng nhập để gửi đơn cộng tác
        </h2>
        <p className="mt-2 max-w-[62ch] font-prose text-body text-muted">
          Đơn cộng tác gắn với tài khoản Độc giả để tòa soạn phản hồi qua email và cấp quyền viết bài
          khi được duyệt. Bạn chưa có tài khoản? Đăng ký mất chưa tới một phút.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <NextLink href={loginHref} className={SECONDARY_LINK_CLASS}>
            Đăng nhập
          </NextLink>
          <NextLink href={signupHref} className={SECONDARY_LINK_CLASS}>
            Tạo tài khoản Độc giả
          </NextLink>
        </div>
      </section>
    );
  }

  if (data.viewerRole && data.viewerRole !== "reader") {
    return (
      <section aria-labelledby="contributor-status-heading" className={CARD_CLASS}>
        <p className="font-sans text-label text-hojicha uppercase">Tài khoản của bạn</p>
        <h2 id="contributor-status-heading" className="mt-2 font-heading text-h3 text-ink">
          Bạn đã ở vai trò {ROLE_LABELS[data.viewerRole]}
        </h2>
        <p className="mt-2 max-w-[62ch] font-prose text-body text-muted">
          Tài khoản này đã có quyền vào Studio để viết bản nháp và gửi biên tập duyệt, nên không cần
          gửi đơn cộng tác nữa.
        </p>
        <div className="mt-4">
          <NextLink href="/studio" className={SECONDARY_LINK_CLASS}>
            Vào Studio
          </NextLink>
        </div>
      </section>
    );
  }

  if (statusOf(data) === "pending") {
    return <ApplicationStatusCard data={data} />;
  }

  return null;
}

export interface ContributorPageViewProps {
  data: PublicContributorPageData;
  siteUrl: string;
  /** Ngày hiển thị trên masthead — server truyền để test ổn định. */
  today?: Date | string;
}

export function ContributorPageView({ data, siteUrl, today }: ContributorPageViewProps) {
  const mastheadDate = today ?? getCurrentDate();
  const breadcrumbs: BreadcrumbItem[] = [
    { label: "Trang chủ", href: "/" },
    { label: "Gửi bài cộng tác" },
  ];
  const showForm = shouldShowApplicationForm(data);
  const showNonPendingStatus =
    data.modeOk &&
    data.mode === "apply" &&
    data.isAuthenticated &&
    data.viewerRole === "reader" &&
    statusOf(data) !== null &&
    statusOf(data) !== "pending";

  return (
    <>
      <Masthead activeHref={CONTRIBUTOR_PUBLIC_PATH} date={mastheadDate} />

      <main id="main-content" className="bg-page text-ink">
        <div className={CONTAINER}>
          <Breadcrumb
            items={breadcrumbs}
            siteUrl={siteUrl}
            includeJsonLd={false}
            className="pt-5 pb-1 md:pt-7"
          />

          <header className="mt-5 border-b border-line pb-7 md:pb-9">
            <p className="font-sans text-label text-hojicha uppercase">
              {PUBLIC_CONTRIBUTOR_COPY.eyebrow}
            </p>
            <h1 className="mt-2 max-w-[24ch] font-heading text-display-lg text-ink">
              {PUBLIC_CONTRIBUTOR_COPY.title}
            </h1>
            <p className="mt-4 max-w-[64ch] font-prose text-dek text-muted">
              {PUBLIC_CONTRIBUTOR_COPY.intro}
            </p>
          </header>

          <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-8 xl:gap-10">
            <div className="min-w-0 space-y-6 lg:col-span-8">
              <ContributorStatusPanel data={data} />
              {showNonPendingStatus ? <ApplicationStatusCard data={data} /> : null}

              {showForm ? (
                <section aria-labelledby="contributor-form-heading" className={CARD_CLASS}>
                  <p className="font-sans text-label text-hojicha uppercase">Đơn xin cộng tác</p>
                  <h2 id="contributor-form-heading" className="mt-2 font-heading text-h3 text-ink">
                    Kể cho tòa soạn nghe về bạn
                  </h2>
                  <p className="mt-2 max-w-[62ch] font-sans text-caption text-muted">
                    Đơn được gửi tới hàng chờ biên tập. Mỗi tài khoản chỉ có một đơn đang chờ duyệt;
                    bạn có thể rút đơn bất cứ lúc nào trước khi có kết quả.
                  </p>
                  <div className="mt-5">
                    <ContributorApplicationForm />
                  </div>
                </section>
              ) : null}

              {data.modeOk && data.mode === "apply" && data.isAuthenticated && data.viewerRole === "reader" && !showForm && statusOf(data) === null ? (
                <p role="status" className={STATUS_NOTE_CLASS}>
                  Tài khoản của bạn chưa thể gửi đơn lúc này. Bạn tải lại trang để kiểm tra trạng
                  thái mới nhất nhé.
                </p>
              ) : null}
            </div>

            <aside
              aria-labelledby="contributor-guide-heading"
              className="min-w-0 space-y-6 lg:sticky lg:top-28 lg:col-span-4"
            >
              <section className={CARD_CLASS}>
                <p className="font-sans text-label text-hojicha uppercase">Quy trình</p>
                <h2 id="contributor-guide-heading" className="mt-2 font-heading text-h3 text-ink">
                  Từ đơn cộng tác tới bài lên sóng
                </h2>
                <ol className="mt-4 space-y-4">
                  {STEPS.map((step) => (
                    <li key={step.title} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
                      <p className="font-sans text-ui font-semibold text-ink">{step.title}</p>
                      <p className="mt-1 font-sans text-caption text-muted">{step.detail}</p>
                    </li>
                  ))}
                </ol>
              </section>

              <section className={CARD_CLASS}>
                <p className="font-sans text-label text-hojicha uppercase">Tiêu chí</p>
                <h2 className="mt-2 font-heading text-h4 text-ink">Tòa soạn tìm gì ở bài cộng tác?</h2>
                <ul className="mt-3 space-y-2 pl-5 font-sans text-caption text-muted marker:text-hojicha list-disc">
                  {CRITERIA.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p className="mt-4 border-t border-line pt-3 font-sans text-caption text-muted">
                  Đọc thêm{" "}
                  <NextLink
                    href="/nguyen-tac-bien-tap"
                    className="inline-flex min-h-9 items-center font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
                  >
                    Nguyên tắc biên tập
                    <IconArrowRight size={14} aria-hidden="true" className="ml-1" />
                  </NextLink>{" "}
                  hoặc{" "}
                  <NextLink
                    href="/gioi-thieu"
                    className="inline-flex min-h-9 items-center font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
                  >
                    Giới thiệu về Matcha @ News
                    <IconArrowRight size={14} aria-hidden="true" className="ml-1" />
                  </NextLink>
                  .
                </p>
              </section>
            </aside>
          </div>
        </div>

        <div
          id="ban-tin"
          className={`${CONTAINER} mt-12 border-t border-line py-12 md:mt-16 md:py-16`}
        >
          <NewsletterForm headingLevel="h2" />
        </div>
      </main>

      <Footer />
    </>
  );
}
