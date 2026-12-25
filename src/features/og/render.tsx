/**
 * Render ảnh OG động bằng `next/og` (Satori) — 1200×630, nền giấy + grain nhẹ,
 * lề 48px, nhãn category/stamp, tiêu đề Fraunces tự co, dek/tác giả/ngày,
 * wordmark + watermark Matchi/illustration (docs/02-DESIGN-SYSTEM.md §9.5).
 *
 * Server-only (Node runtime): đọc font/asset tĩnh qua `assets.ts`. Route
 * chịu trách nhiệm giới hạn thời gian + fallback ảnh tĩnh nếu render lỗi.
 */
import type { ReactElement } from "react";
import { ImageResponse } from "next/og";
import { BRAND_COLORS } from "@/lib/brand";
import {
  OG_DEK_FONT_SIZE,
  OG_DEK_LINE_HEIGHT,
  OG_DEK_MAX_WIDTH,
  OG_HEIGHT,
  OG_MARGIN,
  OG_MAX_BYTES,
  OG_TITLE_WITH_DEK_MAX_LINES,
  OG_WIDTH,
  fitOgDek,
  fitOgTitle,
  normalizeOgText,
} from "./model";
import type { OgImageModel } from "./types";
import {
  OG_FONT_NAMES,
  loadOgAssetDataUri,
  loadOgFonts,
  loadOgWordmarkDataUri,
} from "./assets";

export interface OgRenderAssets {
  /** Data URI của wordmark ngang sáng (592×98). */
  wordmark: string;
  /** Data URI của spot minh hoạ hoặc mặt Matchi. */
  watermark: string;
}

export interface OgRenderResult {
  bytes: Buffer;
  contentType: "image/png";
}

export interface OgPngInfo {
  width: number;
  height: number;
}

