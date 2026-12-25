/**
 * Dựng `/llms.txt` (P2-10, docs/04-SEO-TRENDING.md §2.3): tóm tắt site, chính
 * sách biên tập, trụ cột nội dung, bài tiêu biểu + đường dẫn feed/sitemap.
 *
 * Đây KHÔNG phải yếu tố xếp hạng — chỉ giúp công cụ AI đọc đúng ngữ cảnh và
 * trích dẫn kèm link về bài gốc. Nội dung tiếng Việt có dấu, URL tuyệt đối,
 * chỉ gồm bài published public; không bịa số liệu.
 */
import { formatDateShort, parseDateOrNull } from "@/lib/date";
import type { LlmsData } from "@/features/seo/queries";
import { absoluteSeoUrl, normalizeSiteOrigin } from "@/lib/seo/url";
import { isValidSlug } from "@/lib/slug";
import { SITE_DESCRIPTION, SITE_NAME, SITE_SECTIONS, SITE_TAGLINE } from "@/lib/site";

interface LlmsSection {
  slug: string;
  name: string;
  description: string;
}

function resolveSections(data: LlmsData): LlmsSection[] {
  const fromDb: LlmsSection[] = [];
  for (const category of data.categories) {
    if (!isValidSlug(category.slug)) continue;
    const name = category.name.trim();
    if (!name) continue;
    fromDb.push({
      slug: category.slug,
      name,
      description: (category.description ?? "").trim(),
    });
  }
  if (fromDb.length > 0) return fromDb;
  return SITE_SECTIONS.map((section) => ({
    slug: section.slug,
    name: section.name,
    description: section.description,
  }));
}

export function buildLlmsTxt(siteUrl: string, data: LlmsData): string {
  const origin = normalizeSiteOrigin(siteUrl);
  const url = (path: string): string => absoluteSeoUrl(origin, path);
  const lines: string[] = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_TAGLINE}`,
    "",
    SITE_DESCRIPTION,
    "",
    "## Nguồn & định dạng máy đọc",
    "",
    `- [Trang chủ](${url("/")})`,
    `- [RSS 2.0](${url("/rss.xml")})`,
    `- [JSON Feed 1.1](${url("/feed.json")})`,
    `- [Sitemap index](${url("/sitemap.xml")})`,
    `- [News sitemap](${url("/sitemaps/news.xml")})`,
    "",
    "## Chính sách & nguyên tắc",
    "",
    `- [Giới thiệu](${url("/gioi-thieu")}): Matcha @ News là ai và làm gì.`,
    `- [Nguyên tắc biên tập](${url("/nguyen-tac-bien-tap")}): nguồn, sửa sai, minh bạch AI và tài trợ.`,
    `- [Liên hệ](${url("/lien-he")}): góp ý, đính chính và cộng tác.`,
    `- [Bản tin](${url("/ban-tin")}): đăng ký nhận bài qua email (double opt-in).`,
    "",
    "Khi trích dẫn, vui lòng ghi nguồn và dẫn link trực tiếp tới bài gốc trên Matcha @ News.",
    "",
    "## Chuyên mục",
    "",
  ];

  for (const section of resolveSections(data)) {
    const description = section.description ? `: ${section.description}` : "";
    lines.push(`- [${section.name}](${url(`/chu-de/${section.slug}`)})${description}`);
  }

  const posts = data.posts.filter((post) => {
    if (!isValidSlug(post.slug) || !post.title.trim()) return false;
    return parseDateOrNull(post.publishedAt ?? "") !== null;
  });
  if (posts.length > 0) {
    lines.push("", "## Bài tiêu biểu", "");
    for (const post of posts) {
      const published = parseDateOrNull(post.publishedAt ?? "");
      const summary = post.excerpt.trim() || post.dek.trim();
      const meta: string[] = [];
      if (post.categoryName.trim()) meta.push(post.categoryName.trim());
      if (published) meta.push(formatDateShort(published));
      const suffixParts = [summary, meta.join(" · ")].filter(Boolean);
      const suffix = suffixParts.length > 0 ? `: ${suffixParts.join(" — ")}` : "";
      lines.push(`- [${post.title.trim()}](${url(`/bai-viet/${post.slug}`)})${suffix}`);
    }
  }

  lines.push("");
  return lines.join("\n");
}
