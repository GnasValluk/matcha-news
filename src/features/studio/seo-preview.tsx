"use client";

/**
 * Khối xem trước SEO của Studio (P3-06): kết quả tìm kiếm (SERP), thẻ chia sẻ
 * OG/Twitter, điểm sẵn sàng và checklist HARD/SOFT. Component trình bày thuần —
 * mọi số liệu do `seo-model.ts` tính để preview luôn khớp dữ liệu bài thật.
 */
import Image from "next/image";
import type { SeoChecklistItem, SeoEvaluationResult, SeoOgPreview, SeoSerpPreview } from "./seo-model";

const STATUS_LABELS: Readonly<Record<SeoChecklistItem["status"], string>> = {
  pass: "Đạt",
  warn: "Cần lưu ý",
  fail: "Chưa đạt",
};

function itemStatusLabel(item: SeoChecklistItem): string {
  if (item.manual && item.status === "warn") return "Tự kiểm tra";
  return STATUS_LABELS[item.status];
}

export interface StudioSeoChecklistProps {
  evaluation: SeoEvaluationResult;
}

export function StudioSeoChecklist({ evaluation }: StudioSeoChecklistProps) {
  const groups: Array<{ id: "hard" | "soft"; title: string; items: readonly SeoChecklistItem[] }> = [
    { id: "hard", title: "Bắt buộc trước khi xuất bản", items: evaluation.hard },
    { id: "soft", title: "Khuyến nghị để bài tốt hơn", items: evaluation.soft },
  ];

  return (
    <div className="studio-seo-checklist">
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`studio-seo-checklist-${group.id}`}>
          <h3 id={`studio-seo-checklist-${group.id}`} className="studio-seo-subheading">
            {group.title}
          </h3>
          <ul className="studio-seo-checklist__list" data-group={group.id}>
            {group.items.map((item) => (
              <li
                key={item.id}
                className="studio-seo-checklist__item"
                data-status={item.status}
                data-blocking={item.blocking ? "true" : "false"}
              >
                <div className="studio-seo-checklist__head">
                  <span className="studio-seo-checklist__label">{item.label}</span>
                  <span className="studio-seo-status" data-status={item.status}>
                    {itemStatusLabel(item)}
                  </span>
                </div>
                <p className="studio-seo-checklist__detail">{item.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export interface StudioSeoPreviewsProps {
  serp: SeoSerpPreview;
  og: SeoOgPreview;
  evaluation: SeoEvaluationResult;
}

export function StudioSeoPreviews({ serp, og, evaluation }: StudioSeoPreviewsProps) {
  const readyLabel = evaluation.publishReady
    ? "Đủ điều kiện xuất bản"
    : `Còn ${evaluation.blocking.length} mục bắt buộc chưa đạt`;

  return (
    <div className="studio-seo-aside">
      <section className="studio-seo-score" aria-label="Điểm sẵn sàng xuất bản">
        <div className="studio-seo-score__head">
          <h3 className="studio-seo-subheading">Điểm sẵn sàng</h3>
          <span className="studio-seo-score__badge" data-ready={evaluation.publishReady ? "true" : "false"}>
            {readyLabel}
          </span>
        </div>
        <p className="studio-seo-score__value">
          <strong>{evaluation.score}</strong>
          <span>/100</span>
        </p>
        <p className="studio-seo-score__meta">
          Bắt buộc {evaluation.hardPassed}/{evaluation.hardTotal} · Khuyến nghị {evaluation.softPassed}/
          {evaluation.softTotal}
        </p>
      </section>

      <section className="studio-seo-preview" aria-labelledby="studio-seo-serp-heading">
        <h3 id="studio-seo-serp-heading" className="studio-seo-subheading">
          Xem trước kết quả tìm kiếm
        </h3>
        <div className="studio-seo-serp">
          <p className="studio-seo-serp__host">{serp.breadcrumb}</p>
          <p className="studio-seo-serp__title">{serp.displayTitle}</p>
          <p className="studio-seo-serp__description">{serp.description}</p>
        </div>
        <p className="studio-seo-meter">
          Tiêu đề {serp.titleLength}/{60} ký tự (tối đa 65) · Mô tả {serp.descriptionLength}/{160} ký tự
        </p>
      </section>

      <section className="studio-seo-preview" aria-labelledby="studio-seo-og-heading">
        <h3 id="studio-seo-og-heading" className="studio-seo-subheading">
          Thẻ chia sẻ OG / Twitter
        </h3>
        <div className="studio-seo-og">
          <div className="studio-seo-og__media">
            <Image
              src={og.imageUrl}
              alt={og.imageAlt}
              width={1200}
              height={630}
              sizes="(max-width: 1099px) 100vw, 360px"
              unoptimized
              className="studio-seo-og__image"
            />
          </div>
          <div className="studio-seo-og__body">
            <p className="studio-seo-og__site">{og.siteName}</p>
            <p className="studio-seo-og__title">{og.title}</p>
            <p className="studio-seo-og__description">{og.description}</p>
            <p className="studio-seo-og__url">{og.url}</p>
          </div>
        </div>
      </section>

      <StudioSeoChecklist evaluation={evaluation} />
    </div>
  );
}