/** Đọc kích thước từ chunk IHDR của PNG (không cần thư viện ảnh). */
export function readPngSize(bytes: Uint8Array): OgPngInfo | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24) return null;
  for (let index = 0; index < signature.length; index += 1) {
    if (bytes[index] !== signature[index]) return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

// Vị trí grain giấy cố định (deterministic) — không dùng random để ảnh ổn định theo version.
const GRAIN_DOTS: readonly { x: number; y: number; size: number; opacity: number }[] = [
  { x: 86, y: 112, size: 4, opacity: 0.06 },
  { x: 214, y: 54, size: 3, opacity: 0.05 },
  { x: 372, y: 148, size: 5, opacity: 0.05 },
  { x: 548, y: 78, size: 3, opacity: 0.07 },
  { x: 702, y: 168, size: 4, opacity: 0.05 },
  { x: 864, y: 64, size: 3, opacity: 0.06 },
  { x: 1010, y: 132, size: 4, opacity: 0.05 },
  { x: 1128, y: 226, size: 3, opacity: 0.06 },
  { x: 68, y: 304, size: 3, opacity: 0.05 },
  { x: 182, y: 452, size: 4, opacity: 0.06 },
  { x: 412, y: 522, size: 3, opacity: 0.05 },
  { x: 604, y: 468, size: 5, opacity: 0.04 },
  { x: 792, y: 540, size: 3, opacity: 0.06 },
  { x: 948, y: 438, size: 4, opacity: 0.05 },
  { x: 1084, y: 512, size: 3, opacity: 0.06 },
  { x: 1164, y: 372, size: 4, opacity: 0.05 },
  { x: 310, y: 588, size: 3, opacity: 0.05 },
  { x: 728, y: 268, size: 3, opacity: 0.04 },
];

const WORDMARK_WIDTH = 242;
const WORDMARK_HEIGHT = 40;
const WATERMARK_BOX = 132;

/** Dựng cây JSX cho `ImageResponse` — thuần, không đọc file. */
export function buildOgElement(model: OgImageModel, assets: OgRenderAssets): ReactElement {
  const normalizedTitle = normalizeOgText(model.title);
  const normalizedDek = normalizeOgText(model.dek);
  const hasDek = normalizedDek.length > 0;
  const title = fitOgTitle(normalizedTitle, {
    maxLines: hasDek ? OG_TITLE_WITH_DEK_MAX_LINES : undefined,
  });
  const dek = hasDek ? fitOgDek(normalizedDek) : null;
  const byline = normalizeOgText(model.byline);
  const dateText = normalizeOgText(model.dateText);
  const kicker = normalizeOgText(model.kicker);
  const stamp = normalizeOgText(model.stamp);

  return (
    <div
      style={{
        width: OG_WIDTH,
        height: OG_HEIGHT,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        position: "relative",
        overflow: "hidden",
        padding: OG_MARGIN,
        backgroundColor: BRAND_COLORS.paper,
        color: BRAND_COLORS.ink,
        fontFamily: OG_FONT_NAMES.ui,
      }}
    >
      {GRAIN_DOTS.map((dot, index) => (
        <div
          key={`grain-${index}`}
          style={{
            position: "absolute",
            left: dot.x,
            top: dot.y,
            width: dot.size,
            height: dot.size,
            borderRadius: 999,
            display: "flex",
            opacity: dot.opacity,
            backgroundColor:
              index % 4 === 0 ? BRAND_COLORS.matcha700 : BRAND_COLORS.ink,
          }}
        />
      ))}

      {/* Mép trên: vạch giấy màu hồng đất, gợi chất liệu bìa tạp chí. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 196,
          height: 10,
          display: "flex",
          backgroundColor: BRAND_COLORS.persimmon,
        }}
      />

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        <div style={{ display: "flex", flexDirection: "row", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              width: 14,
              height: 14,
              marginRight: 14,
              backgroundColor: BRAND_COLORS.persimmon,
            }}
          />
          <div
            style={{
              display: "flex",
              fontSize: 21,
              fontWeight: 600,
              letterSpacing: 2.2,
              textTransform: "uppercase",
              color: BRAND_COLORS.matcha700,
            }}
          >
            {kicker}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            padding: "6px 16px",
            border: `3px solid ${BRAND_COLORS.persimmon}`,
            color: BRAND_COLORS.persimmon,
            fontSize: 18,
            fontWeight: 600,
            letterSpacing: 3,
            transform: "rotate(-2deg)",
          }}
        >
          {stamp}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          flexGrow: 1,
          paddingTop: 18,
          paddingBottom: 18,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontFamily: OG_FONT_NAMES.display,
            fontWeight: 600,
            fontSize: title.fontSize,
            lineHeight: title.lineHeight,
            letterSpacing: -0.8,
            color: BRAND_COLORS.ink,
          }}
        >
          {title.lines.map((line, index) => (
            <div key={`title-${index}`} style={{ display: "flex", whiteSpace: "nowrap" }}>
              {line}
            </div>
          ))}
        </div>
        {dek && dek.lines.length > 0 ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginTop: 20,
              maxWidth: OG_DEK_MAX_WIDTH,
              fontSize: OG_DEK_FONT_SIZE,
              lineHeight: OG_DEK_LINE_HEIGHT,
              fontWeight: 400,
              color: BRAND_COLORS.inkMuted,
            }}
          >
            {dek.lines.map((line, index) => (
              <div key={`dek-${index}`} style={{ display: "flex", whiteSpace: "nowrap" }}>
                {line}
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Satori chỉ hỗ trợ thẻ img với data URI */}
          <img
            src={assets.wordmark}
            width={WORDMARK_WIDTH}
            height={WORDMARK_HEIGHT}
            alt=""
          />
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              marginTop: 12,
              fontSize: 20,
              fontWeight: 600,
              color: BRAND_COLORS.ink,
            }}
          >
            <div style={{ display: "flex" }}>{byline}</div>
            {dateText ? (
              <div
                style={{
                  display: "flex",
                  marginLeft: 10,
                  fontWeight: 400,
                  color: BRAND_COLORS.inkMuted,
                }}
              >
                {`· ${dateText}`}
              </div>
            ) : null}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: WATERMARK_BOX,
            height: WATERMARK_BOX,
            borderRadius: 999,
            overflow: "hidden",
            backgroundColor: BRAND_COLORS.kinako200,
            border: `4px solid ${BRAND_COLORS.matcha200}`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- Satori chỉ hỗ trợ thẻ img với data URI */}
          <img
            src={assets.watermark}
            width={WATERMARK_BOX - 8}
            height={WATERMARK_BOX - 8}
            alt=""
          />
        </div>
      </div>
    </div>
  );
}

/** Render model thành PNG bằng font + asset tĩnh trong repo. Ném lỗi nếu Satori lỗi. */
export async function renderOgImage(model: OgImageModel): Promise<Buffer> {
  const fonts = loadOgFonts();
  const assets: OgRenderAssets = {
    wordmark: loadOgWordmarkDataUri(),
    watermark: loadOgAssetDataUri(model.watermarkSrc),
  };
  const element = buildOgElement(model, assets);
  const response = new ImageResponse(element, {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts,
  });
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length === 0 || buffer.length > OG_MAX_BYTES) {
    throw new Error("OG image render produced invalid size");
  }
  const size = readPngSize(buffer);
  if (!size || size.width !== OG_WIDTH || size.height !== OG_HEIGHT) {
    throw new Error("OG image render returned unexpected dimensions");
  }
  return buffer;
}
