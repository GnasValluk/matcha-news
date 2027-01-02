/**
 * Validate payload lưu cấu hình SEO từ panel Studio (P3-06) bằng Zod `.strict()`.
 *
 * - Chỉ nhận đúng các trường cấu hình SEO/xuất bản: slug, title/meta, keyword,
 *   articleType, takeaways, sources, faq, canonical, noindex, ảnh bìa/OG và
 *   lịch xuất bản dự kiến.
 * - Từ chối mọi trường quyền/nội dung lạ (`status`, `authorId`, `visibility`,
 *   `publishedAt`, `contentVersion`, `contentJson`, `title`…) vì `.strict()`.
 * - Slug giữ nguyên ASCII kebab-case (không tự đổi âm thầm URL); canonical
 *   được làm sạch tracking; URL nguồn chỉ nhận http(s); ngày truy cập/lịch
 *   theo giờ Việt Nam và chặn ngày ảo.
 */
import { z } from "zod";
import { parseSiteDateOnly, parseSiteDateTimeLocal } from "@/lib/date";
import { safeHttpUrl } from "@/lib/editor/url";
import { normalizeCanonicalUrl } from "@/lib/seo/url";
import { isValidSlug, MAX_SLUG_LENGTH } from "@/lib/slug";
import {
  SEO_FAQ_MAX,
  SEO_KEY_TAKEAWAYS_MAX,
  SEO_SECONDARY_KEYWORDS_MAX,
  SEO_SOURCES_MAX,
} from "./seo-model";
import {
  STUDIO_SEO_CANONICAL_MAX,
  STUDIO_SEO_DESCRIPTION_MAX,
  STUDIO_SEO_FAQ_ANSWER_MAX,
  STUDIO_SEO_FAQ_QUESTION_MAX,
  STUDIO_SEO_KEYWORD_MAX,
  STUDIO_SEO_SOURCE_PUBLISHER_MAX,
  STUDIO_SEO_SOURCE_TITLE_MAX,
  STUDIO_SEO_SOURCE_URL_MAX,
  STUDIO_SEO_TAKEAWAY_MAX,
  STUDIO_SEO_TITLE_MAX,
  type StudioSeoField,
  type StudioSeoSaveRequest,
} from "./types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ARTICLE_TYPES = ["news", "explainer", "feature", "opinion", "radar", "evergreen"] as const;

const SEO_FIELDS: readonly StudioSeoField[] = [
  "slug",
  "seoTitle",
  "seoDescription",
  "focusKeyword",
  "secondaryKeywords",
  "articleType",
  "keyTakeaways",
  "sources",
  "faq",
  "canonicalUrl",
  "noindex",
  "coverMediaId",
  "ogMediaId",
  "scheduledFor",
];

const fieldSet: ReadonlySet<string> = new Set(SEO_FIELDS);

function isStudioSeoField(value: unknown): value is StudioSeoField {
  return typeof value === "string" && fieldSet.has(value);
}

function isExternalHttpUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  const safe = safeHttpUrl(value);
  return Boolean(safe && /^https?:\/\//i.test(safe));
}

const slugSchema = z
  .string()
  .trim()
  .max(MAX_SLUG_LENGTH, `Slug tối đa ${MAX_SLUG_LENGTH} ký tự.`)
  .refine(
    (value) => isValidSlug(value, { maxLength: MAX_SLUG_LENGTH }),
    "Slug chỉ gồm chữ thường không dấu, số và gạch nối đơn (ví dụ: ba-phut-cho-mot-tach-matcha).",
  );

const mediaIdSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || UUID_PATTERN.test(value),
    "Mã ảnh không hợp lệ. Hãy chọn ảnh từ thư viện media.",
  );

