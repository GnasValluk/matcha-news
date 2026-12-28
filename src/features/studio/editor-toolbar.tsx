"use client";

/**
 * Thanh công cụ trình soạn thảo Studio (P3-04). Nút icon-only đều có
 * `aria-label` tiếng Việt; nút bật/tắt dùng `aria-pressed` (đồng thời đổi cả
 * nền lẫn viền, không chỉ dựa vào màu). Trạng thái active đọc qua
 * `useEditorState` để không ép toàn bộ editor re-render mỗi transaction.
 */
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import {
  IconBold,
  IconBulletList,
  IconCallout,
  IconCodeBlock,
  IconHeading2,
  IconHeading3,
  IconHeading4,
  IconImage,
  IconInlineCode,
  IconItalic,
  IconLink,
  IconMinus,
  IconOrderedList,
  IconQuote,
  IconRedo,
  IconSidenote,
  IconSource,
  IconStrike,
  IconTable,
  IconUndo,
  IconVideo,
} from "@/components/ui/icons";
import type { StudioEditorDialogKind } from "./editor-dialogs";

interface ActiveState {
  h2: boolean;
  h3: boolean;
  h4: boolean;
  bold: boolean;
  italic: boolean;
  strike: boolean;
  code: boolean;
  bulletList: boolean;
  orderedList: boolean;
  blockquote: boolean;
  codeBlock: boolean;
  link: boolean;
  callout: boolean;
  table: boolean;
  canUndo: boolean;
  canRedo: boolean;
}

const TOOL_BTN_CLASS =
  "aria-pressed:bg-[var(--color-accent-soft)] aria-pressed:text-ink aria-pressed:shadow-[inset_0_0_0_1.5px_var(--color-accent)]";

const INACTIVE: ActiveState = {
  h2: false,
  h3: false,
  h4: false,
  bold: false,
  italic: false,
  strike: false,
  code: false,
  bulletList: false,
  orderedList: false,
  blockquote: false,
  codeBlock: false,
  link: false,
  callout: false,
  table: false,
  canUndo: false,
  canRedo: false,
};

export interface EditorToolbarProps {
  editor: Editor | null;
  disabled: boolean;
  onOpenDialog: (dialog: StudioEditorDialogKind) => void;
}

