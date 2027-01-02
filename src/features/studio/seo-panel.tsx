"use client";

/**
 * Panel SEO & xuất bản trong Studio (P3-06) — client leaf, gắn dưới trình soạn
 * thảo để đọc nội dung đang gõ (tiêu đề/dek/JSON) và chấm checklist ngay.
 *
 * - Preview kết quả tìm kiếm/OG và checklist đều tính bằng `seo-model.ts` từ
 *   dữ liệu hiện tại của form + bài viết (không bịa).
 * - Lưu qua Server Action `saveStudioSeoAction` (Zod strict ở server); server
 *   vẫn là nơi quyết định quyền, slug trùng, redirect 301 và điều kiện lên lịch.
 * - Không tự đổi trạng thái/nội dung bài; không gửi `status`/`authorId`.
 */
import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { TiptapDoc } from "@/lib/editor/types";
import { saveStudioSeoAction } from "./seo-actions";
import {
  buildSeoOgPreview,
  buildSeoSerpPreview,
  evaluateSeoChecklist,
  normalizeArticleType,
  parseKeywordList,
  parseTakeawayList,
  SEO_ARTICLE_TYPE_KEYS,
  SEO_ARTICLE_TYPE_LABELS,
  SEO_DESCRIPTION_MAX,
  SEO_DESCRIPTION_MIN,
  SEO_FAQ_MAX,
  SEO_KEY_TAKEAWAYS_MAX,
  SEO_KEY_TAKEAWAYS_MIN,
  SEO_SOURCES_MAX,
  SEO_TITLE_MAX,
  type SeoEvaluationInput,
  type SeoEvaluationSource,
} from "./seo-model";
import { StudioSeoPreviews } from "./seo-preview";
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
  STUDIO_SEO_TAKEAWAYS_RAW_MAX,
  STUDIO_SEO_TITLE_MAX,
  type StudioEditablePost,
  type StudioEditorMediaList,
  type StudioSeoFaq,
  type StudioSeoField,
  type StudioSeoSource,
  type StudioSeoSaveResult,
} from "./types";

interface SourceRow extends StudioSeoSource {
  key: string;
}

interface FaqRow extends StudioSeoFaq {
  key: string;
}

export interface StudioSeoPanelProps {
  post: StudioEditablePost;
  media: StudioEditorMediaList;
  /** Tiêu đề đang gõ ở trình soạn thảo (fallback về tiêu đề đã lưu). */
  title: string;
  /** Mô tả ngắn đang gõ ở trình soạn thảo. */
  dek: string;
  /** Tiptap JSON hiện tại (trước khi autosave) để checklist phản ánh đúng bài. */
  contentJson: TiptapDoc;
  /** Origin công khai để dựng preview; rỗng → placeholder của site. */
  siteUrl?: string;
  /** `false` khi người dùng không có quyền lên lịch xuất bản (`post:publish`). */
  canSchedule?: boolean;
}

const ARTICLE_TYPE_OPTIONS = SEO_ARTICLE_TYPE_KEYS.map((key) => ({
  value: key,
  label: SEO_ARTICLE_TYPE_LABELS[key],
}));

function truncateUrl(value: string): string {
  return value.length > 48 ? `${value.slice(0, 45)}…` : value;
}

function toRows(sources: readonly StudioSeoSource[], faq: readonly StudioSeoFaq[]) {
  let counter = 0;
  const sourceRows: SourceRow[] = sources.map((source) => ({
    key: `source-${counter++}`,
    title: source.title,
    url: source.url,
    publisher: source.publisher,
    accessedAt: source.accessedAt,
  }));
  const faqRows: FaqRow[] = faq.map((entry) => ({
    key: `faq-${counter++}`,
    question: entry.question,
    answer: entry.answer,
  }));
  return { sourceRows, faqRows, nextId: Math.max(counter, 1) };
}

