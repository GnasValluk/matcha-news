/**
 * Kiểu dữ liệu cho 4 trang tĩnh biên tập (P2-09).
 * Nội dung nằm trong `src/content/pages/*.ts` — sửa trực tiếp khi cần cập nhật,
 * không phụ thuộc DB; riêng email liên hệ lấy thêm từ `site_settings`/env.
 */
export type StaticPageId = "gioi-thieu" | "nguyen-tac-bien-tap" | "lien-he" | "ban-tin";

export type StaticPagePath = "/gioi-thieu" | "/nguyen-tac-bien-tap" | "/lien-he" | "/ban-tin";

export interface StaticPageLink {
  label: string;
  href: string;
  description?: string;
}

export interface StaticPageSection {
  /** Anchor id ổn định (ASCII kebab-case). */
  id: string;
  heading: string;
  paragraphs?: readonly string[];
  bullets?: readonly string[];
  /** Danh sách link nội bộ kèm mô tả ngắn. */
  links?: readonly StaticPageLink[];
  /** Ghi chú trong khung giấy. */
  note?: string;
}

export interface StaticPageContent {
  id: StaticPageId;
  path: StaticPagePath;
  eyebrow: string;
  /** Tiêu đề hiển thị (h1). */
  title: string;
  /** Phần đầu của `<title>` (Next thêm " | Matcha @ News"). */
  metaTitle: string;
  /** Nhãn ngắn trong breadcrumb và danh sách trang liên quan. */
  breadcrumbLabel: string;
  /** Meta description 120–160 ký tự. */
  description: string;
  /** Đoạn mở đầu dưới h1; đoạn đầu là câu trả lời trực tiếp cho người đọc. */
  intro: readonly string[];
  sections: readonly StaticPageSection[];
  /** Ngày cập nhật nội dung (ISO 8601 kèm +07:00) cho `dateModified`. */
  updatedAt: string;
}
