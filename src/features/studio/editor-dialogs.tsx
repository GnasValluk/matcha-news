"use client";

/**
 * Hộp thoại chèn/sửa khối nội dung trong trình soạn thảo Studio (P3-04):
 * liên kết, callout, video nhúng, nguồn tham khảo, ảnh từ thư viện media, bảng.
 *
 * Mọi URL được kiểm lại ngay ở client bằng đúng helper của allowlist P2-03
 * (`safeLinkHref`/`safeHttpUrl`/`parseEmbedUrl`); server vẫn validate lại toàn
 * bộ JSON khi autosave.
 */
import type { Editor } from "@tiptap/core";
import NextLink from "next/link";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { CalloutTone } from "@/lib/editor/types";
import { safeHttpUrl, safeLinkHref } from "@/lib/editor/url";
import { normalizeEmbedInput } from "./editor-model";
import {
  STUDIO_MEDIA_PATH,
  type StudioEditorMediaItem,
  type StudioEditorMediaList,
} from "./types";

export type StudioEditorDialogKind = "link" | "callout" | "embed" | "source" | "image" | "table";

export interface EditorDialogsProps {
  editor: Editor | null;
  media: StudioEditorMediaList;
  dialog: StudioEditorDialogKind | null;
  onClose: () => void;
}

const CALLOUT_TONE_OPTIONS = [
  { value: "note", label: "Ghi chú" },
  { value: "tip", label: "Mẹo hay" },
  { value: "warning", label: "Cảnh báo" },
  { value: "source", label: "Nguồn tham khảo" },
] as const;

const ERROR_CLASS =
  "rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-sunk px-4 py-3 font-sans text-caption font-medium text-ink";

const MUTED_CLASS = "font-sans text-caption text-muted";

function isCalloutTone(value: unknown): value is CalloutTone {
  return value === "note" || value === "tip" || value === "warning" || value === "source";
}

function DialogShell({
  open,
  onClose,
  title,
  description,
  size = "md",
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  size?: "sm" | "md" | "lg";
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent title={title} description={description} size={size} footer={footer}>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const formId = useId();
  const [value, setValue] = useState(() => {
    const current = editor.getAttributes("link").href;
    return typeof current === "string" ? current : "";
  });
  const [error, setError] = useState<string | null>(null);
  const hasLink = editor.isActive("link");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const href = safeLinkHref(value);
    if (!href) {
      setError("Địa chỉ liên kết phải là http(s), mailto hoặc đường dẫn nội bộ bắt đầu bằng “/”.");
      return;
    }
    if (hasLink) {
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    } else if (editor.state.selection.empty) {
      editor
        .chain()
        .focus()
        .insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] })
        .run();
    } else {
      editor.chain().focus().setLink({ href }).run();
    }
    onClose();
  };

  return (
    <DialogShell
      open
      onClose={onClose}
      title={hasLink ? "Sửa liên kết" : "Chèn liên kết"}
      description="Dán địa chỉ http(s), mailto hoặc đường dẫn nội bộ trong site. Không dùng javascript: hay URL rút gọn lạ."
      footer={
        <>
          {hasLink ? (
            <Button
              type="button"
              variant="danger"
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                onClose();
              }}
            >
              Xoá liên kết
            </Button>
          ) : null}
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" form={formId}>
            Áp dụng
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate>
        <Input
          label="Địa chỉ liên kết"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          placeholder="https://vi-du.vn/bai-viet"
          error={error ?? undefined}
          autoComplete="off"
          inputMode="url"
        />
        {!hasLink && editor.state.selection.empty ? (
          <p className={`mt-2 ${MUTED_CLASS}`}>
            Chưa chọn chữ nào: địa chỉ sẽ được chèn thành liên kết mới tại con trỏ.
          </p>
        ) : null}
      </form>
    </DialogShell>
  );
}

function CalloutDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const formId = useId();
  const active = editor.isActive("callout");
  const [tone, setTone] = useState<CalloutTone>(() => {
    const current = editor.getAttributes("callout").tone;
    return isCalloutTone(current) ? current : "note";
  });
  const [title, setTitle] = useState(() => {
    const current = editor.getAttributes("callout").title;
    return typeof current === "string" ? current : "";
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedTitle = title.trim().slice(0, 160) || null;
    if (active) {
      editor.chain().focus().updateAttributes("callout", { tone, title: trimmedTitle }).run();
    } else {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "callout",
          attrs: { tone, ...(trimmedTitle ? { title: trimmedTitle } : {}) },
          content: [{ type: "paragraph" }],
        })
        .run();
    }
    onClose();
  };

  return (
    <DialogShell
      open
      onClose={onClose}
      title={active ? "Sửa hộp ghi chú" : "Chèn hộp ghi chú (callout)"}
      description="Khối ghi chú nổi bật trong thân bài. Tiêu đề không bắt buộc, tối đa 160 ký tự."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" form={formId}>
            {active ? "Cập nhật" : "Chèn"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="grid gap-4">
        <Select
          label="Loại ghi chú"
          options={CALLOUT_TONE_OPTIONS.map((option) => ({
            value: option.value,
            label: option.label,
          }))}
          value={tone}
          onChange={(event) => {
            if (isCalloutTone(event.target.value)) setTone(event.target.value);
          }}
        />
        <Input
          label="Tiêu đề (tuỳ chọn)"
          value={title}
          maxLength={160}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Ví dụ: Cần kiểm chứng"
        />
      </form>
    </DialogShell>
  );
}

function EmbedDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const formId = useId();
  const active = editor.isActive("embed");
  const [url, setUrl] = useState(() => {
    const current = editor.getAttributes("embed").src;
    return typeof current === "string" ? current : "";
  });
  const [title, setTitle] = useState(() => {
    const current = editor.getAttributes("embed").title;
    return typeof current === "string" ? current : "";
  });
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const info = normalizeEmbedInput(url);
    if (!info) {
      setError(
        "Chỉ hỗ trợ video YouTube (youtube-nocookie) hoặc Vimeo. Dán link xem thường hoặc link nhúng của video.",
      );
      return;
    }
    const trimmedTitle = title.trim().slice(0, 160) || null;
    const attrs = { src: info.src, title: trimmedTitle };
    if (active) {
      editor.chain().focus().updateAttributes("embed", attrs).run();
    } else {
      editor
        .chain()
        .focus()
        .insertContent({ type: "embed", attrs })
        .run();
    }
    onClose();
  };

  return (
    <DialogShell
      open
      onClose={onClose}
      title={active ? "Sửa video nhúng" : "Chèn video nhúng"}
      description="Hỗ trợ YouTube (chế độ không cookie) và Vimeo. Video không tải trong trình soạn thảo; bấm “Xem trước” để kiểm tra khung phát."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" form={formId}>
            {active ? "Cập nhật" : "Chèn"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="grid gap-4" noValidate>
        <Input
          label="Link video"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            setError(null);
          }}
          placeholder="https://www.youtube.com/watch?v=…"
          error={error ?? undefined}
          autoComplete="off"
          inputMode="url"
        />
        <Input
          label="Tiêu đề video (tuỳ chọn)"
          value={title}
          maxLength={160}
          onChange={(event) => setTitle(event.target.value)}
          hint="Dùng làm nhãn mô tả cho trình đọc màn hình."
        />
      </form>
    </DialogShell>
  );
}

function SourceDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const formId = useId();
  const [href, setHref] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const safe = safeHttpUrl(href);
    if (!safe) {
      setError("Nguồn phải là địa chỉ http(s) hợp lệ.");
      return;
    }
    const cleanLabel = label.trim().slice(0, 16) || "Nguồn";
    editor
      .chain()
      .focus()
      .insertContent({ type: "source", attrs: { href: safe, label: cleanLabel } })
      .run();
    onClose();
  };

  return (
    <DialogShell
      open
      onClose={onClose}
      title="Chèn nguồn tham khảo"
      description="Nguồn hiện thành số/chữ nhỏ trong ngoặc vuông ở thân bài, liên kết mở tab mới. Nhãn tối đa 16 ký tự."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" form={formId}>
            Chèn nguồn
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="grid gap-4" noValidate>
        <Input
          label="Địa chỉ nguồn"
          value={href}
          onChange={(event) => {
            setHref(event.target.value);
            setError(null);
          }}
          placeholder="https://…"
          error={error ?? undefined}
          autoComplete="off"
          inputMode="url"
        />
        <Input
          label="Nhãn hiển thị"
          value={label}
          maxLength={16}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="Nguồn"
          hint="Để trống sẽ dùng nhãn “Nguồn”."
        />
      </form>
    </DialogShell>
  );
}

