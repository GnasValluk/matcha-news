/**
 * Chuẩn hoá tìm kiếm tiếng Việt: lowercase, bỏ dấu (NFD + loại combining marks),
 * đ → d, gom ký tự không phải chữ/số thành khoảng trắng.
 * Dùng chung cho `posts.search_text`, slug heading và truy vấn tìm kiếm (P2-07).
 */
export function normalizeSearchText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Slug ASCII kebab-case cho anchor heading (rỗng nếu không còn ký tự hợp lệ). */
export function slugifyHeading(input: string, maxLength = 60): string {
  const slug = normalizeSearchText(input).replace(/\s+/g, "-").slice(0, maxLength);
  return slug.replace(/^-+|-+$/g, "");
}
