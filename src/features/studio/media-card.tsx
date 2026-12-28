/**
 * Thẻ một ảnh trong thư viện media Studio (P3-05) — server component.
 *
 * - Ảnh raster (WebP đã tối ưu trên Supabase Storage hoặc PNG nội bộ) đi qua
 *   `next/image` với `sizes` theo lưới và `placeholder="blur"` khi có
 *   `blur_data_url`; chỉ SVG nội bộ (media mẫu) mới `unoptimized` vì Next không
 *   tối ưu SVG.
 * - Trạng thái hiện bằng nhãn chữ + tông màu, không chỉ dựa vào màu.
 */
import Image from "next/image";
import { MediaItemActions } from "./media-item-actions";
import { formatMediaBytes, formatMediaMimeLabel, isSvgMediaUrl } from "./media-model";
import type { StudioMediaItem, StudioMediaStatus } from "./types";

const STATUS_LABELS: Readonly<Record<StudioMediaStatus, string>> = {
  active: "Đang hoạt động",
  archived: "Đã lưu trữ",
};

const CARD_IMAGE_SIZES = "(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 360px";

function safeBlurDataUrl(value: string | null): string | null {
  if (!value) return null;
  return value.startsWith("data:image/webp;base64,") ? value : null;
}

export interface StudioMediaCardProps {
  item: StudioMediaItem;
}

export function StudioMediaCard({ item }: StudioMediaCardProps) {
  const svg = isSvgMediaUrl(item.url, item.mimeType);
  const blurDataURL = safeBlurDataUrl(item.blurDataUrl);
  const previewAlt = item.altText.trim() || item.caption.trim() || "Ảnh trong thư viện media";

  return (
    <li className="studio-media-card" data-status={item.status}>
      <div className="studio-media-card__preview">
        <Image
          src={item.url}
          alt={previewAlt}
          width={item.width}
          height={item.height}
          sizes={CARD_IMAGE_SIZES}
          unoptimized={svg}
          {...(blurDataURL ? { placeholder: "blur" as const, blurDataURL } : {})}
          className="studio-media-card__image"
        />
      </div>

      <div className="studio-media-card__body">
        <div className="studio-media-card__head">
          <span className="studio-media-badge" data-status={item.status}>
            {STATUS_LABELS[item.status]}
          </span>
          <span className="font-sans text-caption text-muted">
            {formatMediaMimeLabel(item.mimeType)}
          </span>
        </div>

        <p className="studio-media-card__text">
          {item.altText.trim() || (
            <span className="font-normal text-muted">Chưa có mô tả ảnh (alt)</span>
          )}
        </p>
        {item.caption.trim() ? (
          <p className="font-sans text-caption text-ink">
            <span className="font-semibold">Chú thích:</span> {item.caption.trim()}
          </p>
        ) : null}
        {item.credit.trim() ? (
          <p className="font-sans text-caption text-muted">
            <span className="font-semibold">Nguồn:</span> {item.credit.trim()}
          </p>
        ) : null}

        <dl className="studio-media-card__meta">
          <div>
            <dt>Kích thước</dt>
            <dd>
              {item.width}×{item.height}px · {formatMediaBytes(item.sizeBytes)}
            </dd>
          </div>
          <div>
            <dt>Tạo lúc</dt>
            <dd>
              {item.createdAtIso ? (
                <time dateTime={item.createdAtIso}>{item.createdAtLabel}</time>
              ) : (
                item.createdAtLabel
              )}
            </dd>
          </div>
          <div>
            <dt>Người tải</dt>
            <dd>{item.uploaderName ?? "—"}</dd>
          </div>
        </dl>

        {item.canManage ? (
          <div className="studio-media-card__actions">
            <MediaItemActions item={item} />
          </div>
        ) : null}
      </div>
    </li>
  );
}
