"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/cn";
import {
  IconCheck,
  IconCopy,
  IconFacebook,
  IconLinkedin,
  IconShare,
  IconX,
} from "@/components/ui/icons";

export type ShareBarLayout = "rail" | "bar";

export interface ShareBarProps {
  /** URL tuyệt đối của bài (dựng từ canonical + siteUrl ở server). */
  url: string;
  title: string;
  layout?: ShareBarLayout;
  className?: string;
}

/** URL chia sẻ tới từng mạng xã hội — không nhúng SDK, chỉ link ngoài. */
export function buildShareTargets(
  url: string,
  title: string,
): { facebook: string; x: string; linkedin: string } {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    x: `https://x.com/intent/post?text=${encodedTitle}&url=${encodedUrl}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
  };
}

const ITEM_CLASS =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-matcha-soft active:bg-sunk";

/**
 * Chia sẻ bài viết: sao chép liên kết, Facebook, X, LinkedIn và Web Share API
 * (chỉ hiện nút native khi trình duyệt hỗ trợ). Ở desktop đặt dọc ray trái;
 * dưới lg thành thanh cố định đáy (CSS `.article-share--bar`).
 */
export function ShareBar({ url, title, layout = "bar", className }: ShareBarProps) {
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const resetTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
    };
  }, []);

  async function copyLink() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const area = document.createElement("textarea");
        area.value = url;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
      }
      setCopied(true);
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title, url });
    } catch {
      // Người dùng đóng hộp chia sẻ hoặc trình duyệt từ chối — không cần báo lỗi.
    }
  }

  const targets = buildShareTargets(url, title);
  const isRail = layout === "rail";

  return (
    <div
      role="group"
      aria-label="Chia sẻ bài viết"
      className={cn(
        isRail ? "article-share article-share--rail" : "article-share article-share--bar",
        className,
      )}
    >
      {isRail ? (
        <p className="article-share__label" aria-hidden="true">
          Chia sẻ
        </p>
      ) : null}

      <button
        type="button"
        className={ITEM_CLASS}
        aria-label={copied ? "Đã sao chép liên kết" : "Sao chép liên kết"}
        title={copied ? "Đã sao chép liên kết" : "Sao chép liên kết"}
        onClick={copyLink}
      >
        {copied ? <IconCheck size={20} /> : <IconCopy size={20} />}
      </button>

      <a
        href={targets.facebook}
        target="_blank"
        rel="noopener noreferrer"
        className={ITEM_CLASS}
        aria-label="Chia sẻ trên Facebook (mở tab mới)"
        title="Chia sẻ trên Facebook"
      >
        <IconFacebook size={20} />
      </a>
      <a
        href={targets.x}
        target="_blank"
        rel="noopener noreferrer"
        className={ITEM_CLASS}
        aria-label="Chia sẻ trên X (mở tab mới)"
        title="Chia sẻ trên X"
      >
        <IconX size={20} />
      </a>
      <a
        href={targets.linkedin}
        target="_blank"
        rel="noopener noreferrer"
        className={ITEM_CLASS}
        aria-label="Chia sẻ trên LinkedIn (mở tab mới)"
        title="Chia sẻ trên LinkedIn"
      >
        <IconLinkedin size={20} />
      </a>

      {canNativeShare ? (
        <button
          type="button"
          className={ITEM_CLASS}
          aria-label="Chia sẻ bằng ứng dụng khác"
          title="Chia sẻ…"
          onClick={nativeShare}
        >
          <IconShare size={20} />
        </button>
      ) : null}

      <span role="status" aria-live="polite" className="sr-only">
        {copied ? "Đã sao chép liên kết bài viết." : ""}
      </span>
    </div>
  );
}
