/**
 * Model thuần cho 4 trang tĩnh biên tập (P2-09): dựng dữ liệu view, chuẩn hoá
 * email liên hệ. Không đọc DB / env ở đây để test SSR độc lập.
 */
import { z } from "zod";
import {
  STATIC_PAGES,
  getStaticPageContent,
  type StaticPageContent,
  type StaticPageId,
  type StaticPagePath,
} from "@/content/pages";

const emailSchema = z.email();

export interface StaticPageRelatedLink {
  id: StaticPageId;
  path: StaticPagePath;
  eyebrow: string;
  label: string;
}

export interface StaticPageData {
  content: StaticPageContent;
  /** Các trang tĩnh khác trong mục "Về tòa soạn" (trừ trang hiện tại). */
  relatedPages: readonly StaticPageRelatedLink[];
  /** Chỉ có ở `/lien-he`; không bao giờ tự bịa email mặc định. */
  contactEmail: string | null;
}

export interface BuildStaticPageDataOptions {
  contactEmail?: string | null;
}

/** Trả email hợp lệ đã trim hoặc `null`; không nhận chuỗi rỗng/không hợp lệ. */
export function normalizeContactEmail(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 254) return null;
  const parsed = emailSchema.safeParse(trimmed);
  return parsed.success ? parsed.data : null;
}

/** Chọn nguồn email hợp lệ đầu tiên theo thứ tự ưu tiên (DB → env). */
export function resolveContactEmail(
  sources: readonly (string | null | undefined)[],
): string | null {
  for (const source of sources) {
    const email = normalizeContactEmail(source);
    if (email) return email;
  }
  return null;
}

export function buildStaticPageData(
  pageId: StaticPageId,
  options: BuildStaticPageDataOptions = {},
): StaticPageData {
  const content = getStaticPageContent(pageId);
  return {
    content,
    relatedPages: STATIC_PAGES.filter((page) => page.id !== pageId).map((page) => ({
      id: page.id,
      path: page.path,
      eyebrow: page.eyebrow,
      label: page.breadcrumbLabel,
    })),
    contactEmail: pageId === "lien-he" ? normalizeContactEmail(options.contactEmail) : null,
  };
}
