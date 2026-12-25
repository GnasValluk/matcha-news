/**
 * Revalidate các bề mặt SEO sau khi publish/update/unpublish bài viết
 * (docs/03-ARCHITECTURE.md §5.2): data cache + full route cache của sitemap,
 * feed, trang chủ, trending và trang bài.
 *
 * Dùng từ Route Handler/Server Action nội bộ (webhook publish, cron…) — không
 * phải client component. `expire: 0` để nội dung mới hiển thị ngay, không chờ
 * stale-while-revalidate.
 */
import { revalidatePath, revalidateTag } from "next/cache";
import { isValidSlug } from "@/lib/slug";

export const POST_CHANGE_CACHE_TAGS = ["posts", "sitemap", "feed", "home", "trending"] as const;

export interface PostChangeRevalidationInput {
  postId: string;
  slug: string;
}

export interface PostChangeRevalidationResult {
  tags: string[];
  paths: string[];
}

export function revalidateAfterPostChange(
  input: PostChangeRevalidationInput,
): PostChangeRevalidationResult {
  const tags: string[] = [...POST_CHANGE_CACHE_TAGS];
  if (input.postId.trim()) tags.push(`post:${input.postId.trim()}`);

  // Next 16 yêu cầu profile cho revalidateTag; expire 0 = hết hạn ngay.
  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 });
  }

  const paths: string[] = [];
  if (isValidSlug(input.slug)) {
    const postPath = `/bai-viet/${input.slug}`;
    paths.push(postPath);
    revalidatePath(postPath);
  }
  for (const path of ["/", "/xu-huong"]) {
    paths.push(path);
    revalidatePath(path);
  }

  return { tags, paths };
}
