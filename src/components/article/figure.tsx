import Image from "next/image";
import { cn } from "@/components/ui/cn";
import type { ArticleImage } from "@/features/article/types";

export interface FigureProps {
  image: ArticleImage;
  /** Ảnh bìa/LCP — chỉ dùng một lần cho ảnh đầu bài. */
  priority?: boolean;
  sizes?: string;
  className?: string;
}

/**
 * Ảnh trong khung giấy, caption + credit. Truyền width/height gốc để trình duyệt
 * giữ chỗ đúng tỷ lệ trước khi ảnh tải xong (không layout shift).
 */
export function Figure({ image, priority = false, sizes, className }: FigureProps) {
  return (
    <figure className={cn("article-figure", className)}>
      <div className="article-figure__frame">
        <Image
          src={image.src}
          alt={image.alt}
          width={image.width}
          height={image.height}
          priority={priority}
          fetchPriority={priority ? "high" : undefined}
          sizes={sizes ?? "(min-width: 1024px) 720px, 100vw"}
          unoptimized={image.src.endsWith(".svg")}
          className="article-figure__image"
        />
      </div>
      {image.caption || image.credit ? (
        <figcaption className="article-figure__caption">
          {image.caption ? <span>{image.caption}</span> : null}
          {image.credit ? <span className="article-figure__credit">{image.credit}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
