"use client";

import { useEffect, useState } from "react";
import { cn } from "@/components/ui/cn";
import { IconBookmark } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { getCurrentDate, toUtcIsoString } from "@/lib/date";

export const SAVED_POSTS_STORAGE_KEY = "matchanews:saved-posts";
export const SAVED_POSTS_CHANGE_EVENT = "matchanews:saved-posts-change";
const MAX_SAVED_POSTS = 100;

export interface SavedPostEntry {
  slug: string;
  title: string;
  href: string;
  savedAt: string;
}

export type SaveButtonVariant = "inline" | "rail" | "bar";

export interface SaveButtonProps {
  slug: string;
  title: string;
  href: string;
  variant?: SaveButtonVariant;
  className?: string;
}

function readSavedPosts(): SavedPostEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_POSTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SavedPostEntry => {
      if (!item || typeof item !== "object") return false;
      const entry = item as Partial<SavedPostEntry>;
      return (
        typeof entry.slug === "string" &&
        typeof entry.title === "string" &&
        typeof entry.href === "string"
      );
    });
  } catch {
    return [];
  }
}

function writeSavedPosts(entries: readonly SavedPostEntry[]): void {
  try {
    window.localStorage.setItem(
      SAVED_POSTS_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_SAVED_POSTS)),
    );
  } catch {
    // localStorage bị chặn/đầy: trạng thái vẫn đổi trong phiên, không làm vỡ trang.
  }
}

/**
 * Lưu bài local cho khách (localStorage, đồng bộ tài khoản ở phase sau).
 * Nhiều nút trên cùng trang dùng chung sự kiện để đổi trạng thái "Đã lưu" đồng bộ.
 */
export function SaveButton({ slug, title, href, variant = "inline", className }: SaveButtonProps) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setSaved(readSavedPosts().some((entry) => entry.slug === slug));
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener(SAVED_POSTS_CHANGE_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(SAVED_POSTS_CHANGE_EVENT, sync);
    };
  }, [slug]);

  const toggle = () => {
    const current = readSavedPosts();
    const exists = current.some((entry) => entry.slug === slug);
    const next = exists
      ? current.filter((entry) => entry.slug !== slug)
      : [
          { slug, title, href, savedAt: toUtcIsoString(getCurrentDate()) },
          ...current.filter((entry) => entry.slug !== slug),
        ];
    writeSavedPosts(next);
    setSaved(!exists);
    window.dispatchEvent(new Event(SAVED_POSTS_CHANGE_EVENT));
  };

  if (variant === "inline") {
    return (
      <Button
        variant={saved ? "secondary" : "ghost"}
        size="sm"
        aria-pressed={saved}
        aria-label="Lưu bài viết"
        leadingIcon={<IconBookmark size={18} fill={saved ? "currentColor" : "none"} />}
        onClick={toggle}
        className={cn(saved && "bg-matcha-soft", className)}
      >
        <span aria-hidden="true">{saved ? "Đã lưu" : "Lưu bài"}</span>
      </Button>
    );
  }

  return (
    <IconButton
      aria-label="Lưu bài viết"
      aria-pressed={saved}
      variant="outline"
      onClick={toggle}
      className={cn(saved && "article-save--saved", className)}
    >
      <IconBookmark size={20} fill={saved ? "currentColor" : "none"} />
    </IconButton>
  );
}
