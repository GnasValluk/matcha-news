import { JsonLd } from "@/components/seo/json-ld";
import { cn } from "@/components/ui/cn";
import { Link } from "@/components/ui/link";
import { getClientEnv } from "@/lib/env";

export interface BreadcrumbItem {
  label: string;
  /** Bỏ trống với mục hiện tại nếu không có URL; JSON-LD chỉ thêm `item` khi có href. */
  href?: string;
}

export interface BreadcrumbProps {
  items: readonly BreadcrumbItem[];
  label?: string;
  /** Gốc tuyệt đối cho JSON-LD; mặc định NEXT_PUBLIC_SITE_URL. */
  siteUrl?: string;
  /** Tắt khi trang cha đã tự xuất BreadcrumbList (tránh trùng schema). */
  includeJsonLd?: boolean;
  className?: string;
}

export function resolveAbsoluteUrl(href: string, siteUrl: string): string {
  if (/^https?:\/\//i.test(href)) return href;
  const base = siteUrl.replace(/\/+$/, "");
  return `${base}${href.startsWith("/") ? href : `/${href}`}`;
}

/** Sinh JSON-LD BreadcrumbList (schema.org) cho mảng đường dẫn. */
export function buildBreadcrumbJsonLd(
  items: readonly BreadcrumbItem[],
  siteUrl: string,
): {
  "@context": "https://schema.org";
  "@type": "BreadcrumbList";
  itemListElement: Array<{
    "@type": "ListItem";
    position: number;
    name: string;
    item?: string;
  }>;
} {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: resolveAbsoluteUrl(item.href, siteUrl) } : {}),
    })),
  };
}

/**
 * Đường dẫn kiểu tạp chí: "Chủ đề / Bài viết" ngăn bằng dấu `/` mảnh,
 * kèm JSON-LD BreadcrumbList cho công cụ tìm kiếm.
 */
export function Breadcrumb({
  items,
  label = "Đường dẫn",
  siteUrl,
  includeJsonLd = true,
  className,
}: BreadcrumbProps) {
  if (items.length === 0) return null;
  const baseUrl = siteUrl ?? getClientEnv().NEXT_PUBLIC_SITE_URL;
  return (
    <nav aria-label={label} className={cn("min-w-0", className)}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-caption text-muted">
        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="inline-flex min-w-0 items-center gap-2">
              {index > 0 ? (
                <span aria-hidden="true" className="text-muted">
                  /
                </span>
              ) : null}
              {isCurrent ? (
                <span aria-current="page" className="font-medium text-ink">
                  {item.label}
                </span>
              ) : item.href ? (
                <Link href={item.href} variant="muted">
                  {item.label}
                </Link>
              ) : (
                <span>{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
      {includeJsonLd && items.length > 1 ? (
        <JsonLd data={buildBreadcrumbJsonLd(items, baseUrl)} />
      ) : null}
    </nav>
  );
}
