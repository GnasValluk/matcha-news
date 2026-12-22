/**
 * Đầu vào duy nhất cho server khi lưu bài: validate Tiptap JSON → render HTML
 * an toàn → trích TOC, plain text, excerpt, search_text, reading time.
 */
import { normalizeSearchText } from "@/lib/search/normalize";
import { buildExcerpt, calculateReadingTime, extractPlainText } from "./extract";
import { renderTiptapDoc } from "./render";
import { TiptapValidationError, validateTiptapDoc, type ValidateOptions } from "./schema";
import type { CompiledContent } from "./types";

export function compileTiptapContent(
  input: unknown,
  options: ValidateOptions = {},
): CompiledContent {
  const validation = validateTiptapDoc(input, options);
  if (!validation.ok) {
    throw new TiptapValidationError(validation.issues);
  }

  const doc = validation.doc;
  const { html, toc } = renderTiptapDoc(doc, { allowedImageHosts: options.allowedImageHosts });
  const contentText = extractPlainText(doc);
  const { minutes, words } = calculateReadingTime(contentText);

  return {
    doc,
    html,
    toc,
    contentText,
    autoExcerpt: buildExcerpt(contentText),
    searchText: normalizeSearchText(contentText),
    readingMinutes: minutes,
    wordCount: words,
  };
}
