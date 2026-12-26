import type { ReactNode } from "react";
import { ArticleCard } from "@/components/editorial/article-card";
import { Breadcrumb } from "@/components/editorial/breadcrumb";
import { Footer } from "@/components/editorial/footer";
import { Masthead } from "@/components/editorial/masthead";
import { SectionHeading } from "@/components/editorial/section-heading";
import { Toc } from "@/components/editorial/toc";
import { EmptyState } from "@/components/ui/empty-state";
import { DEMO_COVER, DEMO_DATE, DEMO_SEARCH_TRENDING, DEMO_TOC } from "./editorial-demo-data";
import { EditorialInteractive } from "./editorial-interactive";

function DemoFrame({
  title,
  note,
  children,
  className,
}: {
  title: string;
  note?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className="rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)] md:p-6">
      <h3 className="font-sans text-label text-hojicha uppercase">{title}</h3>
      {note ? <p className="mt-1.5 font-sans text-caption text-muted">{note}</p> : null}
      <div className={className ? `mt-5 ${className}` : "mt-5"}>{children}</div>
    </section>
  );
}

const DEMO_BREADCRUMB = [
  { label: "Trang chủ", href: "/" },
  { label: "Chủ đề", href: "/#chu-de" },
  { label: "Công nghệ", href: "/chu-de/cong-nghe" },
  { label: "Bài mẫu · Vì sao tòa soạn chọn ủ tin chậm?" },
] as const;

