/**
 * View trang sửa bài viết Studio (P3-04) — server component thuần.
 * Khung trang + tiêu đề render ngay từ server để không nhấp nháy; phần trình
 * soạn thảo Tiptap được nạp lười ở client qua `StudioEditorLoader`.
 */
import NextLink from "next/link";
import { StatusBadge } from "@/components/studio/status-badge";
import { StudioEditorLoader } from "./editor-loader";
import { StudioWorkflowPanel } from "./workflow-panel";
import {
  STUDIO_POSTS_PATH,
  type StudioEditablePost,
  type StudioEditorMediaList,
  type StudioPostWorkflowData,
} from "./types";

export interface StudioEditorViewProps {
  post: StudioEditablePost;
  media: StudioEditorMediaList;
  siteUrl?: string;
  canSchedule?: boolean;
  workflow?: StudioPostWorkflowData;
}

const LINK_CLASS =
  "inline-flex min-h-10 items-center gap-1 rounded-[var(--radius-xs)] font-sans text-caption font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink";

export function StudioEditorView({
  post,
  media,
  siteUrl,
  canSchedule,
  workflow,
}: StudioEditorViewProps) {
  return (
    <main
      id="main-content"
      className="studio-editor mx-auto w-full max-w-[var(--container)] px-4 py-6 md:px-8 md:py-8"
    >
      <header className="border-b border-line pb-5">
        <p className="font-sans text-label text-hojicha uppercase">Matcha @ News · Studio</p>
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="font-heading text-h1 text-ink">Sửa bài viết</h1>
          <div className="flex flex-wrap items-center gap-3">
            <NextLink
              href={post.previewHref}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK_CLASS}
            >
              Xem trước ↗
            </NextLink>
            <NextLink href={STUDIO_POSTS_PATH} className={LINK_CLASS}>
              ← Danh sách bài viết
            </NextLink>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-caption text-muted">
          <StatusBadge status={post.status} />
          <span>Chuyên mục: {post.categoryName ?? "Chưa có chuyên mục"}</span>
          <span>Tác giả: {post.authorName ?? "—"}</span>
          <span>
            Cập nhật:{" "}
            {post.updatedAtIso ? (
              <time dateTime={post.updatedAtIso}>{post.updatedAtLabel}</time>
            ) : (
              post.updatedAtLabel
            )}
          </span>
        </div>
        <p className="mt-2 max-w-[72ch] font-sans text-caption text-muted">
          Nội dung được lưu tự động; bản xem trước luôn compile lại từ JSON đã lưu trên máy chủ. Ảnh chỉ
          chèn từ thư viện media — dán ảnh từ clipboard sẽ không được nhận.
        </p>
      </header>

      {workflow ? (
        <div className="mt-5">
          <StudioWorkflowPanel postId={post.id} postStatus={post.status} workflow={workflow} />
        </div>
      ) : null}

      <div className="mt-6">
        <StudioEditorLoader post={post} media={media} siteUrl={siteUrl} canSchedule={canSchedule} />
      </div>
    </main>
  );
}