function buildMediaOptions(
  media: StudioEditorMediaList,
  selectedId: string,
  saved: { id: string; url: string; altText: string; caption: string } | null,
) {
  const options = [{ value: "", label: "Không chọn ảnh" }];
  const seen = new Set<string>([""]);
  for (const item of media.items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const label = item.altText.trim() || item.caption.trim() || truncateUrl(item.url);
    options.push({ value: item.id, label });
  }
  if (selectedId && !seen.has(selectedId) && saved && saved.id === selectedId) {
    options.push({
      value: selectedId,
      label: saved.altText.trim() || saved.caption.trim() || truncateUrl(saved.url),
    });
  }
  return options;
}

function resolveCoverInfo(
  id: string,
  media: StudioEditorMediaList,
  post: StudioEditablePost,
): { url: string; altText: string } | null {
  if (!id) return null;
  const fromList = media.items.find((item) => item.id === id);
  if (fromList) return { url: fromList.url, altText: fromList.altText };
  if (post.cover && post.cover.id === id) return { url: post.cover.url, altText: post.cover.altText };
  if (post.og && post.og.id === id) return { url: post.og.url, altText: post.og.altText };
  return null;
}

function applySaveSuccess(
  result: Extract<StudioSeoSaveResult, { ok: true }>,
  setters: {
    setSlug: (value: string) => void;
    setSeoTitle: (value: string) => void;
    setSeoDescription: (value: string) => void;
    setFocusKeyword: (value: string) => void;
    setSecondaryRaw: (value: string) => void;
    setArticleType: (value: StudioEditablePost["articleType"]) => void;
    setTakeawaysRaw: (value: string) => void;
    setSources: (value: SourceRow[]) => void;
    setFaq: (value: FaqRow[]) => void;
    setCanonicalUrl: (value: string) => void;
    setNoindex: (value: boolean) => void;
    setCoverMediaId: (value: string) => void;
    setOgMediaId: (value: string) => void;
    setScheduledForLocal: (value: string) => void;
  },
): void {
  const normalized = result.normalized;
  setters.setSlug(normalized.slug);
  setters.setSeoTitle(normalized.seoTitle);
  setters.setSeoDescription(normalized.seoDescription);
  setters.setFocusKeyword(normalized.focusKeyword);
  setters.setSecondaryRaw(normalized.secondaryKeywords.join(", "));
  setters.setArticleType(normalized.articleType);
  setters.setTakeawaysRaw(normalized.keyTakeaways.join("\n"));
  const rows = toRows(normalized.sources, normalized.faq);
  setters.setSources(rows.sourceRows);
  setters.setFaq(rows.faqRows);
  setters.setCanonicalUrl(normalized.canonicalUrl);
  setters.setNoindex(normalized.noindex);
  setters.setCoverMediaId(normalized.coverMediaId);
  setters.setOgMediaId(normalized.ogMediaId);
  setters.setScheduledForLocal(normalized.scheduledForLocal);
}

