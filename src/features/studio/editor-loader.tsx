"use client";

/**
 * Cầu nối nạp lười trình soạn thảo Tiptap (P3-04): client component vì
 * `next/dynamic` với `ssr: false` không dùng được trực tiếp trong Server
 * Component (Next 16). Chunk Tiptap/ProseMirror chỉ tải khi mở trang sửa bài,
 * không đi vào bundle trang công khai.
 */
import dynamic from "next/dynamic";
import type { StudioEditablePost, StudioEditorMediaList } from "./types";

const EditorClient = dynamic(
  () => import("./editor-client").then((mod) => mod.StudioEditorClient),
  {
    ssr: false,
    loading: () => (
      <div className="studio-editor-loading" role="status" aria-live="polite">
        <p className="font-sans text-ui text-muted">Đang tải trình soạn thảo…</p>
        <div className="studio-editor-loading__bar" aria-hidden="true" />
      </div>
    ),
  },
);

export interface StudioEditorLoaderProps {
  post: StudioEditablePost;
  media: StudioEditorMediaList;
  siteUrl?: string;
  canSchedule?: boolean;
}

export function StudioEditorLoader({ post, media, siteUrl, canSchedule }: StudioEditorLoaderProps) {
  return <EditorClient post={post} media={media} siteUrl={siteUrl} canSchedule={canSchedule} />;
}
