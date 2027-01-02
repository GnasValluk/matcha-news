"use client";

/**
 * Trình soạn thảo Tiptap Studio (P3-04) — client lá, được nạp lười qua
 * `editor-loader.tsx` để chunk Tiptap/ProseMirror không vào bundle trang công khai.
 *
 * - Autosave debounce 2,5 giây sau khi ngừng gõ (nội dung/tiêu đề/dek); server
 *   nhận JSON + `expectedVersion` (lạc quan theo `content_version`), tự compile
 *   HTML từ JSON. Xung đột phiên bản → khoá chỉnh sửa, không ghi đè.
 * - `beforeunload` cảnh báo khi còn thay đổi chưa lưu.
 * - Ảnh chỉ chèn từ thư viện media; dán/kéo ảnh hiển thị thông báo, không nhận.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatTime } from "@/lib/date";
import { autosaveStudioPostAction } from "./editor-actions";
import { EditorDialogs, type StudioEditorDialogKind } from "./editor-dialogs";
import {
  clipboardHasImage,
  STUDIO_EDITOR_BASE_PROPS,
  STUDIO_EDITOR_EXTENSIONS,
} from "./editor-extensions";
import { createEditorInitialDoc, sanitizeEditorDoc } from "./editor-model";
import { EditorToolbar } from "./editor-toolbar";
import { StudioSeoPanel } from "./seo-panel";
import {
  STUDIO_EDITOR_AUTOSAVE_DELAY_MS,
  STUDIO_POST_EDIT_DEK_MAX,
  STUDIO_POST_EDIT_TITLE_MAX,
  type StudioEditablePost,
  type StudioEditorMediaList,
} from "./types";
import type { TiptapDoc } from "@/lib/editor/types";

export interface StudioEditorClientProps {
  post: StudioEditablePost;
  media: StudioEditorMediaList;
  siteUrl?: string;
  canSchedule?: boolean;
}

type SaveState = "idle" | "pending" | "saving" | "saved" | "error" | "conflict";

const IMAGE_NOTICE =
  "Ảnh chỉ được chèn từ thư viện media. Dùng nút “Chèn ảnh” trên thanh công cụ để chọn ảnh có sẵn.";
const NOTICE_DURATION_MS = 8000;

export function StudioEditorClient({
  post,
  media,
  siteUrl = "",
  canSchedule = true,
}: StudioEditorClientProps) {
  const [title, setTitle] = useState(post.title);
  const [dek, setDek] = useState(post.dek);
  const [liveDoc, setLiveDoc] = useState<TiptapDoc>(post.contentJson);
  const [version, setVersion] = useState(post.contentVersion);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [stats, setStats] = useState<{ words: number; minutes: number } | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [conflictVersion, setConflictVersion] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<StudioEditorDialogKind | null>(null);

  const titleRef = useRef(title);
  const dekRef = useRef(dek);
  const versionRef = useRef(post.contentVersion);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const lockedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef<() => Promise<void>>(async () => {});
  const scheduleRef = useRef<() => void>(() => {});

  const notify = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), NOTICE_DURATION_MS);
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: STUDIO_EDITOR_EXTENSIONS,
    content: post.contentJson,
    editorProps: {
      ...STUDIO_EDITOR_BASE_PROPS,
      handlePaste: (_view, event) => {
        const data = event.clipboardData;
        if (!data) return false;
        const html = data.getData("text/html");
        if (clipboardHasImage(data)) {
          event.preventDefault();
          notify(IMAGE_NOTICE);
          return true;
        }
        if (/<img\b/i.test(html)) {
          // Vẫn cho dán phần chữ sau khi transformPastedHTML loại thẻ <img>.
          notify(IMAGE_NOTICE);
        }
        return false;
      },
      handleDrop: (_view, event) => {
        const data = event.dataTransfer;
        if (data && clipboardHasImage(data)) {
          event.preventDefault();
          notify(IMAGE_NOTICE);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      scheduleRef.current();
      setLiveDoc(currentEditor.getJSON() as TiptapDoc);
    },
  });

  const runSave = useCallback(async () => {
    if (!editor || savingRef.current || lockedRef.current || !dirtyRef.current) return;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    savingRef.current = true;
    dirtyRef.current = false;
    setSaveState("saving");
    setErrorMessage(null);
    let reschedule = false;

    try {
      const trimmedTitle = titleRef.current.trim();
      const trimmedDek = dekRef.current.trim();
      const result = await autosaveStudioPostAction({
        postId: post.id,
        expectedVersion: versionRef.current,
        ...(trimmedTitle ? { title: trimmedTitle } : {}),
        dek: trimmedDek,
        contentJson: sanitizeEditorDoc(editor.getJSON()),
      });
      if (result.ok) {
        versionRef.current = result.version;
        setVersion(result.version);
        setSavedAt(result.savedAt);
        setStats({ words: result.wordCount, minutes: result.readingMinutes });
        setSaveState("saved");
        reschedule = dirtyRef.current;
      } else if (result.error === "conflict") {
        lockedRef.current = true;
        setConflictVersion(result.currentVersion ?? null);
        setSaveState("conflict");
        setErrorMessage(
          result.message ??
            "Bài viết đã được thay đổi ở nơi khác. Tải lại trang để xem bản mới nhất trước khi sửa tiếp.",
        );
        editor.setEditable(false);
      } else {
        dirtyRef.current = true;
        setSaveState("error");
        setErrorMessage(result.message ?? "Chưa lưu được lên máy chủ. Bạn thử lại nhé.");
      }
    } catch {
      dirtyRef.current = true;
      setSaveState("error");
      setErrorMessage(
        "Mất kết nối tới máy chủ. Nội dung vẫn còn trên trang này — bấm “Thử lại” để lưu.",
      );
    } finally {
      savingRef.current = false;
      if (reschedule && !lockedRef.current) scheduleRef.current();
    }
  }, [editor, post.id]);

  const scheduleSave = useCallback(() => {
    if (lockedRef.current) return;
    dirtyRef.current = true;
    setSaveState((previous) => (previous === "saving" ? "saving" : "pending"));
    if (savingRef.current) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void saveRef.current();
    }, STUDIO_EDITOR_AUTOSAVE_DELAY_MS);
  }, []);

  useEffect(() => {
    saveRef.current = runSave;
  }, [runSave]);

  useEffect(() => {
    scheduleRef.current = scheduleSave;
  }, [scheduleSave]);

  useEffect(() => {
    if (editor) editor.setEditable(!lockedRef.current);
  }, [editor]);

  // P3-07: khôi phục phiên bản cũ làm `content_version` tăng ở server — đồng bộ
  // lại nội dung đang hiển thị khi props từ server đổi (không áp dụng cho autosave
  // vì autosave cập nhật `versionRef` trước, tránh remount mất con trỏ).
  useEffect(() => {
    if (post.contentVersion === versionRef.current) return;
    versionRef.current = post.contentVersion;
    setVersion(post.contentVersion);
    titleRef.current = post.title;
    setTitle(post.title);
    dekRef.current = post.dek;
    setDek(post.dek);
    const nextDoc = createEditorInitialDoc(post.contentJson);
    dirtyRef.current = false;
    setLiveDoc(nextDoc);
    setSaveState("idle");
    if (editor) editor.commands.setContent(nextDoc, { emitUpdate: false });
  }, [editor, post.contentVersion, post.contentJson, post.dek, post.title]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current && !savingRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const locked = saveState === "conflict";
  const titleMissing = title.trim() === "";
  const savedTime = savedAt ? formatTime(savedAt) : null;

  let statusText: string;
  if (saveState === "saving") statusText = "Đang lưu…";
  else if (saveState === "pending") statusText = "Có thay đổi chưa lưu — sẽ tự lưu sau ít giây.";
  else if (saveState === "saved" && savedTime) statusText = `Đã lưu lúc ${savedTime}`;
  else if (saveState === "conflict") {
    statusText = "Phiên bản đã thay đổi ở nơi khác — đã tạm khoá chỉnh sửa để không ghi đè.";
  } else if (saveState === "error") statusText = errorMessage ?? "Chưa lưu được.";
  else statusText = "Thay đổi được tự lưu sau vài giây ngừng gõ.";

  const retrySave = () => {
    if (lockedRef.current) return;
    dirtyRef.current = true;
    void saveRef.current();
  };

  return (
    <div className="studio-editor-workspace">
      <div className="studio-editor-layout">
        <div className="studio-editor-meta grid gap-4">
          <Input
            label="Tiêu đề"
            value={title}
            maxLength={STUDIO_POST_EDIT_TITLE_MAX}
            disabled={locked}
            onChange={(event) => {
              titleRef.current = event.target.value;
              setTitle(event.target.value);
              scheduleSave();
            }}
            error={
              titleMissing
                ? "Tiêu đề không được để trống. Nội dung vẫn được lưu nhưng tiêu đề giữ bản cũ."
                : undefined
            }
          />
          <Textarea
            label="Mô tả ngắn (dek)"
            value={dek}
            rows={2}
            maxLength={STUDIO_POST_EDIT_DEK_MAX}
            disabled={locked}
            onChange={(event) => {
              dekRef.current = event.target.value;
              setDek(event.target.value);
              scheduleSave();
            }}
            hint="Một hai câu tóm tắt đặt dưới tiêu đề bài viết."
          />
        </div>

        <section aria-label="Vùng soạn thảo nội dung" className="studio-editor-panel">
          <EditorToolbar editor={editor} disabled={locked} onOpenDialog={setDialog} />
          <div className="studio-editor-notice" role="status" aria-live="polite">
            {notice ? <p className="studio-editor-notice__text">{notice}</p> : null}
          </div>
          <EditorContent editor={editor} className="studio-editor-content" />
        </section>
      </div>

      <div className="studio-editor-status" role="status" aria-live="polite">
        <p className="studio-editor-status__text">
          {statusText}
          {version > 0 ? ` · Phiên bản ${version}` : null}
          {stats ? ` · ${stats.words} từ · ${stats.minutes} phút đọc` : null}
        </p>
        {saveState === "conflict" ? (
          <div className="flex flex-wrap items-center gap-3">
            {conflictVersion !== null ? (
              <span className="font-sans text-caption text-muted">
                Bản trên máy chủ đang ở phiên bản {conflictVersion}.
              </span>
            ) : null}
            <Button type="button" variant="secondary" size="sm" onClick={() => window.location.reload()}>
              Tải lại trang
            </Button>
          </div>
        ) : null}
        {saveState === "error" ? (
          <Button type="button" variant="secondary" size="sm" onClick={retrySave}>
            Thử lại
          </Button>
        ) : null}
      </div>

      <StudioSeoPanel
        post={post}
        media={media}
        title={title}
        dek={dek}
        contentJson={liveDoc}
        siteUrl={siteUrl}
        canSchedule={canSchedule}
      />

      <EditorDialogs editor={editor} media={media} dialog={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}
