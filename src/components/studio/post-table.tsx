import NextLink from "next/link";
import { cn } from "@/components/ui/cn";
import type { StudioRecentPost } from "@/features/studio/types";
import { StatusBadge } from "./status-badge";

export interface PostTableProps {
  posts: readonly StudioRecentPost[];
  /** Biên tập viên trở lên thấy cột tác giả; cộng tác viên/tác giả chỉ có bài của mình. */
  showAuthor?: boolean;
  className?: string;
  /** Nhãn vùng cuộn cho trình đọc màn hình (mặc định bảng bài gần đây). */
  regionLabel?: string;
  /** Caption ẩn của bảng; mặc định theo `showAuthor`. */
  captionText?: string;
}

/**
 * Bảng bài viết Studio: tiêu đề là `<th scope="row">`, trạng thái có cả màu +
 * chữ, cuộn ngang trong vùng focus được (`tabIndex=0`) để bàn phím vẫn xem được
 * cột bị khuất trên màn hình hẹp.
 */
export function PostTable({
  posts,
  showAuthor = false,
  className,
  regionLabel = "Bảng bài viết gần đây",
  captionText,
}: PostTableProps) {
  const caption =
    captionText ?? (showAuthor ? "Bài viết gần đây trong tòa soạn" : "Bài viết gần đây của bạn");
  return (
    <div className={className}>
      <div
        className="studio-table-scroll rounded-[var(--radius-md)] border border-line bg-sheet shadow-[var(--shadow-paper)]"
        role="region"
        aria-label={regionLabel}
        tabIndex={0}
      >
        <table className={cn("studio-table", showAuthor && "studio-table--wide")}>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col">Bài viết</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">Chuyên mục</th>
              {showAuthor ? <th scope="col">Tác giả</th> : null}
              <th scope="col">Cập nhật</th>
            </tr>
          </thead>
          <tbody>
            {posts.map((post) => (
              <tr key={post.id}>
                <th scope="row" className="studio-table-title">
                  {post.href ? (
                    <NextLink
                      href={post.href}
                      className="rounded-[var(--radius-xs)] text-ink underline decoration-[1.5px] underline-offset-2 hover:text-matcha"
                    >
                      {post.title}
                    </NextLink>
                  ) : (
                    <span>{post.title}</span>
                  )}
                </th>
                <td>
                  <StatusBadge status={post.status} />
                </td>
                <td className="text-muted">{post.categoryName ?? "—"}</td>
                {showAuthor ? <td className="text-muted">{post.authorName ?? "—"}</td> : null}
                <td className="whitespace-nowrap text-muted">
                  {post.updatedAtIso ? (
                    <time dateTime={post.updatedAtIso}>{post.updatedAtLabel}</time>
                  ) : (
                    post.updatedAtLabel
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 font-sans text-caption text-muted md:hidden">
        Cuộn ngang trong khung bảng để xem đủ các cột.
      </p>
    </div>
  );
}
