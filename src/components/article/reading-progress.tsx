"use client";

import { useEffect, useState } from "react";
import { cn } from "@/components/ui/cn";

export interface ReadingProgressProps {
  /** id phần tử thân bài để đo tiến độ đọc. */
  targetId?: string;
  className?: string;
}

/**
 * Thanh tiến độ đọc 2px trên cùng, aria-hidden, chỉ tính phía client theo vị trí
 * phần tử thân bài. Không có JS thì thanh đứng yên ở 0% — không ảnh hưởng nội dung.
 */
export function ReadingProgress({ targetId = "article-body", className }: ReadingProgressProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const target = document.getElementById(targetId);
      const viewport = window.innerHeight || 1;
      const start = target ? target.getBoundingClientRect().top + window.scrollY : 0;
      const span = target
        ? target.offsetHeight - viewport
        : document.documentElement.scrollHeight - viewport;
      const ratio = span > 0 ? (window.scrollY - start) / span : 0;
      setProgress(Math.min(1, Math.max(0, ratio)));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [targetId]);

  return (
    <div aria-hidden="true" className={cn("reading-progress", className)}>
      <span className="reading-progress__bar" style={{ transform: `scaleX(${progress})` }} />
    </div>
  );
}
