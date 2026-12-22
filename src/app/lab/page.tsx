import { readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Image from "next/image";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import {
  MASCOT_ASSETS,
  MASCOT_DIMENSIONS,
  MASCOT_EXPRESSIONS,
  MASCOT_RULES,
  MASCOT_SCENES,
  MASCOT_SPOTS,
} from "@/lib/mascot";
import {
  DARK_PRIMITIVES,
  LIGHT_PRIMITIVES,
  SEMANTIC_TOKENS,
  TYPE_SPECIMENS,
  VIETNAMESE_ALPHABET_LOWERCASE,
  VIETNAMESE_ALPHABET_UPPERCASE,
  VIETNAMESE_TONES_LOWERCASE,
  VIETNAMESE_TONES_UPPERCASE,
  type PrimitiveToken,
} from "@/lib/design-tokens";
import { evaluateThemes, parseTokenCss, type ContrastResult } from "@/lib/token-contrast";
import { LAB_SECTIONS } from "@/lib/lab-qa";
import { ThemeToggle } from "./_components/theme-toggle";
import { EditorialShowcase } from "./_components/editorial-showcase";
import { IllustrationShowcase } from "./_components/illustration-showcase";
import { MotionShowcase } from "./_components/motion-showcase";
import { QaShowcase } from "./_components/qa-showcase";
import { UiKitShowcase } from "./_components/ui-kit-showcase";

export const metadata: Metadata = {
  title: "Lab — Bảng thử token",
  robots: { index: false, follow: false },
};

// Đọc thẳng tokens.css để bảng tương phản luôn khớp nguồn sự thật (trang tĩnh, chạy lúc build).
const tokenCssPath = path.join(process.cwd(), "src", "styles", "tokens.css");
const contrast = evaluateThemes(parseTokenCss(readFileSync(tokenCssPath, "utf8")));
// Nền cố định cho tile trưng bày logo sáng/tối, lấy từ danh mục primitive thay vì hex cứng.
const LIGHT_PAPER = LIGHT_PRIMITIVES.find((token) => token.cssVar === "--paper")?.hex;
const DARK_PAPER = DARK_PRIMITIVES.find((token) => token.cssVar === "--paper")?.hex;
const contrastChecks = contrast.light
  .map((light, index) => ({ light, dark: contrast.dark[index] }))
  .filter((pair): pair is { light: ContrastResult; dark: ContrastResult } => Boolean(pair.dark));
const contrastPassing = contrastChecks.filter(({ light, dark }) => light.pass && dark.pass).length;

const VIETNAMESE_CHECKS = [
  {
    label: "Chữ cái — hoa & thường",
    value: `${VIETNAMESE_ALPHABET_UPPERCASE} · ${VIETNAMESE_ALPHABET_LOWERCASE}`,
  },
  { label: "Thanh điệu — hoa", value: VIETNAMESE_TONES_UPPERCASE },
  { label: "Thanh điệu — thường", value: VIETNAMESE_TONES_LOWERCASE },
] as const;

function RatioCell({ result }: { result: ContrastResult }) {
  return (
    <td className="px-4 py-3 align-top whitespace-nowrap">
      <span className={result.pass ? "font-semibold text-matcha" : "font-semibold text-persimmon"}>
        {result.pass ? "Đạt" : "Chưa đạt"} · {result.ratio.toFixed(2)}:1
      </span>
      <span className="block font-sans text-caption text-muted">
        {result.level} · cần ≥ {result.required}:1
      </span>
    </td>
  );
}

function Swatch({ token }: { token: PrimitiveToken }) {
  return (
    <li className="overflow-hidden rounded-[var(--radius-sm)] border border-line bg-sheet shadow-[var(--shadow-paper)]">
      <div
        className="h-16 border-b border-line"
        style={{ backgroundColor: token.hex }}
        aria-hidden="true"
      />
      <div className="space-y-1 p-3">
        <p className="font-mono text-caption break-all text-ink">{token.cssVar}</p>
        <p className="font-mono text-caption text-muted">{token.hex}</p>
        <p className="font-sans text-caption text-muted">{token.role}</p>
      </div>
    </li>
  );
}

function SectionHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mb-6 border-b border-line pb-4">
      <p className="font-sans text-label text-hojicha uppercase">{eyebrow}</p>
      <h2 className="mt-2 font-heading text-h2 text-ink">{title}</h2>
    </div>
  );
}