const sourceSchema = z
  .object({
    title: z
      .string()
      .trim()
      .max(STUDIO_SEO_SOURCE_TITLE_MAX, `Tên nguồn tối đa ${STUDIO_SEO_SOURCE_TITLE_MAX} ký tự.`),
    url: z
      .string()
      .trim()
      .max(STUDIO_SEO_SOURCE_URL_MAX, `URL nguồn tối đa ${STUDIO_SEO_SOURCE_URL_MAX} ký tự.`),
    publisher: z
      .string()
      .trim()
      .max(
        STUDIO_SEO_SOURCE_PUBLISHER_MAX,
        `Nhà xuất bản/trang tối đa ${STUDIO_SEO_SOURCE_PUBLISHER_MAX} ký tự.`,
      ),
    accessedAt: z
      .string()
      .trim()
      .max(10, "Ngày truy cập phải có dạng YYYY-MM-DD."),
  })
  .strict()
  .superRefine((source, ctx) => {
    const empty =
      !source.title && !source.url && !source.publisher && !source.accessedAt;
    if (empty) return;
    if (source.url && !isExternalHttpUrl(source.url)) {
      ctx.addIssue({
        code: "custom",
        path: ["url"],
        message: "URL nguồn phải bắt đầu bằng http:// hoặc https://.",
      });
    }
    if (source.accessedAt && !parseSiteDateOnly(source.accessedAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["accessedAt"],
        message: "Ngày truy cập phải có dạng YYYY-MM-DD và là ngày hợp lệ.",
      });
    }
  });

const faqSchema = z
  .object({
    question: z
      .string()
      .trim()
      .max(STUDIO_SEO_FAQ_QUESTION_MAX, `Câu hỏi tối đa ${STUDIO_SEO_FAQ_QUESTION_MAX} ký tự.`),
    answer: z
      .string()
      .trim()
      .max(STUDIO_SEO_FAQ_ANSWER_MAX, `Câu trả lời tối đa ${STUDIO_SEO_FAQ_ANSWER_MAX} ký tự.`),
  })
  .strict()
  .superRefine((entry, ctx) => {
    const hasQuestion = entry.question.length > 0;
    const hasAnswer = entry.answer.length > 0;
    if (hasQuestion && !hasAnswer) {
      ctx.addIssue({
        code: "custom",
        path: ["answer"],
        message: "Cần nhập câu trả lời cho câu hỏi này (hoặc xoá cả cặp).",
      });
    }
    if (!hasQuestion && hasAnswer) {
      ctx.addIssue({
        code: "custom",
        path: ["question"],
        message: "Cần nhập câu hỏi cho câu trả lời này (hoặc xoá cả cặp).",
      });
    }
  });

const seoSchema = z
  .object({
    postId: z.string().trim().regex(UUID_PATTERN, "Mã bài viết không hợp lệ."),
    slug: slugSchema,
    seoTitle: z
      .string()
      .trim()
      .max(STUDIO_SEO_TITLE_MAX, `Tiêu đề SEO tối đa ${STUDIO_SEO_TITLE_MAX} ký tự.`),
    seoDescription: z
      .string()
      .trim()
      .max(STUDIO_SEO_DESCRIPTION_MAX, `Meta description tối đa ${STUDIO_SEO_DESCRIPTION_MAX} ký tự.`),
    focusKeyword: z
      .string()
      .trim()
      .max(STUDIO_SEO_KEYWORD_MAX, `Từ khóa chính tối đa ${STUDIO_SEO_KEYWORD_MAX} ký tự.`),
    secondaryKeywords: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Từ khóa phụ không được để trống.")
          .max(STUDIO_SEO_KEYWORD_MAX, `Mỗi từ khóa phụ tối đa ${STUDIO_SEO_KEYWORD_MAX} ký tự.`),
      )
      .max(SEO_SECONDARY_KEYWORDS_MAX, `Tối đa ${SEO_SECONDARY_KEYWORDS_MAX} từ khóa phụ.`),
    articleType: z.enum(ARTICLE_TYPES, "Dạng bài không hợp lệ."),
    keyTakeaways: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Gạch đầu dòng không được để trống.")
          .max(STUDIO_SEO_TAKEAWAY_MAX, `Mỗi gạch đầu dòng tối đa ${STUDIO_SEO_TAKEAWAY_MAX} ký tự.`),
      )
      .max(SEO_KEY_TAKEAWAYS_MAX, `Tối đa ${SEO_KEY_TAKEAWAYS_MAX} key takeaways.`),
    sources: z.array(sourceSchema).max(SEO_SOURCES_MAX, `Tối đa ${SEO_SOURCES_MAX} nguồn tham khảo.`),
    faq: z.array(faqSchema).max(SEO_FAQ_MAX, `Tối đa ${SEO_FAQ_MAX} câu hỏi thường gặp.`),
    canonicalUrl: z
      .string()
      .trim()
      .max(STUDIO_SEO_CANONICAL_MAX, `Canonical tối đa ${STUDIO_SEO_CANONICAL_MAX} ký tự.`)
      .refine(
        (value) => value === "" || normalizeCanonicalUrl(value) !== null,
        "Canonical phải là URL http(s) hoặc đường dẫn nội bộ bắt đầu bằng /.",
      ),
    noindex: z.boolean("Noindex phải là true/false."),
    coverMediaId: mediaIdSchema,
    ogMediaId: mediaIdSchema,
    scheduledForLocal: z
      .string()
      .trim()
      .max(16, "Lịch xuất bản không hợp lệ.")
      .refine(
        (value) => value === "" || parseSiteDateTimeLocal(value) !== null,
        "Lịch xuất bản phải theo dạng YYYY-MM-DDTHH:mm (giờ Việt Nam) và là thời điểm hợp lệ.",
      ),
  })
  .strict();