function ImageDialog({
  editor,
  media,
  onClose,
}: {
  editor: Editor;
  media: StudioEditorMediaList;
  onClose: () => void;
}) {
  const formId = useId();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [alt, setAlt] = useState("");
  const [decorative, setDecorative] = useState(false);
  const [caption, setCaption] = useState("");
  const [credit, setCredit] = useState("");
  const [error, setError] = useState<string | null>(null);

  const selected: StudioEditorMediaItem | null =
    media.items.find((item) => item.id === selectedId) ?? null;

  const selectItem = (item: StudioEditorMediaItem) => {
    setSelectedId(item.id);
    setAlt(item.altText);
    setCaption(item.caption);
    setCredit(item.credit);
    setError(null);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!selected) {
      setError("Chọn một ảnh trong thư viện media trước khi chèn.");
      return;
    }
    const src = safeHttpUrl(selected.url);
    if (!src) {
      setError("Ảnh này có địa chỉ không hợp lệ nên không thể chèn.");
      return;
    }
    const cleanAlt = alt.trim();
    if (!decorative && cleanAlt === "") {
      setError("Nhập mô tả ảnh (alt) hoặc đánh dấu ảnh chỉ để trang trí.");
      return;
    }
    editor
      .chain()
      .focus()
      .insertContent({
        type: "image",
        attrs: {
          src,
          alt: decorative ? "" : cleanAlt,
          width: selected.width,
          height: selected.height,
          decorative,
          caption: caption.trim() || null,
          credit: credit.trim() || null,
        },
      })
      .run();
    onClose();
  };

  return (
    <DialogShell
      open
      onClose={onClose}
      title="Chèn ảnh từ thư viện media"
      description="Ảnh dán trực tiếp từ clipboard không được nhận — chọn ảnh đã có trong thư viện media của tòa soạn. Ảnh mới tải lên ở mục Media sẽ xuất hiện tại đây sau khi tải lại trang soạn thảo."
      size="lg"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" form={formId} disabled={!selected}>
            Chèn ảnh
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="grid gap-4" noValidate>
        <p className={MUTED_CLASS}>
          Cần ảnh mới?{" "}
          <NextLink
            href={STUDIO_MEDIA_PATH}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
          >
            Mở thư viện Media để tải ảnh lên
          </NextLink>{" "}
          (tab mới), rồi tải lại trang soạn thảo để chọn ảnh vừa tải.
        </p>
        {!media.ok ? (
          <p role="alert" className={ERROR_CLASS}>
            Chưa tải được thư viện media từ cơ sở dữ liệu. Bạn thử lại sau ít phút.
          </p>
        ) : media.items.length === 0 ? (
          <p role="status" className={MUTED_CLASS}>
            Thư viện media chưa có ảnh nào trong phạm vi bạn được xem. Nhờ biên tập viên hoặc tải
            ảnh mới ở mục Media trước.
          </p>
        ) : (
          <div
            className="studio-editor-media-grid"
            role="group"
            aria-label="Danh sách ảnh trong thư viện media"
          >
            {media.items.map((item) => {
              const active = item.id === selectedId;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="studio-editor-media-item"
                  aria-pressed={active}
                  onClick={() => selectItem(item)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- ảnh xem trước trong thư viện media, hỗ trợ cả SVG public và URL lưu trữ. */}
                  <img
                    src={item.url}
                    alt={item.altText || "Ảnh trong thư viện media"}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="studio-editor-media-item__label">
                    {item.altText || "Chưa có mô tả"}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {selected ? (
          <>
            <Checkbox
              label="Ảnh chỉ để trang trí"
              description="Bật khi ảnh không mang thông tin; trình đọc màn hình sẽ bỏ qua ảnh."
              checked={decorative}
              onCheckedChange={(checked) => {
                setDecorative(checked === true);
                setError(null);
              }}
            />
            {!decorative ? (
              <Input
                label="Mô tả ảnh (alt)"
                value={alt}
                maxLength={300}
                onChange={(event) => {
                  setAlt(event.target.value);
                  setError(null);
                }}
              />
            ) : null}
            <Input
              label="Chú thích ảnh (tuỳ chọn)"
              value={caption}
              maxLength={500}
              onChange={(event) => setCaption(event.target.value)}
            />
            <Input
              label="Nguồn ảnh (tuỳ chọn)"
              value={credit}
              maxLength={500}
              onChange={(event) => setCredit(event.target.value)}
              hint="Ghi nguồn/giấy phép nếu ảnh không do tòa soạn tự tạo."
            />
          </>
        ) : null}

        {error ? (
          <p role="alert" className={ERROR_CLASS}>
            {error}
          </p>
        ) : null}
      </form>
    </DialogShell>
  );
}

function TableDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const formId = useId();
  const [rows, setRows] = useState("3");
  const [cols, setCols] = useState("3");
  const [withHeaderRow, setWithHeaderRow] = useState(true);

  const clamp = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return 3;
    return Math.min(Math.max(parsed, 2), 8);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const safeRows = clamp(rows);
    const safeCols = clamp(cols);
    editor
      .chain()
      .focus()
      .insertTable({ rows: safeRows, cols: safeCols, withHeaderRow })
      .run();
    onClose();
  };

  return (
    <DialogShell
      open
      onClose={onClose}
      title="Chèn bảng"
      description="Bảng mới từ 2 đến 8 hàng/cột. Sau khi chèn có thể thêm/xoá hàng, cột ngay trên thanh công cụ."
      size="sm"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" form={formId}>
            Chèn bảng
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="grid gap-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Số hàng"
            type="number"
            min={2}
            max={8}
            value={rows}
            onChange={(event) => setRows(event.target.value)}
          />
          <Input
            label="Số cột"
            type="number"
            min={2}
            max={8}
            value={cols}
            onChange={(event) => setCols(event.target.value)}
          />
        </div>
        <Checkbox
          label="Hàng đầu tiên là hàng tiêu đề"
          checked={withHeaderRow}
          onCheckedChange={(checked) => setWithHeaderRow(checked === true)}
        />
      </form>
    </DialogShell>
  );
}

export function EditorDialogs({ editor, media, dialog, onClose }: EditorDialogsProps) {
  if (!editor || !dialog) return null;
  switch (dialog) {
    case "link":
      return <LinkDialog editor={editor} onClose={onClose} />;
    case "callout":
      return <CalloutDialog editor={editor} onClose={onClose} />;
    case "embed":
      return <EmbedDialog editor={editor} onClose={onClose} />;
    case "source":
      return <SourceDialog editor={editor} onClose={onClose} />;
    case "image":
      return <ImageDialog editor={editor} media={media} onClose={onClose} />;
    case "table":
      return <TableDialog editor={editor} onClose={onClose} />;
    default:
      return null;
  }
}
