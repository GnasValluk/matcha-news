import { ArticleCard } from "@/components/editorial/article-card";
import { SectionHeading } from "@/components/editorial/section-heading";
import { cn } from "@/components/ui/cn";
import type { ArticleRelatedPost } from "@/features/article/types";

export interface RelatedPostsProps {
  posts: readonly ArticleRelatedPost[];
  id?: string;
  className?: string;
}

/** 3 bài liên quan (ưu tiên cùng chuyên mục/tag) dạng thẻ Sheet, tối đa 3 cột. */
export function RelatedPosts({ posts, id = "bai-lien-quan", className }: RelatedPostsProps) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby={`${id}-title`} className={cn("min-w-0", className)}>
      <SectionHeading
        eyebrow="Đọc tiếp"
        title="Bài liên quan"
        id={`${id}-title`}
        headingLevel="h2"
      />
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <ArticleCard
            key={post.id}
            variant="sheet"
            headingLevel="h3"
            title={post.title}
            href={post.href}
            excerpt={post.excerpt}
            category={post.category}
            author={post.author}
            publishedAt={post.publishedAt}
            readingMinutes={post.readingMinutes}
            image={post.image}
          />
        ))}
      </div>
    </section>
  );
}
