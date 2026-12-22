import Image from "next/image";
import type { ReactNode } from "react";
import { MASCOT_DIMENSIONS, MASCOT_SCENES, type MascotSceneId } from "@/lib/mascot";
import { cn } from "./cn";

export interface EmptyStateProps {
  /** Scene Matchi tương ứng ngữ cảnh (mặc định search-empty). */
  scene?: MascotSceneId;
  title: string;
  description?: string;
  action?: ReactNode;
  headingLevel?: "h2" | "h3";
  /** Ghi đè alt của scene; truyền "" nếu minh hoạ thuần trang trí cạnh tiêu đề. */
  sceneAlt?: string;
  className?: string;
}

/**
 * Trạng thái trống thân thiện: minh hoạ Matchi scene + tiêu đề + mô tả + CTA.
 * Không đổ lỗi người dùng; đặt ngoài thân bài theo luật Matchi §8.4.
 */
export function EmptyState({
  scene = "search-empty",
  title,
  description,
  action,
  headingLevel = "h2",
  sceneAlt,
  className,
}: EmptyStateProps) {
  const selected = MASCOT_SCENES.find((item) => item.id === scene) ?? MASCOT_SCENES[0];
  const Heading = headingLevel;
  if (!selected) return null;
  return (
    <section
      className={cn("mx-auto flex max-w-md flex-col items-center px-4 py-8 text-center", className)}
    >
      <Image
        src={selected.src}
        alt={sceneAlt ?? selected.alt}
        width={MASCOT_DIMENSIONS.scene.width}
        height={MASCOT_DIMENSIONS.scene.height}
        unoptimized
        className="h-auto w-full max-w-[220px]"
      />
      <Heading className="mt-4 font-heading text-h3 text-ink">{title}</Heading>
      {description ? <p className="mt-2 font-sans text-ui text-muted">{description}</p> : null}
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </section>
  );
}
