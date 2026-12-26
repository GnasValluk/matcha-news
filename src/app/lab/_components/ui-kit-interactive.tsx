"use client";

import { useState, type ReactNode } from "react";
import { IconChevronDown, IconCopy, IconMenu } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Tag } from "@/components/ui/tag";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioItem } from "@/components/ui/radio";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToastProvider, Toaster, useToastQueue } from "@/components/ui/toast";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

function InteractiveCard({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-6">
      <h3 className="font-sans text-label text-hojicha uppercase">{title}</h3>
      <p className="mt-1.5 font-sans text-caption text-muted">{note}</p>
      <div className="mt-5">{children}</div>
    </article>
  );
}

/** Demo tương tác cho Dialog, Sheet, Dropdown, Tabs, Tooltip, Toast, Tag & form — chỉ trong /lab. */
export function UiKitInteractive() {
  const [removable, setRemovable] = useState(["công nghệ", "văn hoá", "quán đêm"]);
  const [tone, setTone] = useState("paper");
  const [agreed, setAgreed] = useState(false);
  const { toasts, push, dismiss } = useToastQueue();

  return (
    <ToastProvider>
      <div className="grid gap-6 lg:grid-cols-2">
        <InteractiveCard
          title="Dialog"
          note="Radix Dialog: bẫy focus, Esc/overlay để đóng, trả focus về nút mở."
        >
          <Dialog>
            <DialogTrigger asChild>
              <Button>Mở hộp thoại</Button>
            </DialogTrigger>
            <DialogContent
              title="Lưu thay đổi trước khi rời?"
              description="Bản nháp chưa được đăng sẽ chỉ còn trong 30 ngày."
              footer={
                <>
                  <DialogClose asChild>
                    <Button variant="secondary">Ở lại</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button>Lưu nháp</Button>
                  </DialogClose>
                </>
              }
            >
              <p className="font-prose text-body text-ink">
                Bạn có thể quay lại chỉnh sửa bất cứ lúc nào trước khi gửi biên tập duyệt.
              </p>
            </DialogContent>
          </Dialog>
        </InteractiveCard>

        <InteractiveCard
          title="Sheet"
          note="Cùng nền tảng Dialog: bottom cho mobile, right cho bảng phụ studio."
        >
          <div className="flex flex-wrap gap-3">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="secondary">Mở sheet phải</Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                title="Bộ lọc bài viết"
                description="Chọn chuyên mục và trạng thái cần xem."
                footer={
                  <SheetClose asChild>
                    <Button variant="secondary">Đóng</Button>
                  </SheetClose>
                }
              >
                <p>Nội dung bảng phụ cuộn dọc độc lập, phần đầu và chân bảng cố định.</p>
              </SheetContent>
            </Sheet>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="secondary">Mở sheet dưới</Button>
              </SheetTrigger>
              <SheetContent
                side="bottom"
                title="Chia sẻ bài viết"
                description="Chọn kênh bạn muốn chia sẻ."
              >
                <p>Trên mobile bảng trượt từ đáy lên, cao tối đa 85% chiều cao khung nhìn.</p>
              </SheetContent>
            </Sheet>
          </div>
        </InteractiveCard>

        <InteractiveCard
          title="Dropdown"
          note="Menu giấy nổi, item ≥ 40px, điều hướng bằng mũi tên + Esc."
        >
          <Dropdown>
            <DropdownTrigger asChild>
              <Button variant="secondary" trailingIcon={<IconChevronDown size={18} />}>
                Sắp xếp
              </Button>
            </DropdownTrigger>
            <DropdownContent>
              <DropdownLabel>Thứ tự hiển thị</DropdownLabel>
              <DropdownItem onSelect={() => setTone("new")}>Mới nhất</DropdownItem>
              <DropdownItem onSelect={() => setTone("read")}>Đọc nhiều</DropdownItem>
              <DropdownItem onSelect={() => setTone("edit")}>Biên tập chọn</DropdownItem>
              <DropdownSeparator />
              <DropdownItem tone="danger" onSelect={() => setTone("reset")}>
                Xoá bộ lọc
              </DropdownItem>
            </DropdownContent>
          </Dropdown>
          <p className="mt-3 font-sans text-caption text-muted">
            Lựa chọn gần nhất: <code className="font-mono">{tone}</code>
          </p>
        </InteractiveCard>

        <InteractiveCard
          title="Tabs"
          note="Underline nét mực (mặc định) và segmented nền giấy chìm; bàn phím mũi tên."
        >
          <Tabs defaultValue="moi-nhat">
            <TabsList aria-label="Thời gian xu hướng">
              <TabsTrigger value="24h">24 giờ</TabsTrigger>
              <TabsTrigger value="7d">7 ngày</TabsTrigger>
              <TabsTrigger value="30d">30 ngày</TabsTrigger>
            </TabsList>
            <TabsContent value="24h">Bài đang được nhắc nhiều trong 24 giờ qua.</TabsContent>
            <TabsContent value="7d">Tổng hợp sức đọc bảy ngày, đã lọc trùng.</TabsContent>
            <TabsContent value="30d">Xu hướng tháng, tách rõ mục biên tập ghim.</TabsContent>
          </Tabs>
          <div className="mt-6">
            <Tabs defaultValue="tat-ca" variant="segmented">
              <TabsList aria-label="Lọc trạng thái">
                <TabsTrigger value="tat-ca">Tất cả</TabsTrigger>
                <TabsTrigger value="nhap">Nháp</TabsTrigger>
                <TabsTrigger value="duyet">Chờ duyệt</TabsTrigger>
              </TabsList>
              <TabsContent value="tat-ca">Toàn bộ bài trong studio.</TabsContent>
              <TabsContent value="nhap">Chỉ bài đang viết dở.</TabsContent>
              <TabsContent value="duyet">Bài đã gửi editor duyệt.</TabsContent>
            </Tabs>
          </div>
        </InteractiveCard>

        <InteractiveCard
          title="Tooltip & Tag xoá được"
          note="Tooltip nền đảo --color-inverse-surface, chữ --color-on-inverse; Tag có nút × 28px kèm nhãn."
        >
          <div className="flex flex-wrap items-center gap-3">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton aria-label="Sao chép liên kết bài viết" variant="outline">
                    <IconCopy />
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent>Sao chép liên kết</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton aria-label="Mở menu studio" variant="outline">
                    <IconMenu />
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent side="bottom">Menu studio</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {removable.length > 0 ? (
              removable.map((item) => (
                <Tag
                  key={item}
                  tone="matcha"
                  onRemove={() =>
                    setRemovable((current) => current.filter((value) => value !== item))
                  }
                >
                  {item}
                </Tag>
              ))
            ) : (
              <p className="font-sans text-caption text-muted" role="status">
                Đã xoá hết thẻ.
              </p>
            )}
          </div>
        </InteractiveCard>

        <InteractiveCard
          title="Toast"
          note="Tự ẩn sau 5s, dừng khi hover/focus, có nút đóng; lỗi dùng role=alert."
        >
          <div className="flex flex-wrap gap-3">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                push({
                  tone: "success",
                  title: "Đã lưu bài",
                  description: "Bản nháp được lưu lúc 09:30.",
                })
              }
            >
              Toast thành công
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                push({
                  tone: "info",
                  title: "Đang đồng bộ",
                  description: "Trend Radar sẽ cập nhật trong vài phút.",
                })
              }
            >
              Toast thông tin
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                push({
                  tone: "error",
                  title: "Chưa gửi được",
                  description: "Kiểm tra kết nối rồi thử lại.",
                })
              }
            >
              Toast lỗi
            </Button>
          </div>
          <Toaster toasts={toasts} onDismiss={dismiss} />
        </InteractiveCard>

        <InteractiveCard
          title="Form trong ngữ cảnh"
          note="Checkbox + RadioGroup controlled, thông báo lỗi gắn aria-describedby."
        >
          <div className="space-y-4">
            <Checkbox
              label="Tôi đồng ý để biên tập viên liên hệ qua email"
              description="Chỉ dùng cho bài cộng tác, không gửi quảng cáo."
              checked={agreed}
              onCheckedChange={(value) => setAgreed(value === true)}
            />
            <p className="font-sans text-caption text-muted">
              Trạng thái: <code className="font-mono">{agreed ? "checked" : "unchecked"}</code>
            </p>
            <RadioGroup
              label="Mức độ ưu tiên"
              value={tone === "new" ? "high" : "normal"}
              onValueChange={() => setTone("new")}
              error="Chọn mức ưu tiên để editor xếp hàng."
            >
              <RadioItem value="normal" label="Bình thường" />
              <RadioItem value="high" label="Đăng sớm" description="Trong vòng 24 giờ." />
            </RadioGroup>
          </div>
        </InteractiveCard>
      </div>
    </ToastProvider>
  );
}