export function EditorToolbar({ editor, disabled, onOpenDialog }: EditorToolbarProps) {
  const active =
    useEditorState({
      editor,
      selector: ({ editor: instance }): ActiveState => {
        if (!instance) return INACTIVE;
        return {
          h2: instance.isActive("heading", { level: 2 }),
          h3: instance.isActive("heading", { level: 3 }),
          h4: instance.isActive("heading", { level: 4 }),
          bold: instance.isActive("bold"),
          italic: instance.isActive("italic"),
          strike: instance.isActive("strike"),
          code: instance.isActive("code"),
          bulletList: instance.isActive("bulletList"),
          orderedList: instance.isActive("orderedList"),
          blockquote: instance.isActive("blockquote"),
          codeBlock: instance.isActive("codeBlock"),
          link: instance.isActive("link"),
          callout: instance.isActive("callout"),
          table: instance.isActive("table"),
          canUndo: instance.can().undo(),
          canRedo: instance.can().redo(),
        };
      },
    }) ?? INACTIVE;

  const inactive = disabled || !editor;
  const chain = () => editor!.chain().focus();

  const toggle = (
    pressed: boolean,
    label: string,
    icon: ReactNode,
    run: () => void,
    extraDisabled = false,
  ) => (
    <IconButton
      aria-label={label}
      aria-pressed={pressed}
      disabled={inactive || extraDisabled}
      className={TOOL_BTN_CLASS}
      onClick={() => {
        if (inactive || extraDisabled) return;
        run();
      }}
    >
      {icon}
    </IconButton>
  );

  const action = (
    label: string,
    icon: ReactNode,
    run: () => void,
    extraDisabled = false,
    pressed?: boolean,
  ) => (
    <IconButton
      aria-label={label}
      aria-pressed={pressed}
      disabled={inactive || extraDisabled}
      className={TOOL_BTN_CLASS}
      onClick={() => {
        if (inactive || extraDisabled) return;
        run();
      }}
    >
      {icon}
    </IconButton>
  );

  const inTable = active.table && !inactive;
  const tableAction = (label: string, run: () => void) => (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={inactive}
      onClick={() => {
        if (inactive) return;
        run();
      }}
    >
      {label}
    </Button>
  );

  return (
    <div className="studio-editor-toolbar" role="toolbar" aria-label="Thanh định dạng nội dung">
      <div className="studio-editor-toolbar__group" role="group" aria-label="Cấp tiêu đề">
        {toggle(active.h2, "Tiêu đề cấp 2", <IconHeading2 size={20} />, () =>
          chain().toggleHeading({ level: 2 }).run(),
        )}
        {toggle(active.h3, "Tiêu đề cấp 3", <IconHeading3 size={20} />, () =>
          chain().toggleHeading({ level: 3 }).run(),
        )}
        {toggle(active.h4, "Tiêu đề cấp 4", <IconHeading4 size={20} />, () =>
          chain().toggleHeading({ level: 4 }).run(),
        )}
      </div>

      <div className="studio-editor-toolbar__group" role="group" aria-label="Định dạng chữ">
        {toggle(active.bold, "Chữ đậm", <IconBold size={20} />, () => chain().toggleBold().run())}
        {toggle(active.italic, "Chữ nghiêng", <IconItalic size={20} />, () =>
          chain().toggleItalic().run(),
        )}
        {toggle(active.strike, "Chữ gạch ngang", <IconStrike size={20} />, () =>
          chain().toggleStrike().run(),
        )}
        {toggle(active.code, "Chữ mã nội dòng", <IconInlineCode size={20} />, () =>
          chain().toggleCode().run(),
        )}
      </div>

      <div className="studio-editor-toolbar__group" role="group" aria-label="Danh sách và trích dẫn">
        {toggle(active.bulletList, "Danh sách dấu chấm", <IconBulletList size={20} />, () =>
          chain().toggleBulletList().run(),
        )}
        {toggle(active.orderedList, "Danh sách đánh số", <IconOrderedList size={20} />, () =>
          chain().toggleOrderedList().run(),
        )}
        {toggle(active.blockquote, "Trích dẫn", <IconQuote size={20} />, () =>
          chain().toggleBlockquote().run(),
        )}
        {toggle(active.codeBlock, "Khối mã", <IconCodeBlock size={20} />, () =>
          chain().toggleCodeBlock().run(),
        )}
        {action("Đường kẻ ngang", <IconMinus size={20} />, () => chain().setHorizontalRule().run())}
      </div>

      <div className="studio-editor-toolbar__group" role="group" aria-label="Liên kết và nhúng">
        {action("Chèn hoặc sửa liên kết", <IconLink size={20} />, () => onOpenDialog("link"), false, active.link)}
        {action("Chèn ảnh từ thư viện media", <IconImage size={20} />, () => onOpenDialog("image"))}
        {action("Chèn video nhúng", <IconVideo size={20} />, () => onOpenDialog("embed"))}
        {action("Chèn nguồn tham khảo", <IconSource size={20} />, () => onOpenDialog("source"))}
      </div>

      <div className="studio-editor-toolbar__group" role="group" aria-label="Khối nội dung đặc biệt">
        {action("Hộp ghi chú (callout)", <IconCallout size={20} />, () => onOpenDialog("callout"), false, active.callout)}
        {action("Chèn ghi chú bên lề", <IconSidenote size={20} />, () =>
          chain()
            .insertContent({ type: "sidenote", content: [{ type: "paragraph" }] })
            .run(),
        )}
        {action("Chèn bảng", <IconTable size={20} />, () => onOpenDialog("table"))}
      </div>

      <div className="studio-editor-toolbar__group" role="group" aria-label="Hoàn tác">
        {action("Hoàn tác", <IconUndo size={20} />, () => chain().undo().run(), !active.canUndo)}
        {action("Làm lại", <IconRedo size={20} />, () => chain().redo().run(), !active.canRedo)}
      </div>

      {inTable ? (
        <div
          className="studio-editor-toolbar__group studio-editor-toolbar__group--table"
          role="group"
          aria-label="Thao tác bảng"
        >
          {tableAction("Thêm hàng dưới", () => chain().addRowAfter().run())}
          {tableAction("Xoá hàng", () => chain().deleteRow().run())}
          {tableAction("Thêm cột phải", () => chain().addColumnAfter().run())}
          {tableAction("Xoá cột", () => chain().deleteColumn().run())}
          {tableAction("Xoá bảng", () => chain().deleteTable().run())}
        </div>
      ) : null}
    </div>
  );
}