/** Trưng bày component biên tập (P1-07) — chỉ dùng trong /lab; dữ liệu đều là mẫu. */
export function EditorialShowcase() {
  return (
    <div className="space-y-10">
      <DemoFrame
        title="Masthead · sticky gọn khi cuộn"
        note="Thanh ngày + số kỳ + tìm kiếm + Quán đêm; mobile (<1024px) dùng Sheet toàn màn hình; ⌘K/Ctrl+K mở tìm kiếm, Esc đóng và trả focus. Thử cuộn trang để thấy thanh trên thu gọn."
        className="overflow-x-clip rounded-[var(--radius-sm)] border border-line"
      >
        <div className="-m-5 md:-m-6">
          <Masthead
            date={DEMO_DATE}
            issueLabel="Số 12 · 2026"
            activeHref="/xu-huong"
            searchTrending={DEMO_SEARCH_TRENDING}
          />
        </div>
      </DemoFrame>

      <DemoFrame
        title="SectionHeading & Breadcrumb"
        note="SectionHeading: nhãn nhỏ + Fraunces + nét cọ + link xem thêm. Breadcrumb kèm JSON-LD BreadcrumbList (URL tuyệt đối lấy từ NEXT_PUBLIC_SITE_URL)."
      >
        <SectionHeading
          eyebrow="Biên tập"
          title="Tiêu đề khu vực dùng chung toàn site"
          description="Một tiêu đề khu vực nhất quán giúp nhịp đọc giữa các trang không bị hụt, kể cả khi nội dung bên dưới đổi kiểu thẻ."
          href="/xu-huong"
          linkLabel="Xem tất cả xu hướng"
        />
        <div className="mt-5">
          <Breadcrumb items={DEMO_BREADCRUMB} />
        </div>
      </DemoFrame>

      <div className="space-y-6">
        <h3 className="font-heading text-h3 text-ink">ArticleCard — 5 biến thể</h3>

        <DemoFrame
          title="Feature · bố cục 7/5 cho hero"
          note="Ảnh bìa khung giấy + washi tape + stamp; tiêu đề display-lg, dek, meta. Dùng tối đa 1 lần ở hero trang chủ."
        >
          <ArticleCard
            variant="feature"
            title="Bài mẫu · Vì sao tòa soạn chọn ủ tin chậm?"
            href="/bai-viet/bai-mau-u-cham"
            excerpt="Ủ chậm không phải chậm tin, mà là dành thêm một nhịp để kiểm chứng, lắng nghe và viết tử tế trước khi con chữ lên trang."
            category={{ name: "Góc nhìn", href: "/chu-de/goc-nhin" }}
            stamp="Mới"
            author="Ban Biên tập"
            publishedAt={DEMO_DATE}
            readingMinutes={7}
            image={DEMO_COVER}
            headingLevel="h3"
          />
        </DemoFrame>

        <div className="grid gap-6 lg:grid-cols-2">
          <DemoFrame
            title="Sheet · card giấy đứng"
            note="Ảnh 16:10, category + stamp, tiêu đề h3, trích 2–3 dòng, meta. Hover nhấc 2px + gạch chân nét cọ."
          >
            <ArticleCard
              variant="sheet"
              title="Bài mẫu · Một chén trà và ba câu chuyện nghề"
              href="/bai-viet/bai-mau-chen-tra"
              excerpt="Từ bàn pha trà tới bàn biên tập: ba người làm nghề kể về thói quen đọc chậm và cách giữ sự tỉnh táo giữa tin nhanh."
              category={{ name: "Đời sống", href: "/chu-de/doi-song" }}
              stamp="Matcha chọn"
              author="Ban Biên tập"
              publishedAt={DEMO_DATE}
              readingMinutes={5}
              image={DEMO_COVER}
              headingLevel="h4"
            />
          </DemoFrame>

          <div className="space-y-6">
            <DemoFrame
              title="Clipping · hàng ngang gọn"
              note="Thumbnail 96–112px + tiêu đề + meta; dùng cho Bài mới, liên quan, kết quả tìm kiếm. Ảnh có credit hiển thị nhỏ."
            >
              <div className="divide-y divide-line">
                <ArticleCard
                  variant="clipping"
                  title="Bài mẫu · Trí tuệ nhân tạo trong phòng biên tập"
                  href="/bai-viet/bai-mau-ai-bien-tap"
                  category={{ name: "Công nghệ", href: "/chu-de/cong-nghe" }}
                  author="Ban Biên tập"
                  publishedAt={DEMO_DATE}
                  readingMinutes={9}
                  image={DEMO_COVER}
                  headingLevel="h4"
                />
                <ArticleCard
                  variant="clipping"
                  title="Bài mẫu · Bản tin không có ảnh vẫn giữ nhịp đọc"
                  href="/bai-viet/bai-mau-khong-anh"
                  category={{ name: "Thời cuộc", href: "/chu-de/thoi-cuoc" }}
                  author="Ban Biên tập"
                  publishedAt={DEMO_DATE}
                  readingMinutes={4}
                  headingLevel="h4"
                />
              </div>
            </DemoFrame>

            <DemoFrame
              title="Rank · dòng xếp hạng"
              note="Số thứ hạng Fraunces lớn + delta (+2, −1, MỚI) kèm nhãn đọc cho trình đọc màn hình; không lật chiều bằng màu đơn thuần."
            >
              <div className="divide-y divide-line">
                <ArticleCard
                  variant="rank"
                  rank={1}
                  rankDelta={2}
                  title="Bài mẫu · Vì sao tòa soạn chọn ủ tin chậm?"
                  href="/bai-viet/bai-mau-u-cham"
                  category={{ name: "Góc nhìn", href: "/chu-de/goc-nhin" }}
                  author="Ban Biên tập"
                  publishedAt={DEMO_DATE}
                  readingMinutes={7}
                  headingLevel="h4"
                />
                <ArticleCard
                  variant="rank"
                  rank={2}
                  rankDelta="new"
                  title="Bài mẫu · Một chén trà và ba câu chuyện nghề"
                  href="/bai-viet/bai-mau-chen-tra"
                  category={{ name: "Đời sống", href: "/chu-de/doi-song" }}
                  author="Ban Biên tập"
                  publishedAt={DEMO_DATE}
                  readingMinutes={5}
                  headingLevel="h4"
                />
                <ArticleCard
                  variant="rank"
                  rank={3}
                  rankDelta={-1}
                  title="Bài mẫu · Trí tuệ nhân tạo trong phòng biên tập"
                  href="/bai-viet/bai-mau-ai-bien-tap"
                  category={{ name: "Công nghệ", href: "/chu-de/cong-nghe" }}
                  author="Ban Biên tập"
                  publishedAt={DEMO_DATE}
                  readingMinutes={9}
                  headingLevel="h4"
                />
              </div>
            </DemoFrame>
          </div>
        </div>

        <DemoFrame
          title="Note · giấy note “Matcha chọn”"
          note="Chỉ 2–3 thẻ/section: nền kinako-200 cố định ở cả 2 theme, chữ matcha-900; tape + trích lý do biên tập + chữ ký Matchi."
        >
          <div className="grid gap-5 md:grid-cols-2">
            <ArticleCard
              variant="note"
              title="Bài mẫu · Matcha chọn: một góc nhìn được viết tử tế"
              href="/bai-viet/bai-mau-matcha-chon"
              category={{ name: "Góc nhìn", href: "/chu-de/goc-nhin" }}
              editorialReason="Bài có luận cứ rõ, dẫn nguồn đầy đủ và không chạy theo tiêu đề giật gân."
              author="Ban Biên tập"
              publishedAt={DEMO_DATE}
              readingMinutes={7}
              headingLevel="h4"
            />
            <EmptyState
              scene="search-empty"
              headingLevel="h3"
              title="Trạng thái trống mẫu"
              description="EmptyState dùng scene search-empty khi chưa có kết quả; trong /lab chỉ để đối chiếu tỷ lệ với thẻ Note."
              className="justify-center rounded-[var(--radius-sm)] border border-dashed border-line py-5"
            />
          </div>
        </DemoFrame>
      </div>

      <DemoFrame
        title="TOC · sticky desktop / accordion mobile"
        note="Nav aria-label='Mục lục'; desktop sticky bên phải, mobile gập trong details. Active theo IntersectionObserver trên các heading bên dưới — cuộn qua vùng nội dung để thấy đổi."
      >
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_15rem]">
          <div className="space-y-10">
            <section aria-labelledby="lab-toc-1">
              <h4 id="lab-toc-1" className="scroll-mt-32 font-heading text-h3 text-ink">
                Vì sao ủ chậm?
              </h4>
              <p className="mt-2 font-prose text-body text-muted">
                Vùng nội dung mô phỏng để kiểm tra mục lục. Trong bài thật, đây là các heading được
                trích từ Tiptap JSON qua <code className="font-mono">extractToc</code>.
              </p>
            </section>
            <section aria-labelledby="lab-toc-2">
              <h4 id="lab-toc-2" className="scroll-mt-32 font-heading text-h3 text-ink">
                Ba câu hỏi trước khi đăng
              </h4>
              <p className="mt-2 font-prose text-body text-muted">
                Nguồn đã kiểm chứng chưa? Tiêu đề có hứa hẹn quá nội dung không? Người đọc có được
                đối xử tử tế không? Ba câu hỏi giữ nhịp biên tập nhất quán.
              </p>
            </section>
            <section aria-labelledby="lab-toc-3">
              <h5 id="lab-toc-3" className="scroll-mt-32 font-heading text-h4 text-ink">
                Ghi chú từ bàn biên tập
              </h5>
              <p className="mt-2 font-prose text-body text-muted">
                Heading cấp nhỏ hơn thụt lề trong mục lục để giữ phân cấp rõ ràng.
              </p>
            </section>
          </div>
          <Toc entries={DEMO_TOC} />
        </div>
      </DemoFrame>

      <div>
        <h3 className="font-heading text-h3 text-ink">Tương tác</h3>
        <p className="mt-1.5 mb-5 max-w-3xl font-sans text-caption text-muted">
          Các demo mock phía dưới không gọi mạng và không lưu dữ liệu; trạng thái lỗi/thành công
          được mô phỏng để kiểm tra giao diện.
        </p>
        <EditorialInteractive />
      </div>

      <DemoFrame
        title="Footer · colophon trên nền đảo"
        note="Wordmark đổi theo theme, 3 nhóm link hữu ích, Matchi ngủ trên chồng báo (scene sleep-footer), mép xé chuyển tiếp và dòng Made with matcha & care. Focus ring sáng đạt ≥3:1 trên nền đảo."
        className="overflow-hidden rounded-[var(--radius-sm)] border border-line p-0"
      >
        <Footer year={2026} />
      </DemoFrame>
    </div>
  );
}
