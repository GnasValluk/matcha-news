import type { ReactNode } from "react";
import { IconAlert, IconArrowRight, IconCopy, IconSearch } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Link } from "@/components/ui/link";
import { Tag } from "@/components/ui/tag";
import { Stamp } from "@/components/ui/stamp";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioItem } from "@/components/ui/radio";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { UiKitInteractive } from "./ui-kit-interactive";

const SELECT_OPTIONS = [
  { value: "news", label: "Tin tức" },
  { value: "explainer", label: "Giải thích" },
  { value: "opinion", label: "Quan điểm" },
] as const;

function DemoCard({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-6">
      <h3 className="font-sans text-label text-hojicha uppercase">{title}</h3>
      {note ? <p className="mt-1.5 font-sans text-caption text-muted">{note}</p> : null}
      <div className="mt-5">{children}</div>
    </article>
  );
}

/** Trưng bày trạng thái tĩnh (server-safe) của Core UI kit — chỉ dùng trong /lab. */
export function UiKitShowcase() {
  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-2">
        <DemoCard
          title="Button · biến thể, kích thước & trạng thái"
          note='Mặc định type="button"; loading khoá bấm + aria-busy; focus ring lấy từ base.css.'
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button>Xuất bản</Button>
            <Button variant="secondary">Lưu nháp</Button>
            <Button variant="ghost">Huỷ</Button>
            <Button variant="danger">Xoá bài</Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="sm" leadingIcon={<IconSearch size={16} />}>
              Tìm kiếm
            </Button>
            <Button size="md" trailingIcon={<IconArrowRight size={18} />}>
              Đọc tiếp
            </Button>
            <Button size="lg">Bắt đầu viết</Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button loading loadingLabel="Đang lưu…">
              Đang lưu
            </Button>
            <Button variant="secondary" disabled>
              Không khả dụng
            </Button>
            <Button variant="danger" loading>
              Đang xoá
            </Button>
          </div>
        </DemoCard>

        <DemoCard
          title="IconButton & Link"
          note="IconButton bắt buộc aria-label và tối thiểu 44×44px; icon 24px nét 1.5px."
        >
          <div className="flex flex-wrap items-center gap-3">
            <IconButton aria-label="Tìm kiếm trên tạp chí" variant="outline">
              <IconSearch />
            </IconButton>
            <IconButton aria-label="Sao chép liên kết" variant="ghost">
              <IconCopy />
            </IconButton>
            <IconButton aria-label="Nút icon lớn" variant="outline" size="lg">
              <IconArrowRight size={24} />
            </IconButton>
            <IconButton aria-label="Nút icon bị khoá" variant="ghost" disabled>
              <IconAlert />
            </IconButton>
            <IconButton aria-label="Đang tải" loading>
              <IconSearch />
            </IconButton>
          </div>
          <div className="mt-5 space-y-2 font-prose text-body text-ink">
            <p>
              Đọc bài{" "}
              <Link href="/lab" variant="inline">
                Góc nhìn chín kỹ
              </Link>{" "}
              hoặc xem{" "}
              <Link href="/lab" variant="muted">
                toàn bộ số báo
              </Link>
              .
            </p>
            <p>
              <Link href="/lab" variant="nav">
                Chuyên mục
              </Link>{" "}
              ·{" "}
              <Link href="/lab" variant="nav">
                Xu hướng
              </Link>{" "}
              ·{" "}
              <Link href="/lab" variant="nav">
                Bản tin
              </Link>
            </p>
          </div>
        </DemoCard>

        <DemoCard
          title="Tag & Stamp"
          note="Tag hình vé giấy radius 4px (không pill), có chấm màu cho chủ đề; Stamp dùng mask mực in P1-03."
        >
          <div className="flex flex-wrap items-center gap-2">
            <Tag tone="matcha">Công nghệ</Tag>
            <Tag tone="hojicha">Văn hoá</Tag>
            <Tag tone="persimmon">Quan điểm</Tag>
            <Tag tone="kinako">Đời sống</Tag>
            <Tag active tone="matcha">
              Đang chọn
            </Tag>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <Stamp>Mới</Stamp>
            <Stamp shape="rect" tilt="right">
              Matcha chọn
            </Stamp>
            <Stamp shape="rect" tilt="straight" decorative>
              @
            </Stamp>
          </div>
        </DemoCard>

        <DemoCard
          title="Input & Textarea"
          note="Label luôn hiển thị; lỗi/gợi ý nối bằng aria-describedby; disabled dùng nền chìm."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Tiêu đề bài viết" placeholder="Ví dụ: Trà sữa và mùa đông" />
            <Input
              label="Tìm kiếm"
              placeholder="Nhập từ khoá…"
              leading={<IconSearch size={18} />}
              hint="Không dấu vẫn tìm được."
            />
            <Input
              label="Địa chỉ email"
              type="email"
              defaultValue="sai-dinh-dang"
              error="Email chưa đúng định dạng."
            />
            <Input label="Slug bài viết" defaultValue="tra-sua-va-mua-dong" disabled />
            <Textarea
              label="Lời giới thiệu"
              placeholder="Tóm tắt 2–3 dòng…"
              containerClassName="sm:col-span-2"
              hint="Hiển thị dưới tiêu đề và trong thẻ chia sẻ."
            />
          </div>
        </DemoCard>

        <DemoCard
          title="Select & trạng thái lỗi"
          note="Select gốc trình duyệt, giữ bàn phím và bảng chọn mobile; mũi tên chỉ là icon trang trí."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Định dạng bài"
              options={SELECT_OPTIONS}
              defaultValue="explainer"
              hint="Có thể đổi trước khi publish."
            />
            <Select
              label="Chuyên mục"
              options={SELECT_OPTIONS}
              placeholder="Chọn chuyên mục"
              error="Vui lòng chọn chuyên mục."
            />
            <Select
              label="Chuyên mục đã khoá"
              options={SELECT_OPTIONS}
              defaultValue="news"
              disabled
            />
          </div>
        </DemoCard>

        <DemoCard
          title="Checkbox & Radio"
          note="Vùng bấm ≥ 44px quanh hộp 20px; trạng thái lỗi chỉ thêm viền đỏ son, không chỉ dựa vào màu."
        >
          <div className="space-y-3">
            <Checkbox
              label="Nhận bản tin hằng tuần"
              description="Mỗi sáng Chủ nhật."
              defaultChecked
            />
            <Checkbox
              label="Đồng ý với nguyên tắc biên tập"
              error="Bạn cần đồng ý trước khi gửi bài."
              required
            />
            <Checkbox label="Tuỳ chọn đã khoá" disabled />
            <RadioGroup label="Chế độ hiển thị" defaultValue="paper" hint="Có thể đổi lại sau.">
              <RadioItem value="paper" label="Trang giấy" description="Mặc định ban ngày." />
              <RadioItem value="night" label="Quán đêm" description="Giảm chói khi đọc tối." />
              <RadioItem value="locked" label="Chưa mở" disabled />
            </RadioGroup>
          </div>
        </DemoCard>
      </div>

      <UiKitInteractive />

      <div className="grid gap-6 lg:grid-cols-2">
        <DemoCard
          title="Skeleton"
          note="Vệt sáng chạy chậm 1.8s; tắt hoàn toàn khi prefers-reduced-motion: reduce."
        >
          <div className="space-y-3">
            <Skeleton variant="text" className="w-2/3" />
            <Skeleton variant="text" />
            <Skeleton variant="text" className="w-4/5" />
            <Skeleton variant="image" />
          </div>
        </DemoCard>

        <DemoCard
          title="EmptyState"
          note="Dùng Matchi scene đúng ngữ cảnh (search-empty), không đổ lỗi người dùng."
        >
          <EmptyState
            scene="search-empty"
            title="Chưa tìm thấy bài viết nào"
            description="Thử từ khoá ngắn hơn, hoặc bỏ bớt bộ lọc chuyên mục."
            headingLevel="h3"
            action={
              <Button variant="secondary" size="sm">
                Xoá bộ lọc
              </Button>
            }
          />
        </DemoCard>
      </div>
    </div>
  );
}