export default function LabPage() {
  return (
    <main id="main-content" className="min-h-dvh bg-page text-ink">
      <div className="mx-auto max-w-[var(--container-wide)] px-5 py-10 md:px-10">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-8">
          <div>
            <p className="font-sans text-label text-hojicha uppercase">Lab · Styleguide v0</p>
            <h1 className="mt-3 font-heading text-display-lg text-ink">Bảng thử token</h1>
            <p className="mt-4 max-w-2xl font-prose text-dek text-muted">
              Nơi duy nhất để soi màu, chữ và chất liệu trước khi dựng component. Mọi lớp trong
              trang này chỉ tham chiếu token trong{" "}
              <code className="font-mono text-caption">src/styles/tokens.css</code>.
            </p>
          </div>
          <ThemeToggle />
        </header>

        <section id="mau-light" className="scroll-mt-6 py-12">
          <SectionHeading eyebrow="01 · Màu" title="Primitive — Trang giấy (light)" />
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {LIGHT_PRIMITIVES.map((token) => (
              <Swatch key={`light-${token.cssVar}`} token={token} />
            ))}
          </ul>
        </section>

        <section id="mau-dark" className="scroll-mt-6 py-12">
          <SectionHeading eyebrow="02 · Màu" title="Primitive — Quán đêm (dark)" />
          <p className="mb-6 max-w-2xl font-sans text-ui text-muted">
            Bấm <strong className="text-ink">Quán đêm</strong> ở góc trên để xem dark theme. Các mã
            màu dưới đây là giá trị đang áp dụng khi{" "}
            <code className="font-mono">data-theme=&quot;dark&quot;</code>.
          </p>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {DARK_PRIMITIVES.map((token) => (
              <Swatch key={`dark-${token.cssVar}`} token={token} />
            ))}
          </ul>
          <p className="mt-4 max-w-2xl font-sans text-caption text-muted">
            Các ô primitive luôn hiển thị đúng giá trị hex được ghi chú; còn ô ở mục 03 dùng{" "}
            <code className="font-mono">var(--color-*)</code> nên tự đổi theo theme đang bật. Trong
            dark theme, primitive được gán lại qua{" "}
            <code className="font-mono">[data-theme=&quot;dark&quot;]</code>.
          </p>
        </section>

        <section id="mau-ngu-nghia" className="scroll-mt-6 py-12">
          <SectionHeading
            eyebrow="03 · Màu"
            title="Token ngữ nghĩa (component chỉ dùng nhóm này)"
          />
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {SEMANTIC_TOKENS.map((token) => (
              <li
                key={token.cssVar}
                className="flex items-center gap-3 rounded-[var(--radius-sm)] border border-line bg-sheet p-3"
              >
                <span
                  className="size-10 shrink-0 rounded-[var(--radius-xs)] border border-line"
                  style={{ backgroundColor: `var(${token.cssVar})` }}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block font-mono text-caption break-all text-ink">
                    {token.cssVar}
                  </span>
                  <span className="block font-sans text-caption text-muted">{token.role}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section id="chu-vai-tro" className="scroll-mt-6 py-12">
          <SectionHeading eyebrow="04 · Chữ" title="Ba vai trò font" />
          <div className="grid gap-4 md:grid-cols-3">
            <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)]">
              <p className="font-sans text-label text-hojicha uppercase">Display</p>
              <p className="mt-3 font-heading text-h2 text-ink">Fraunces</p>
              <p className="mt-2 font-sans text-caption text-muted">
                Tiêu đề H1–H3, số thứ hạng, drop cap. Biến số:{" "}
                <code className="font-mono">--font-display</code>
              </p>
            </article>
            <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)]">
              <p className="font-sans text-label text-hojicha uppercase">Thân bài</p>
              <p className="mt-3 font-prose text-h2 text-ink">Newsreader</p>
              <p className="mt-2 font-sans text-caption text-muted">
                Đoạn văn, dek, trích dẫn dài. Biến số:{" "}
                <code className="font-mono">--font-body</code>
              </p>
            </article>
            <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)]">
              <p className="font-sans text-label text-hojicha uppercase">UI / nhãn</p>
              <p className="mt-3 font-sans text-h2 font-semibold text-ink">Be Vietnam Pro</p>
              <p className="mt-2 font-sans text-caption text-muted">
                Nav, nút, form, meta, caption. Biến số: <code className="font-mono">--font-ui</code>
              </p>
            </article>
          </div>

          <div className="mt-8 rounded-[var(--radius-md)] border border-line bg-sheet p-5 md:p-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-sans text-label text-hojicha uppercase">Kiểm tra dấu tiếng Việt</p>
              <p className="font-sans text-caption text-muted">
                Đủ chữ hoa, chữ thường và 5 dấu thanh ở cả 3 font
              </p>
            </div>
            <div className="mt-4 space-y-5">
              {VIETNAMESE_CHECKS.map((check) => (
                <div key={check.label}>
                  <p className="font-sans text-caption text-muted">{check.label}</p>
                  <p className="mt-1 font-heading text-h3 break-words text-ink">{check.value}</p>
                  <p className="mt-1 font-prose text-body break-words text-ink">{check.value}</p>
                  <p className="mt-1 font-sans text-ui break-words text-ink">{check.value}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 max-w-3xl font-prose text-body text-muted">
              “Trăm năm trong cõi người ta, chữ tài chữ mệnh khéo là ghét nhau.” — đoạn văn mẫu kiểm
              tra dấu nặng, dấu ngã, dấu hỏi, dấu sắc và dấu huyền ở cỡ thân bài.
            </p>
            <p className="mt-4 max-w-3xl font-sans text-caption text-muted">
              Font nạp bằng <code className="font-mono">next/font/google</code> với{" "}
              <code className="font-mono">
                subsets: [&quot;vietnamese&quot;, &quot;latin&quot;]
              </code>
              , <code className="font-mono">display: swap</code> và{" "}
              <code className="font-mono">adjustFontFallback: true</code>; chỉ Fraunces + Newsreader
              được preload, Be Vietnam Pro tải sau.
            </p>
          </div>
        </section>

        <section id="chu-thang" className="scroll-mt-6 py-12">
          <SectionHeading eyebrow="05 · Chữ" title="Thang chữ fluid" />
          <p className="mb-6 max-w-3xl font-sans text-ui text-muted">
            Cỡ chữ đọc từ token <code className="font-mono">--type-*</code> (fluid{" "}
            <code className="font-mono">clamp()</code>); line-height, letter-spacing và weight đi
            kèm theo từng vai trò, không hard-code trong component.
          </p>
          <div className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-line bg-sheet">
            {TYPE_SPECIMENS.map((specimen) => (
              <div key={specimen.token} className="grid gap-3 p-5 md:grid-cols-[180px_1fr] md:p-6">
                <div className="space-y-1">
                  <p className="font-mono text-caption text-ink">{specimen.token}</p>
                  <p className="font-sans text-caption text-muted">{specimen.font}</p>
                  <p className="font-sans text-caption text-muted">{specimen.usage}</p>
                </div>
                <p className={`${specimen.className} min-w-0 text-ink`}>{specimen.sample}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="be-mat" className="scroll-mt-6 py-12">
          <SectionHeading eyebrow="06 · Bề mặt" title="Tờ giấy, nút và focus" />
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-[var(--radius-md)] border border-line bg-sheet p-6 shadow-[var(--shadow-paper)]">
              <p className="font-sans text-label text-hojicha uppercase">Tờ giấy</p>
              <h3 className="mt-3 font-heading text-h3 text-ink">Mặt giấy nổi, viền mảnh 1px</h3>
              <p className="mt-3 font-prose text-body text-muted">
                Nền <code className="font-mono">--color-surface</code>, bo góc{" "}
                <code className="font-mono">--radius-md</code>, bóng{" "}
                <code className="font-mono">--shadow-paper</code>. Không bóng kính, không viền kép.
              </p>
            </div>
            <div className="flex flex-col items-start justify-center gap-5 rounded-[var(--radius-md)] border border-line bg-sunk p-6">
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] bg-matcha px-5 py-2.5 font-sans text-ui font-semibold text-on-matcha shadow-[var(--shadow-print)] transition-colors duration-[var(--duration-fast)] hover:bg-matcha-hover"
              >
                Nút primary
              </button>
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] border-[1.5px] border-ink px-5 py-2.5 font-sans text-ui font-medium text-ink"
              >
                Nút secondary
              </button>
              <a
                href="#main-content"
                className="rounded-[var(--radius-xs)] font-sans text-ui text-matcha underline decoration-[1.5px] underline-offset-4"
              >
                Liên kết có gạch chân — thử Tab để xem focus ring
              </a>
            </div>
          </div>
        </section>

        <section id="tuong-phan" className="scroll-mt-6 py-12">
          <SectionHeading eyebrow="07 · Tiếp cận" title="Kiểm tra tương phản (tự động)" />
          <p className="mb-4 max-w-3xl font-sans text-ui text-muted">
            Tính trực tiếp từ <code className="font-mono">src/styles/tokens.css</code> theo công
            thức WCAG 2.x. Cùng bộ kiểm tra này chạy trong{" "}
            <code className="font-mono">pnpm test</code> (lint/CI sẽ đỏ nếu một cặp tụt dưới
            ngưỡng). AA: ≥ 4.5:1 cho chữ thường, AAA: ≥ 7:1, UI/focus: ≥ 3:1.
          </p>
          <p
            className={
              contrastPassing === contrastChecks.length
                ? "mb-6 font-sans text-ui font-semibold text-matcha"
                : "mb-6 font-sans text-ui font-semibold text-persimmon"
            }
          >
            {contrastPassing}/{contrastChecks.length} cặp đạt ngưỡng ở cả hai theme.
          </p>
          <div className="overflow-x-auto rounded-[var(--radius-md)] border border-line bg-sheet">
            <table className="w-full min-w-[760px] text-left font-sans text-caption">
              <caption className="sr-only">
                Kết quả kiểm tra tương phản các cặp token ngữ nghĩa ở theme sáng và Quán đêm
              </caption>
              <thead className="border-b border-line font-sans text-label text-hojicha uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Cặp token (chữ trên nền)
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Chuẩn
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Trang giấy
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Quán đêm
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Dùng cho
                  </th>
                </tr>
              </thead>
              <tbody>
                {contrastChecks.map(({ light, dark }) => (
                  <tr key={light.id} className="border-b border-line align-top last:border-b-0">
                    <td className="px-4 py-3">
                      <code className="block font-mono text-caption break-all text-ink">
                        {light.foreground}
                      </code>
                      <code className="block font-mono text-caption break-all text-muted">
                        trên {light.background}
                      </code>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink">{light.level}</td>
                    <RatioCell result={light} />
                    <RatioCell result={dark} />
                    <td className="px-4 py-3 text-muted">{light.usage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="chat-lieu" className="scroll-mt-6 py-12">
          <SectionHeading eyebrow="08 · Chất liệu" title="Giấy, washi tape, con dấu & mép xé" />
          <p className="mb-6 max-w-3xl font-sans text-ui text-muted">
            Chất liệu nằm trong <code className="font-mono">src/styles/texture.css</code>: grain
            toàn trang qua <code className="font-mono">body::before</code>, washi tape, con dấu mask
            mực in và mép xé — tất cả SVG data URI nội tuyến ≤ 2KB, không ảnh raster. Màu đọc từ
            token; dark theme giảm <code className="font-mono">--texture-decor-opacity</code> xuống
            0.82, grain tăng nhẹ lên 4.2%.
          </p>
          <div className="grid gap-8 md:grid-cols-3">
            <article className="relative rounded-[var(--radius-md)] border border-line bg-sheet p-6 pt-10 shadow-[var(--shadow-paper)]">
              <span
                className="washi-tape washi-tape--kinako washi-tape--tilt-left absolute -top-2.5 left-8"
                aria-hidden="true"
              />
              <p className="font-sans text-label text-hojicha uppercase">Washi tape</p>
              <h3 className="mt-2 font-heading text-h3 text-ink">Giấy dán ba tông</h3>
              <div className="mt-5 flex flex-wrap items-center gap-5">
                <span
                  className="washi-tape washi-tape--matcha washi-tape--short washi-tape--tilt-right"
                  aria-hidden="true"
                />
                <span
                  className="washi-tape washi-tape--hojicha washi-tape--long washi-tape--slim washi-tape--tilt-left"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-4 font-sans text-caption text-muted">
                72–120px · cao 20–24px · xoay ±4° · opacity 0.68 × decor
              </p>
            </article>

            <article className="flex flex-col gap-4 rounded-[var(--radius-md)] border border-line bg-sheet p-6 shadow-[var(--shadow-paper)]">
              <p className="font-sans text-label text-hojicha uppercase">Con dấu</p>
              <div className="flex flex-wrap items-center gap-4">
                <span className="stamp-ink">Mới</span>
                <span className="stamp-ink stamp-ink--rect stamp-ink--tilt-right">Matcha chọn</span>
              </div>
              <p className="font-sans text-caption text-muted">
                Mực <code className="font-mono">--color-stamp</code>, viền đôi, mask nhiễu in, tối
                đa 1 tem/thẻ. Chữ hiển thị dạng in hoa.
              </p>
            </article>

            <article className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-sheet shadow-[var(--shadow-paper)]">
              <div className="bg-sheet p-6">
                <p className="font-sans text-label text-hojicha uppercase">Mép xé</p>
                <h3 className="mt-2 font-heading text-h3 text-ink">Divider / đáy hero</h3>
              </div>
              <div className="torn-edge" aria-hidden="true" />
              <div className="bg-sunk p-6">
                <p className="font-sans text-caption text-muted">
                  Mask SVG lặp ngang 120px, màu qua <code className="font-mono">--torn-color</code>;
                  không cắt ngang thân bài.
                </p>
              </div>
            </article>
          </div>
          <p className="mt-6 max-w-3xl font-sans text-caption text-muted">
            Quy tắc: mỗi khung hình tối đa 1–2 chi tiết; washi tape luôn{" "}
            <code className="font-mono">aria-hidden=&quot;true&quot;</code>; con dấu mang nghĩa thì
            để chữ đọc được; không phủ grain lên vùng chữ dài ở opacity cao.
          </p>
        </section>

        <section id="nhan-dien" className="scroll-mt-6 py-12">
          <SectionHeading eyebrow="09 · Nhận diện" title="Wordmark, biểu tượng & OG logo" />
          <p className="mb-6 max-w-3xl font-sans text-ui text-muted">
            Asset gốc ở <code className="font-mono">public/brand/</code>, vẽ từ glyph thật (Fraunces
            + Be Vietnam Pro) bằng{" "}
            <code className="font-mono">scripts/export-brand-assets.mjs</code> sau{" "}
            <code className="font-mono">pnpm build</code>. SVG không nhúng raster/URL ngoài, màu
            khớp primitive trong <code className="font-mono">tokens.css</code>; PNG xuất 16/32/180/
            192/512 + maskable + avatar + OG 1200×630.
          </p>
          <div className="grid gap-6 lg:grid-cols-12">
            <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-6 lg:col-span-7">
              <p className="font-sans text-label text-hojicha uppercase">
                Wordmark ngang · bản sáng
              </p>
              <div
                className="mt-4 flex items-center rounded-[var(--radius-sm)] border border-line px-6 py-8"
                style={{ backgroundColor: LIGHT_PAPER }}
              >
                <Image
                  src={BRAND_ASSETS.wordmarkHorizontalLight}
                  alt="Matcha @ News"
                  width={BRAND_DIMENSIONS.wordmarkHorizontal.width}
                  height={BRAND_DIMENSIONS.wordmarkHorizontal.height}
                  unoptimized
                  className="h-auto w-full max-w-[520px]"
                />
              </div>
              <p className="mt-3 font-sans text-caption text-muted">
                Trên nền <code className="font-mono">paper</code> /{" "}
                <code className="font-mono">paper-raised</code>; bề ngang tối thiểu 140px.
              </p>
            </article>

            <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-6 lg:col-span-5">
              <p className="font-sans text-label text-hojicha uppercase">
                Wordmark ngang · bản tối
              </p>
              <div
                className="mt-4 flex items-center rounded-[var(--radius-sm)] border border-line px-5 py-6"
                style={{ backgroundColor: DARK_PAPER }}
              >
                <Image
                  src={BRAND_ASSETS.wordmarkHorizontalDark}
                  alt="Matcha @ News — bản cho nền tối"
                  width={BRAND_DIMENSIONS.wordmarkHorizontal.width}
                  height={BRAND_DIMENSIONS.wordmarkHorizontal.height}
                  unoptimized
                  className="h-auto w-full"
                />
              </div>
              <p className="mt-3 font-sans text-caption text-muted">
                Trên Quán đêm / <code className="font-mono">matcha-900</code>: toàn bộ mực giấy.
              </p>
            </article>

            <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-6 lg:col-span-4">
              <p className="font-sans text-label text-hojicha uppercase">Mark & favicon 16/32</p>
              <div className="mt-4 flex flex-wrap items-end gap-5">
                <Image
                  src={BRAND_ASSETS.mark}
                  alt="Biểu tượng Matcha @ News"
                  width={96}
                  height={96}
                  unoptimized
                />
                <div className="flex items-end gap-3">
                  <Image src={BRAND_ASSETS.favicon32} alt="Favicon 32px" width={32} height={32} />
                  <Image src={BRAND_ASSETS.favicon16} alt="Favicon 16px" width={16} height={16} />
                </div>
              </div>
              <p className="mt-4 font-sans text-caption text-muted">
                Con dấu <code className="font-mono">@</code> + mầm lá trên{" "}
                <code className="font-mono">matcha-700</code>, bo góc 112/512 (~22%).
              </p>
            </article>

            <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-6 lg:col-span-4">
              <p className="font-sans text-label text-hojicha uppercase">
                App icon 192/512 + maskable
              </p>
              <div className="mt-4 flex flex-wrap items-end gap-5">
                <Image
                  src={BRAND_ASSETS.appIcon512}
                  alt="App icon Matcha @ News — mặt Matchi"
                  width={112}
                  height={112}
                />
                <Image
                  src={BRAND_ASSETS.appIconMaskable512}
                  alt="App icon maskable 512px"
                  width={80}
                  height={80}
                />
              </div>
              <p className="mt-4 font-sans text-caption text-muted">
                Apple touch 180px dùng nền bo góc; maskable nền tràn viền, nội dung trong vùng an
                toàn.
              </p>
            </article>

            <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-6 lg:col-span-4">
              <p className="font-sans text-label text-hojicha uppercase">Wordmark dọc · sáng/tối</p>
              <div className="mt-4 flex gap-4">
                <div
                  className="flex-1 rounded-[var(--radius-sm)] border border-line p-3"
                  style={{ backgroundColor: LIGHT_PAPER }}
                >
                  <Image
                    src={BRAND_ASSETS.wordmarkVerticalLight}
                    alt="Matcha @ News — wordmark dọc bản sáng"
                    width={BRAND_DIMENSIONS.wordmarkVertical.width}
                    height={BRAND_DIMENSIONS.wordmarkVertical.height}
                    unoptimized
                    className="h-auto w-full"
                  />
                </div>
                <div
                  className="flex-1 rounded-[var(--radius-sm)] border border-line p-3"
                  style={{ backgroundColor: DARK_PAPER }}
                >
                  <Image
                    src={BRAND_ASSETS.wordmarkVerticalDark}
                    alt="Matcha @ News — wordmark dọc bản tối"
                    width={BRAND_DIMENSIONS.wordmarkVertical.width}
                    height={BRAND_DIMENSIONS.wordmarkVertical.height}
                    unoptimized
                    className="h-auto w-full"
                  />
                </div>
              </div>
              <p className="mt-4 font-sans text-caption text-muted">
                Kẹp giữa hai đường kẻ mảnh — dùng cho tem, footer, ấn phẩm.
              </p>
            </article>

            <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-6 lg:col-span-8">
              <p className="font-sans text-label text-hojicha uppercase">
                OG logo 1200×630 & avatar social
              </p>
              <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
                <Image
                  src={BRAND_ASSETS.ogLogo}
                  alt="Matcha @ News — Tin tức ủ chậm. Góc nhìn chín kỹ."
                  width={BRAND_DIMENSIONS.ogLogo.width}
                  height={BRAND_DIMENSIONS.ogLogo.height}
                  className="h-auto w-full max-w-[420px] rounded-[var(--radius-sm)] border border-line"
                />
                <div className="shrink-0">
                  <Image
                    src={BRAND_ASSETS.socialAvatar512}
                    alt="Ảnh đại diện social Matcha @ News"
                    width={112}
                    height={112}
                    className="rounded-full border border-line"
                  />
                  <p className="mt-2 max-w-[120px] font-sans text-caption text-muted">
                    Avatar social 512px
                  </p>
                </div>
              </div>
              <p className="mt-4 font-sans text-caption text-muted">
                Ảnh OG tĩnh 32KB (&lt; 300KB), fallback cho tới khi có OG động P2-11;{" "}
                <code className="font-mono">layout.tsx</code> đã trỏ mặc định icons + OG/Twitter.
              </p>
            </article>
          </div>
        </section>

        <section id="matchi" className="scroll-mt-6 py-12">
          <SectionHeading
            eyebrow="10 · Matchi"
            title="Hồ sơ linh vật: pose gốc, 8 biểu cảm, 6 scene & spot"
          />
          <p className="mb-6 max-w-3xl font-sans text-ui text-muted">
            Bộ SVG gốc trong <code className="font-mono">public/mascot/</code>, sinh bởi{" "}
            <code className="font-mono">scripts/build-mascot-assets.mjs</code> (PNG mặt Matchi
            512/1024 bằng sharp). Màu chỉ từ primitive trong{" "}
            <code className="font-mono">tokens.css</code>; không nhúng raster, chữ hay URL ngoài.
            Matchi chỉ xuất hiện ở hero, empty state, 404/500, newsletter, lỗi mạng và footer —
            không bao giờ trong thân bài.
          </p>

          <div className="grid gap-6 lg:grid-cols-12">
            <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-6 lg:col-span-8">
              <p className="font-sans text-label text-hojicha uppercase">
                Tờ đặc tả — pose gốc, tỷ lệ, bảng màu & nét
              </p>
              <div
                className="mt-4 overflow-hidden rounded-[var(--radius-sm)] border border-line p-2"
                style={{ backgroundColor: LIGHT_PAPER }}
              >
                <Image
                  src={MASCOT_ASSETS.characterSheet}
                  alt="Tờ đặc tả Matchi — pose gốc, bảng màu, độ đậm nét và tỷ lệ"
                  width={MASCOT_DIMENSIONS.characterSheet.width}
                  height={MASCOT_DIMENSIONS.characterSheet.height}
                  unoptimized
                  className="h-auto w-full"
                />
              </div>
              <p className="mt-3 font-sans text-caption text-muted">
                Thân mochi <code className="font-mono">matcha-300</code> (sáng{" "}
                <code className="font-mono">matcha-200</code>, tối{" "}
                <code className="font-mono">matcha-500</code>), mầm trà{" "}
                <code className="font-mono">matcha-700</code>, tạp dề{" "}
                <code className="font-mono">paper-raised</code> thêu{" "}
                <code className="font-mono">@</code> màu{" "}
                <code className="font-mono">persimmon-600</code>.
              </p>
            </article>

            <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-6 lg:col-span-4">
              <p className="font-sans text-label text-hojicha uppercase">Luật sử dụng</p>
              <ul className="mt-4 space-y-3">
                {MASCOT_RULES.map((rule) => (
                  <li key={rule.title} className="font-sans text-caption text-muted">
                    <span className="block font-semibold text-ink">{rule.title}</span>
                    {rule.detail}
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex items-end gap-4 border-t border-line pt-4">
                <Image
                  src={MASCOT_ASSETS.face}
                  alt="Mặt Matchi — biểu cảm tò mò mặc định"
                  width={MASCOT_DIMENSIONS.face.width}
                  height={MASCOT_DIMENSIONS.face.height}
                  unoptimized
                  className="h-auto w-20"
                />
                <div>
                  <Image
                    src={MASCOT_ASSETS.face512}
                    alt="Mặt Matchi PNG 512px"
                    width={MASCOT_DIMENSIONS.face512.width}
                    height={MASCOT_DIMENSIONS.face512.height}
                    className="h-auto w-14 rounded-full border border-line"
                  />
                  <p className="mt-1 font-sans text-caption text-muted">SVG 256 · PNG 512/1024</p>
                </div>
              </div>
            </article>
          </div>

          <h3 className="mt-10 font-heading text-h3 text-ink">8 biểu cảm</h3>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {MASCOT_EXPRESSIONS.map((expression) => (
              <article
                key={expression.id}
                className="rounded-[var(--radius-md)] border border-line bg-sheet p-4"
              >
                <div
                  className="flex aspect-[4/5] items-center justify-center rounded-[var(--radius-sm)] border border-line p-2"
                  style={{ backgroundColor: LIGHT_PAPER }}
                >
                  <Image
                    src={expression.src}
                    alt={expression.alt}
                    width={MASCOT_DIMENSIONS.expression.width}
                    height={MASCOT_DIMENSIONS.expression.height}
                    unoptimized
                    className="h-auto max-h-full w-auto max-w-full"
                  />
                </div>
                <p className="mt-3 font-sans text-label text-ink">{expression.name}</p>
                <p className="mt-1 font-sans text-caption text-muted">{expression.usage}</p>
              </article>
            ))}
          </div>

          <h3 className="mt-10 font-heading text-h3 text-ink">6 scene</h3>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {MASCOT_SCENES.map((scene) => (
              <article
                key={scene.id}
                className="rounded-[var(--radius-md)] border border-line bg-sheet p-4"
              >
                <div
                  className="overflow-hidden rounded-[var(--radius-sm)] border border-line"
                  style={{ backgroundColor: LIGHT_PAPER }}
                >
                  <Image
                    src={scene.src}
                    alt={scene.alt}
                    width={MASCOT_DIMENSIONS.scene.width}
                    height={MASCOT_DIMENSIONS.scene.height}
                    unoptimized
                    className="h-auto w-full"
                  />
                </div>
                <p className="mt-3 font-sans text-label text-ink">
                  {scene.name} · <code className="font-mono">{scene.id}</code>
                </p>
                <p className="mt-1 font-sans text-caption text-muted">{scene.usage}</p>
              </article>
            ))}
          </div>

          <h3 className="mt-10 font-heading text-h3 text-ink">Spot nhỏ</h3>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {MASCOT_SPOTS.map((spot) => (
              <article
                key={spot.id}
                className="rounded-[var(--radius-md)] border border-line bg-sheet p-4"
              >
                <div
                  className="flex h-28 items-center justify-center rounded-[var(--radius-sm)] border border-line p-2"
                  style={{ backgroundColor: LIGHT_PAPER }}
                >
                  <Image
                    src={spot.src}
                    alt={spot.alt}
                    width={spot.width}
                    height={spot.height}
                    unoptimized
                    className="h-auto max-h-full w-auto max-w-full"
                  />
                </div>
                <p className="mt-3 font-sans text-label text-ink">{spot.name}</p>
                <p className="mt-1 font-sans text-caption text-muted">
                  {spot.usage} · {spot.width}px
                </p>
              </article>
            ))}
          </div>
        </section>

        <section id="giao-dien" className="scroll-mt-6 py-12">
          <SectionHeading
            eyebrow="11 · Giao diện"
            title="Core UI kit — trạng thái, bàn phím & chất liệu"
          />
          <p className="mb-6 max-w-3xl font-sans text-ui text-muted">
            Thư viện trong <code className="font-mono">src/components/ui/</code> dựng trên{" "}
            <code className="font-mono">radix-ui</code> cho các thành phần tương tác (Dialog, Sheet,
            Dropdown, Tabs, Toast, Tooltip, Checkbox, Radio) và chỉ dùng token ngữ nghĩa. Mọi trạng
            thái default/hover/active/focus/disabled/error/loading đều có mẫu bên dưới; chuyển động
            tắt theo <code className="font-mono">prefers-reduced-motion</code>.
          </p>
          <UiKitShowcase />
        </section>

        <section id="bien-tap" className="scroll-mt-6 py-12">
          <SectionHeading
            eyebrow="12 · Biên tập"
            title="Editorial components — khung trang tạp chí"
          />
          <p className="mb-8 max-w-3xl font-sans text-ui text-muted">
            Bộ khung biên tập trong <code className="font-mono">src/components/editorial/</code> gồm
            Masthead, Footer, ArticleCard (Feature / Sheet / Clipping / Note / Rank), TrendingList,
            SectionHeading, Breadcrumb, TOC, NewsletterForm và SearchDialog. Tất cả chỉ dùng token
            ngữ nghĩa, tôn trọng <code className="font-mono">prefers-reduced-motion</code>, đạt bàn
            phím + WCAG AA; dữ liệu bên dưới là mẫu để thử giao diện, không phải bài viết thật.
          </p>
          <EditorialShowcase />
        </section>

        <section id="minh-hoa" className="scroll-mt-6 py-12">
          <SectionHeading
            eyebrow="13 · Minh hoạ"
            title="Illustration kit — 5 trụ cột, cover, spot & pattern"
          />
          <p className="mb-8 max-w-3xl font-sans text-ui text-muted">
            Bộ minh hoạ paper-cut trong <code className="font-mono">public/illustrations/</code> do{" "}
            <code className="font-mono">scripts/build-illustration-assets.mjs</code> sinh lại bằng{" "}
            <code className="font-mono">pnpm illustrations:build</code>: 5 cover 1600×900 kèm PNG OG
            1200×630, 5 spot 320×320 và 5 hoạ tiết nền 160×160. Toàn bộ là tác phẩm gốc, màu chỉ lấy
            từ primitive trong <code className="font-mono">tokens.css</code>.
          </p>
          <IllustrationShowcase />
        </section>

        <section id="chuyen-dong" className="scroll-mt-6 py-12">
          <SectionHeading eyebrow="14 · Chuyển động" title="Motion tokens & reduced motion" />
          <p className="mb-8 max-w-3xl font-sans text-ui text-muted">
            Mọi thời lượng và đường cong easing nằm trong{" "}
            <code className="font-mono">src/styles/tokens.css</code>; component chỉ tham chiếu{" "}
            <code className="font-mono">--duration-*</code> /{" "}
            <code className="font-mono">--ease-*</code>. Chuyển động ngắn (120–200ms) cho hover,
            focus, dialog, toast; 320ms cho sheet/accordion; chu kỳ ambient 7s chỉ cho chi tiết
            trang trí như hơi trà. Không parallax, không carousel tự chạy, không video nền. Mọi hiệu
            ứng tắt khi <code className="font-mono">prefers-reduced-motion: reduce</code>.
          </p>
          <MotionShowcase />
        </section>

        <section id="qa" className="scroll-mt-6 py-12">
          <SectionHeading eyebrow="15 · QA" title="Checklist thiết kế & kiểm chứng tự động" />
          <p className="mb-8 max-w-3xl font-sans text-ui text-muted">
            Checklist 12 mục đối chiếu <code className="font-mono">docs/02-DESIGN-SYSTEM.md</code>{" "}
            §13, gắn nhãn mục nào đã có bằng chứng tự động trong{" "}
            <code className="font-mono">pnpm check</code> và{" "}
            <code className="font-mono">pnpm audit:a11y</code>; mục thủ công phải được duyệt trên
            trình duyệt thật trước khi ký Gate 1.
          </p>
          <QaShowcase />
        </section>

        <nav aria-label="Mục lục /lab" className="border-t border-line py-8">
          <p className="font-sans text-label text-hojicha uppercase">Mục lục nhanh</p>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 font-sans text-caption">
            {LAB_SECTIONS.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="text-muted underline decoration-[var(--color-border)] underline-offset-4 hover:text-ink"
                >
                  {section.eyebrow.replace(" · ", " ")}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <footer className="border-t border-line pt-6 font-sans text-caption text-muted">
          /lab — noindex, nofollow. Nguồn: <code className="font-mono">src/styles/tokens.css</code>{" "}
          · <code className="font-mono">src/app/globals.css</code> ·{" "}
          <code className="font-mono">src/lib/token-contrast.ts</code>
        </footer>
      </div>
    </main>
  );
}