export type ParseStudioSeoInputResult =
  | { ok: true; value: StudioSeoSaveRequest }
  | { ok: false; message: string; fieldErrors?: Partial<Record<StudioSeoField, string>> };

function collectFieldErrors(
  issues: readonly { path: PropertyKey[]; message: string }[],
): Partial<Record<StudioSeoField, string>> | undefined {
  const errors: Partial<Record<StudioSeoField, string>> = {};
  for (const issue of issues) {
    const rawKey = issue.path[0];
    // Tên trường trên UI là `scheduledFor`, còn payload gửi `scheduledForLocal`.
    const key = rawKey === "scheduledForLocal" ? "scheduledFor" : rawKey;
    if (!isStudioSeoField(key)) continue;
    // Lỗi ở phần tử con (nguồn/FAQ/từ khóa) gom về nhóm để UI hiển thị gọn.
    errors[key] ??= issue.message;
  }
  return Object.keys(errors).length > 0 ? errors : undefined;
}

export function parseStudioSeoInput(input: unknown): ParseStudioSeoInputResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, message: "Dữ liệu SEO không hợp lệ." };
  }
  const parsed = seoSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = collectFieldErrors(parsed.error.issues);
    return {
      ok: false,
      message: fieldErrors
        ? "Thông tin SEO chưa hợp lệ. Bạn kiểm tra lại các ô được đánh dấu."
        : "Dữ liệu SEO không hợp lệ.",
      ...(fieldErrors ? { fieldErrors } : {}),
    };
  }
  const data = parsed.data;
  const seenKeywords = new Set<string>();
  const secondaryKeywords: string[] = [];
  for (const keyword of data.secondaryKeywords) {
    const key = keyword.toLocaleLowerCase("vi-VN");
    if (seenKeywords.has(key)) continue;
    seenKeywords.add(key);
    secondaryKeywords.push(keyword);
  }
  const canonicalUrl = data.canonicalUrl ? normalizeCanonicalUrl(data.canonicalUrl) ?? "" : "";
  const value: StudioSeoSaveRequest = {
    postId: data.postId,
    slug: data.slug,
    seoTitle: data.seoTitle,
    seoDescription: data.seoDescription,
    focusKeyword: data.focusKeyword,
    secondaryKeywords,
    articleType: data.articleType,
    keyTakeaways: data.keyTakeaways,
    sources: data.sources.filter(
      (source) => source.title || source.url || source.publisher || source.accessedAt,
    ),
    faq: data.faq.filter((entry) => entry.question || entry.answer),
    canonicalUrl,
    noindex: data.noindex,
    coverMediaId: data.coverMediaId,
    ogMediaId: data.ogMediaId,
    scheduledForLocal: data.scheduledForLocal,
  };
  return { ok: true, value };
}