export function StudioSeoPanel({
  post,
  media,
  title,
  dek,
  contentJson,
  siteUrl = "",
  canSchedule = true,
}: StudioSeoPanelProps) {
  const initialRows = useMemo(
    () => toRows(post.sources, post.faq),
    [post.sources, post.faq],
  );
  const nextRowIdRef = useRef(initialRows.nextId);

  const [slug, setSlug] = useState(post.slug);
  const [seoTitle, setSeoTitle] = useState(post.seoTitle);
  const [seoDescription, setSeoDescription] = useState(post.seoDescription);
  const [focusKeyword, setFocusKeyword] = useState(post.focusKeyword);
  const [secondaryRaw, setSecondaryRaw] = useState(post.secondaryKeywords.join(", "));
  const [articleType, setArticleType] = useState(post.articleType);
  const [takeawaysRaw, setTakeawaysRaw] = useState(post.keyTakeaways.join("\n"));
  const [sourceRows, setSourceRows] = useState<SourceRow[]>(initialRows.sourceRows);
  const [faqRows, setFaqRows] = useState<FaqRow[]>(initialRows.faqRows);
  const [canonicalUrl, setCanonicalUrl] = useState(post.canonicalUrl);
  const [noindex, setNoindex] = useState(post.noindex);
  const [coverMediaId, setCoverMediaId] = useState(post.coverMediaId);
  const [ogMediaId, setOgMediaId] = useState(post.ogMediaId);
  const [scheduledForLocal, setScheduledForLocal] = useState(post.scheduledForLocal);

  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<StudioSeoField, string>>>({});

  const deferredContent = useDeferredValue(contentJson);
  const effectiveTitle = title.trim() || post.title;
  const secondaryKeywords = useMemo(() => parseKeywordList(secondaryRaw), [secondaryRaw]);
  const keyTakeaways = useMemo(() => parseTakeawayList(takeawaysRaw), [takeawaysRaw]);

  const coverInfo = resolveCoverInfo(coverMediaId, media, post);
  const ogInfo = resolveCoverInfo(ogMediaId, media, post);
  const coverOptions = buildMediaOptions(media, coverMediaId, post.cover);
  const ogOptions = buildMediaOptions(media, ogMediaId, post.og);

  const evaluationInput: SeoEvaluationInput = {
    title: effectiveTitle,
    dek,
    excerpt: post.excerpt,
    slug: slug.trim(),
    seoTitle: seoTitle.trim(),
    seoDescription: seoDescription.trim(),
    focusKeyword: focusKeyword.trim(),
    secondaryKeywords,
    canonicalUrl: canonicalUrl.trim(),
    noindex,
    articleType,
    keyTakeaways,
    sources: sourceRows.map((row): SeoEvaluationSource => ({
      title: row.title.trim(),
      url: row.url.trim(),
      publisher: row.publisher.trim(),
      accessedAt: row.accessedAt.trim(),
    })),
    faq: faqRows.map((row) => ({ question: row.question.trim(), answer: row.answer.trim() })),
    cover: coverInfo,
    og: ogInfo,
    authorName: post.authorName,
    authorBio: post.authorBio,
    updatedAtIso: post.updatedAtIso,
    categorySlug: post.categorySlug,
    contentJson: deferredContent,
  };

  const evaluation = evaluateSeoChecklist(evaluationInput);

  const serp = buildSeoSerpPreview({
    title: effectiveTitle,
    seoTitle,
    seoDescription,
    dek,
    excerpt: post.excerpt,
    slug,
    canonicalUrl,
    siteUrl,
  });
  const og = buildSeoOgPreview({
    title: effectiveTitle,
    seoTitle,
    seoDescription,
    dek,
    excerpt: post.excerpt,
    slug,
    canonicalUrl,
    siteUrl,
    contentVersion: post.contentVersion,
    og: ogInfo,
  });

  const scheduleLockedReason =
    post.status === "published"
      ? "Bài đã xuất bản nên không đặt lịch xuất bản mới."
      : !canSchedule
        ? "Vai trò của bạn không có quyền lên lịch xuất bản."
        : !evaluation.publishReady
          ? "Cần đạt đủ các mục bắt buộc trước khi lưu lịch xuất bản."
          : "";
  const scheduleDisabled = scheduleLockedReason !== "";

  const markEditing = () => {
    if (errorMessage) setErrorMessage(null);
    if (Object.keys(fieldErrors).length > 0) setFieldErrors({});
    if (savedNotice) setSavedNotice(null);
  };
  const fieldError = (field: StudioSeoField): string | undefined => fieldErrors[field];

  const updateSource = (key: string, patch: Partial<Omit<SourceRow, "key">>) => {
    setSourceRows((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };
  const updateFaq = (key: string, patch: Partial<Omit<FaqRow, "key">>) => {
    setFaqRows((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };
  const addSource = () => {
    if (sourceRows.length >= SEO_SOURCES_MAX) return;
    const key = `source-${nextRowIdRef.current++}`;
    setSourceRows((rows) => [...rows, { key, title: "", url: "", publisher: "", accessedAt: "" }]);
  };
  const addFaq = () => {
    if (faqRows.length >= SEO_FAQ_MAX) return;
    const key = `faq-${nextRowIdRef.current++}`;
    setFaqRows((rows) => [...rows, { key, question: "", answer: "" }]);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setErrorMessage(null);
    setSavedNotice(null);
    setFieldErrors({});
    const payload = {
      postId: post.id,
      slug: slug.trim(),
      seoTitle: seoTitle.trim(),
      seoDescription: seoDescription.trim(),
      focusKeyword: focusKeyword.trim(),
      secondaryKeywords,
      articleType,
      keyTakeaways,
      sources: sourceRows.map((row) => ({
        title: row.title.trim(),
        url: row.url.trim(),
        publisher: row.publisher.trim(),
        accessedAt: row.accessedAt.trim(),
      })),
      faq: faqRows.map((row) => ({
        question: row.question.trim(),
        answer: row.answer.trim(),
      })),
      canonicalUrl: canonicalUrl.trim(),
      noindex,
      coverMediaId,
      ogMediaId,
      scheduledForLocal: scheduledForLocal.trim(),
    };

    try {
      const result = await saveStudioSeoAction(payload);
      if (result.ok) {
        applySaveSuccess(result, {
          setSlug,
          setSeoTitle,
          setSeoDescription,
          setFocusKeyword,
          setSecondaryRaw,
          setArticleType,
          setTakeawaysRaw,
          setSources: setSourceRows,
          setFaq: setFaqRows,
          setCanonicalUrl,
          setNoindex,
          setCoverMediaId,
          setOgMediaId,
          setScheduledForLocal,
        });
        if (result.slugChanged && result.redirectCreated) {
          setSavedNotice(
            `Đã lưu cấu hình SEO. Đã tạo redirect 301 từ /bai-viet/${result.previousSlug} sang /bai-viet/${result.slug}.`,
          );
        } else if (result.slugChanged) {
          setSavedNotice(
            `Đã lưu cấu hình SEO. Slug đổi sang ${result.slug} (bài chưa từng xuất bản nên không cần redirect 301).`,
          );
        } else {
          setSavedNotice("Đã lưu cấu hình SEO.");
        }
        // P3-07: checklist server (panel quy trình) cần cập nhật theo dữ liệu vừa lưu.
        router.refresh();
      } else {
        setErrorMessage(
          result.message ?? "Chưa lưu được cấu hình SEO. Bạn kiểm tra lại rồi thử lại nhé.",
        );
        if (result.fieldErrors) setFieldErrors(result.fieldErrors);
      }
    } catch {
      setErrorMessage("Mất kết nối tới máy chủ. Cấu hình chưa được lưu — bạn thử lại nhé.");
    } finally {
      setSaving(false);
    }
  };

  const sourceError = fieldError("sources");
  const faqError = fieldError("faq");
  const keywordsError = fieldError("secondaryKeywords");
  const takeawaysError = fieldError("keyTakeaways");
  const mediaLibraryUnavailable = !media.ok;

  return (
    <section className="studio-seo" aria-labelledby="studio-seo-heading">
      <header className="studio-seo__header">
        <div className="studio-seo__heading">
          <p className="studio-seo__kicker">SEO &amp; xuất bản</p>
          <h2 id="studio-seo-heading" className="studio-seo__title">
            Tối ưu tìm kiếm và lên lịch
          </h2>
          <p className="studio-seo__intro">
            Checklist và bản xem trước bên phải cập nhật theo nội dung đang gõ. Các mục bắt buộc phải
            đạt mới lưu được lịch xuất bản.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          loading={saving}
          loadingLabel="Đang lưu…"
          onClick={() => void handleSave()}
        >
          Lưu cấu hình SEO
        </Button>
      </header>

      <div aria-live="polite" className="studio-seo__notices">
        {savedNotice ? (
          <p className="studio-seo-notice" data-tone="success" role="status">
            {savedNotice}
          </p>
        ) : null}
        {errorMessage ? (
          <p className="studio-seo-notice" data-tone="error" role="alert">
            {errorMessage}
          </p>
        ) : null}
      </div>

      <div className="studio-seo__grid">
        <div className="studio-seo-form">
          <section className="studio-seo-section" aria-labelledby="studio-seo-section-url">
            <h3 id="studio-seo-section-url" className="studio-seo-subheading">
              Đường dẫn &amp; hiển thị trên tìm kiếm
            </h3>
            <div className="studio-seo-fields">
              <Input
                label="Slug (đường dẫn)"
                value={slug}
                onChange={(event) => {
                  markEditing();
                  setSlug(event.target.value);
                }}
                error={fieldError("slug")}
                hint={`/bai-viet/${slug.trim() || "…"} — đổi slug bài đã xuất bản sẽ tự tạo redirect 301.`}
                disabled={saving}
                autoComplete="off"
                spellCheck={false}
              />
              <Input
                label="Canonical URL (tuỳ chọn)"
                value={canonicalUrl}
                maxLength={STUDIO_SEO_CANONICAL_MAX}
                onChange={(event) => {
                  markEditing();
                  setCanonicalUrl(event.target.value);
                }}
                error={fieldError("canonicalUrl")}
                hint="Để trống để dùng URL mặc định /bai-viet/{slug}. Tham số utm_*, fbclid… sẽ được làm sạch khi lưu."
                disabled={saving}
                autoComplete="off"
                spellCheck={false}
              />
              <Input
                label="Tiêu đề SEO"
                value={seoTitle}
                maxLength={STUDIO_SEO_TITLE_MAX}
                onChange={(event) => {
                  markEditing();
                  setSeoTitle(event.target.value);
                }}
                error={fieldError("seoTitle")}
                hint={`Để trống để dùng tiêu đề bài. Nên ≤ 60 ký tự, tối đa ${SEO_TITLE_MAX}; hiện ${seoTitle.trim().length} ký tự.`}
                disabled={saving}
              />
              <Textarea
                label="Meta description"
                value={seoDescription}
                rows={3}
                maxLength={STUDIO_SEO_DESCRIPTION_MAX}
                onChange={(event) => {
                  markEditing();
                  setSeoDescription(event.target.value);
                }}
                error={fieldError("seoDescription")}
                hint={`${SEO_DESCRIPTION_MIN}–${SEO_DESCRIPTION_MAX} ký tự, viết riêng cho bài; hiện ${seoDescription.trim().length} ký tự.`}
                disabled={saving}
              />
              <Input
                label="Từ khóa chính"
                value={focusKeyword}
                maxLength={STUDIO_SEO_KEYWORD_MAX}
                onChange={(event) => {
                  markEditing();
                  setFocusKeyword(event.target.value);
                }}
                error={fieldError("focusKeyword")}
                hint="Cần xuất hiện trong tiêu đề hiển thị (bỏ dấu vẫn khớp)."
                disabled={saving}
              />
              <Textarea
                label="Từ khóa phụ"
                value={secondaryRaw}
                rows={2}
                onChange={(event) => {
                  markEditing();
                  setSecondaryRaw(event.target.value);
                }}
                error={keywordsError}
                hint="Phân tách bằng dấu phẩy hoặc xuống dòng, tối đa 10 từ khóa."
                disabled={saving}
              />
            </div>
          </section>

          <section className="studio-seo-section" aria-labelledby="studio-seo-section-content">
            <h3 id="studio-seo-section-content" className="studio-seo-subheading">
              Dạng bài &amp; nội dung hỗ trợ
            </h3>
            <div className="studio-seo-fields">
              <Select
                label="Dạng bài"
                value={articleType}
                options={ARTICLE_TYPE_OPTIONS}
                onChange={(event) => {
                  markEditing();
                  setArticleType(normalizeArticleType(event.target.value));
                }}
                error={fieldError("articleType")}
                hint="Key takeaways bắt buộc với Giải thích và Cẩm nang; nguồn ngoài không bắt buộc với Góc nhìn."
                disabled={saving}
              />
              <Textarea
                label="Key takeaways"
                value={takeawaysRaw}
                rows={4}
                maxLength={STUDIO_SEO_TAKEAWAYS_RAW_MAX}
                onChange={(event) => {
                  markEditing();
                  setTakeawaysRaw(event.target.value);
                }}
                error={takeawaysError}
                hint={`Mỗi dòng một ý, ${SEO_KEY_TAKEAWAYS_MIN}–${SEO_KEY_TAKEAWAYS_MAX} ý (tối đa ${STUDIO_SEO_TAKEAWAY_MAX} ký tự/dòng); hiện ${keyTakeaways.length} ý.`}
                disabled={saving}
              />

              <div className="studio-seo-rows" aria-labelledby="studio-seo-sources-heading">
                <div className="studio-seo-rows__head">
                  <h4 id="studio-seo-sources-heading" className="studio-seo-rowheading">
                    Nguồn tham khảo ({sourceRows.length}/{SEO_SOURCES_MAX})
                  </h4>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={addSource}
                    disabled={saving || sourceRows.length >= SEO_SOURCES_MAX}
                  >
                    Thêm nguồn
                  </Button>
                </div>
                <p className="studio-seo-rows__hint">
                  Cần ít nhất 2 nguồn ngoài có URL http(s) và ngày truy cập (trừ Góc nhìn).
                </p>
                {sourceError ? (
                  <p className="studio-seo-inline-error" role="alert">
                    {sourceError}
                  </p>
                ) : null}
                {sourceRows.length === 0 ? (
                  <p className="studio-seo-empty">Chưa có nguồn tham khảo nào.</p>
                ) : (
                  <ul className="studio-seo-rows__list">
                    {sourceRows.map((row, index) => {
                      const n = index + 1;
                      return (
                        <li key={row.key} className="studio-seo-row">
                          <Input
                            label={`Tên nguồn ${n}`}
                            value={row.title}
                            maxLength={STUDIO_SEO_SOURCE_TITLE_MAX}
                            onChange={(event) => updateSource(row.key, { title: event.target.value })}
                            disabled={saving}
                          />
                          <Input
                            label={`URL nguồn ${n}`}
                            value={row.url}
                            maxLength={STUDIO_SEO_SOURCE_URL_MAX}
                            onChange={(event) => updateSource(row.key, { url: event.target.value })}
                            hint="Bắt đầu bằng http:// hoặc https://"
                            disabled={saving}
                            autoComplete="off"
                            spellCheck={false}
                          />
                          <div className="studio-seo-row__grid">
                            <Input
                              label={`Nhà xuất bản ${n}`}
                              value={row.publisher}
                              maxLength={STUDIO_SEO_SOURCE_PUBLISHER_MAX}
                              onChange={(event) =>
                                updateSource(row.key, { publisher: event.target.value })
                              }
                              disabled={saving}
                            />
                            <Input
                              label={`Ngày truy cập ${n}`}
                              type="date"
                              value={row.accessedAt}
                              onChange={(event) =>
                                updateSource(row.key, { accessedAt: event.target.value })
                              }
                              disabled={saving}
                            />
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Xoá nguồn ${n}`}
                            onClick={() =>
                              setSourceRows((rows) => rows.filter((item) => item.key !== row.key))
                            }
                            disabled={saving}
                          >
                            Xoá nguồn {n}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="studio-seo-rows" aria-labelledby="studio-seo-faq-heading">
                <div className="studio-seo-rows__head">
                  <h4 id="studio-seo-faq-heading" className="studio-seo-rowheading">
                    Câu hỏi thường gặp ({faqRows.length}/{SEO_FAQ_MAX})
                  </h4>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={addFaq}
                    disabled={saving || faqRows.length >= SEO_FAQ_MAX}
                  >
                    Thêm câu hỏi
                  </Button>
                </div>
                <p className="studio-seo-rows__hint">
                  Chỉ thêm câu người đọc thực sự hỏi — FAQ được đưa vào Schema khi có đủ cặp hỏi/đáp.
                </p>
                {faqError ? (
                  <p className="studio-seo-inline-error" role="alert">
                    {faqError}
                  </p>
                ) : null}
                {faqRows.length === 0 ? (
                  <p className="studio-seo-empty">Chưa có câu hỏi thường gặp nào.</p>
                ) : (
                  <ul className="studio-seo-rows__list">
                    {faqRows.map((row, index) => {
                      const n = index + 1;
                      return (
                        <li key={row.key} className="studio-seo-row">
                          <Input
                            label={`Câu hỏi ${n}`}
                            value={row.question}
                            maxLength={STUDIO_SEO_FAQ_QUESTION_MAX}
                            onChange={(event) => updateFaq(row.key, { question: event.target.value })}
                            disabled={saving}
                          />
                          <Textarea
                            label={`Câu trả lời ${n}`}
                            value={row.answer}
                            rows={2}
                            maxLength={STUDIO_SEO_FAQ_ANSWER_MAX}
                            onChange={(event) => updateFaq(row.key, { answer: event.target.value })}
                            disabled={saving}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Xoá câu hỏi ${n}`}
                            onClick={() =>
                              setFaqRows((rows) => rows.filter((item) => item.key !== row.key))
                            }
                            disabled={saving}
                          >
                            Xoá câu hỏi {n}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <section className="studio-seo-section" aria-labelledby="studio-seo-section-media">
            <h3 id="studio-seo-section-media" className="studio-seo-subheading">
              Ảnh bìa, OG &amp; xuất bản
            </h3>
            <div className="studio-seo-fields">
              <Select
                label="Ảnh bìa"
                value={coverMediaId}
                options={coverOptions}
                onChange={(event) => {
                  markEditing();
                  setCoverMediaId(event.target.value);
                }}
                error={fieldError("coverMediaId")}
                hint={
                  mediaLibraryUnavailable
                    ? "Chưa tải được thư viện media — bạn chỉ có thể giữ ảnh đã chọn."
                    : "Chọn ảnh đang hoạt động trong thư viện media; ảnh cần có alt text."
                }
                disabled={saving || mediaLibraryUnavailable}
              />
              {coverInfo ? (
                <p className="studio-seo-media-note">
                  {coverInfo.altText.trim()
                    ? `Alt hiện tại: ${coverInfo.altText.trim()}`
                    : "Ảnh bìa đang chưa có alt text — cập nhật trong thư viện media."}
                </p>
              ) : null}
              <Select
                label="Ảnh OG (chia sẻ mạng xã hội)"
                value={ogMediaId}
                options={ogOptions}
                onChange={(event) => {
                  markEditing();
                  setOgMediaId(event.target.value);
                }}
                error={fieldError("ogMediaId")}
                hint="Ảnh 1200×630; để trống sẽ dùng ảnh OG động theo tiêu đề bài."
                disabled={saving || mediaLibraryUnavailable}
              />
              {ogInfo ? (
                <p className="studio-seo-media-note">
                  {ogInfo.altText.trim()
                    ? `Alt hiện tại: ${ogInfo.altText.trim()}`
                    : "Ảnh OG đang chưa có alt text — cập nhật trong thư viện media."}
                </p>
              ) : null}
              <Checkbox
                label="Đánh dấu noindex, follow"
                description="Bật cho bài mẫu/nội dung không muốn máy tìm kiếm lập chỉ mục; bài sẽ không đạt mục kiểm tra kỹ thuật bắt buộc."
                checked={noindex}
                onCheckedChange={(checked) => {
                  markEditing();
                  setNoindex(checked === true);
                }}
                disabled={saving}
              />
              <Input
                label="Lịch xuất bản dự kiến (giờ Việt Nam)"
                type="datetime-local"
                value={scheduledForLocal}
                onChange={(event) => {
                  markEditing();
                  setScheduledForLocal(event.target.value);
                }}
                error={fieldError("scheduledFor")}
                hint={
                  scheduleLockedReason ||
                  "Chỉ lưu ý định lên lịch (chưa tự đăng); thời gian phải ở tương lai và cần có quyền xuất bản."
                }
                disabled={saving || scheduleDisabled}
              />
              {post.publishedAtIso ? (
                <p className="studio-seo-media-note">
                  Bài đã xuất bản lúc{" "}
                  <time dateTime={post.publishedAtIso}>{post.publishedAtIso.slice(0, 16).replace("T", " ")}</time>
                  .
                </p>
              ) : null}
            </div>
          </section>
        </div>

        <StudioSeoPreviews serp={serp} og={og} evaluation={evaluation} />
      </div>

      <div className="studio-seo__actions">
        <Button
          type="button"
          variant="primary"
          loading={saving}
          loadingLabel="Đang lưu…"
          onClick={() => void handleSave()}
        >
          Lưu thay đổi SEO
        </Button>
        <p className="studio-seo__footnote">
          Nội dung vẫn được trình soạn thảo tự lưu riêng; nút này chỉ lưu cấu hình SEO, slug và lịch.
        </p>
      </div>
    </section>
  );
}
