/**
 * Danh mục token để hiển thị trong /lab (styleguide) và dùng cho test sau này.
 * Màu thật nằm trong src/styles/tokens.css; đây chỉ là metadata + nhãn hiển thị.
 */

export interface PrimitiveToken {
  cssVar: string;
  hex: string;
  role: string;
  textSafe: boolean;
}

export const LIGHT_PRIMITIVES: readonly PrimitiveToken[] = [
  { cssVar: "--paper", hex: "#F7F2E7", role: "Nền chính (giấy washi ấm)", textSafe: false },
  { cssVar: "--paper-raised", hex: "#FCF8EF", role: "Mặt giấy nổi (card, sheet)", textSafe: false },
  { cssVar: "--paper-sunk", hex: "#EEE7D7", role: "Vùng chìm, nền phụ", textSafe: false },
  { cssVar: "--ink", hex: "#1F2A22", role: "Chữ chính, đường viền đậm", textSafe: true },
  { cssVar: "--ink-muted", hex: "#536257", role: "Chữ phụ, meta, caption", textSafe: true },
  {
    cssVar: "--matcha-900",
    hex: "#243B2B",
    role: "Nền đậm, code block, hover primary",
    textSafe: true,
  },
  {
    cssVar: "--matcha-700",
    hex: "#36573F",
    role: "Accent chính, nút primary, link",
    textSafe: true,
  },
  {
    cssVar: "--matcha-600",
    hex: "#4E7452",
    role: "Accent phụ, success, chữ nhấn ≥ 16px",
    textSafe: true,
  },
  {
    cssVar: "--matcha-500",
    hex: "#6F9461",
    role: "Chỉ trang trí: chart, viền, minh hoạ",
    textSafe: false,
  },
  { cssVar: "--matcha-300", hex: "#A9C293", role: "Minh hoạ, nền nhãn nhạt", textSafe: false },
  { cssVar: "--matcha-200", hex: "#C9D9B7", role: "Focus halo, nền nhấn nhạt", textSafe: false },
  { cssVar: "--matcha-100", hex: "#E4EDD7", role: "Nền callout/tag nhạt", textSafe: false },
  { cssVar: "--hojicha-600", hex: "#8A5A3C", role: "Accent nâu trà rang", textSafe: true },
  { cssVar: "--hojicha-300", hex: "#D8B48F", role: "Tape, minh hoạ, viền", textSafe: false },
  { cssVar: "--kinako-200", hex: "#EFE0C2", role: "Giấy note, tape vàng kem", textSafe: false },
  { cssVar: "--persimmon-600", hex: "#B14A38", role: "Con dấu, nhấn đỏ son, lỗi", textSafe: true },
  { cssVar: "--line", hex: "rgba(31, 42, 34, 0.14)", role: "Viền mảnh 1px", textSafe: false },
];

export const DARK_PRIMITIVES: readonly PrimitiveToken[] = [
  { cssVar: "--paper", hex: "#15201A", role: "Nền chính xanh rêu tối", textSafe: false },
  { cssVar: "--paper-raised", hex: "#1C2A22", role: "Mặt giấy nổi", textSafe: false },
  { cssVar: "--paper-sunk", hex: "#101813", role: "Vùng chìm", textSafe: false },
  { cssVar: "--ink", hex: "#F0E9D8", role: "Chữ chính (kem ấm)", textSafe: true },
  { cssVar: "--ink-muted", hex: "#B7C2B2", role: "Chữ phụ", textSafe: true },
  { cssVar: "--matcha-300", hex: "#A9C293", role: "Accent chính trên nền tối", textSafe: true },
  { cssVar: "--matcha-400", hex: "#8FB07B", role: "Accent phụ", textSafe: true },
  { cssVar: "--hojicha-300", hex: "#D8B48F", role: "Accent nâu trà", textSafe: true },
  { cssVar: "--persimmon-300", hex: "#E58A77", role: "Con dấu, lỗi trên nền tối", textSafe: true },
  { cssVar: "--line-dark", hex: "rgba(240, 233, 216, 0.16)", role: "Viền mảnh", textSafe: false },
];

export interface SemanticToken {
  cssVar: string;
  light: string;
  dark: string;
  role: string;
}

export const SEMANTIC_TOKENS: readonly SemanticToken[] = [
  { cssVar: "--color-bg", light: "var(--paper)", dark: "var(--paper)", role: "Nền trang" },
  {
    cssVar: "--color-surface",
    light: "var(--paper-raised)",
    dark: "var(--paper-raised)",
    role: "Mặt giấy nổi",
  },
  {
    cssVar: "--color-surface-muted",
    light: "var(--paper-sunk)",
    dark: "var(--paper-sunk)",
    role: "Vùng chìm",
  },
  { cssVar: "--color-text", light: "var(--ink)", dark: "var(--ink)", role: "Chữ chính" },
  {
    cssVar: "--color-text-muted",
    light: "var(--ink-muted)",
    dark: "var(--ink-muted)",
    role: "Chữ phụ",
  },
  {
    cssVar: "--color-accent",
    light: "var(--matcha-700)",
    dark: "var(--matcha-300)",
    role: "Accent chính",
  },
  {
    cssVar: "--color-accent-hover",
    light: "var(--matcha-900)",
    dark: "var(--matcha-200)",
    role: "Accent hover",
  },
  {
    cssVar: "--color-on-accent",
    light: "var(--paper)",
    dark: "var(--paper)",
    role: "Chữ trên accent",
  },
  {
    cssVar: "--color-accent-soft",
    light: "var(--matcha-100)",
    dark: "var(--matcha-900)",
    role: "Accent nhạt",
  },
  {
    cssVar: "--color-secondary",
    light: "var(--hojicha-600)",
    dark: "var(--hojicha-300)",
    role: "Accent phụ (hojicha)",
  },
  {
    cssVar: "--color-stamp",
    light: "var(--persimmon-600)",
    dark: "var(--persimmon-300)",
    role: "Con dấu / nhấn",
  },
  { cssVar: "--color-border", light: "var(--line)", dark: "var(--line-dark)", role: "Viền" },
  {
    cssVar: "--color-focus",
    light: "var(--persimmon-600)",
    dark: "var(--ink)",
    role: "Focus ring",
  },
  {
    cssVar: "--color-focus-halo",
    light: "var(--matcha-200)",
    dark: "rgba(169, 194, 147, 0.35)",
    role: "Quầng focus",
  },
  {
    cssVar: "--color-success",
    light: "var(--matcha-600)",
    dark: "var(--matcha-300)",
    role: "Thành công",
  },
  {
    cssVar: "--color-danger",
    light: "var(--persimmon-600)",
    dark: "var(--persimmon-300)",
    role: "Lỗi / nguy hiểm",
  },
];

export interface TypeSpecimen {
  token: string;
  className: string;
  font: string;
  sample: string;
  usage: string;
}

export const TYPE_SPECIMENS: readonly TypeSpecimen[] = [
  {
    token: "display-xl",
    className: "font-heading text-display-xl",
    font: "Fraunces 600",
    sample: "Tin tức ủ chậm",
    usage: "Hero trang chủ",
  },
  {
    token: "display-lg",
    className: "font-heading text-display-lg",
    font: "Fraunces 600",
    sample: "Góc nhìn chín kỹ",
    usage: "Feature, tiêu đề section lớn",
  },
  {
    token: "h1",
    className: "font-heading text-h1",
    font: "Fraunces 600",
    sample: "Vì sao matcha lên ngôi mùa hè 2026",
    usage: "Tiêu đề bài viết",
  },
  {
    token: "h2",
    className: "font-heading text-h2",
    font: "Fraunces 600",
    sample: "Một chén trà, ba câu chuyện",
    usage: "Heading section, H2 trong bài",
  },
  {
    token: "h3",
    className: "font-heading text-h3",
    font: "Fraunces 600",
    sample: "Chuyện bên lề trang giấy",
    usage: "Card title, H3 trong bài",
  },
  {
    token: "h4",
    className: "font-sans text-h4",
    font: "Be Vietnam Pro 600",
    sample: "NHÃN NHÓM NỘI DUNG",
    usage: "Nhãn nhóm, tiêu đề phụ nhỏ",
  },
  {
    token: "dek",
    className: "font-prose text-dek",
    font: "Newsreader 400",
    sample: "Một đoạn mở đầu chậm rãi, đủ dịu để mời bạn ngồi lại thêm vài phút.",
    usage: "Đoạn mở đầu, mô tả dưới H1",
  },
  {
    token: "body-lg",
    className: "font-prose text-body-lg",
    font: "Newsreader 400",
    sample:
      "Thân bài dài: chữ Việt có dấu vẫn thở đều, khoảng dòng rộng khiến mắt không mỏi khi đọc trên điện thoại hay trang giấy.",
    usage: "Thân bài",
  },
  {
    token: "body",
    className: "font-prose text-body",
    font: "Newsreader 400",
    sample: "Đoạn văn phụ, cỡ nhỏ hơn cho màn hình hẹp và các đoạn chú giải.",
    usage: "Đoạn văn phụ, mobile body",
  },
  {
    token: "ui",
    className: "font-sans text-ui",
    font: "Be Vietnam Pro 400–600",
    sample: "Trang chủ · Chủ đề · Tìm kiếm · Bản tin — nút và biểu mẫu.",
    usage: "Nav, nút, form, meta",
  },
  {
    token: "label",
    className: "font-sans text-label uppercase",
    font: "Be Vietnam Pro 600–700",
    sample: "Thời cuộc · Công nghệ",
    usage: "Nhãn category, stamp, meta nhỏ",
  },
  {
    token: "caption",
    className: "font-sans text-caption",
    font: "Be Vietnam Pro 400",
    sample: "Ảnh minh hoạ tự tạo · 5 phút đọc · 21/12/2026",
    usage: "Chú thích ảnh, credit, ngày đọc",
  },
  {
    token: "quote",
    className: "font-heading text-quote",
    font: "Fraunces 500",
    sample: "“Tin tức ủ chậm, góc nhìn chín kỹ.”",
    usage: "Pull quote",
  },
];

/** Bộ chữ kiểm tra font tiếng Việt cho /lab và test (đủ chữ hoa/thường + 5 thanh). */
export const VIETNAMESE_ALPHABET_UPPERCASE =
  "A Ă Â B C D Đ E Ê G H I K L M N O Ô Ơ P Q R S T U Ư V X Y";
export const VIETNAMESE_ALPHABET_LOWERCASE =
  "a ă â b c d đ e ê g h i k l m n o ô ơ p q r s t u ư v x y";

export const VIETNAMESE_TONES_UPPERCASE = [
  "Á À Ả Ã Ạ",
  "Ắ Ằ Ẳ Ẵ Ặ",
  "Ấ Ầ Ẩ Ẫ Ậ",
  "É È Ẻ Ẽ Ẹ",
  "Ế Ề Ể Ễ Ệ",
  "Í Ì Ỉ Ĩ Ị",
  "Ó Ò Ỏ Õ Ọ",
  "Ố Ồ Ổ Ỗ Ộ",
  "Ớ Ờ Ở Ỡ Ợ",
  "Ú Ù Ủ Ũ Ụ",
  "Ứ Ừ Ử Ữ Ự",
  "Ý Ỳ Ỷ Ỹ Ỵ",
].join(" ");

export const VIETNAMESE_TONES_LOWERCASE = [
  "á à ả ã ạ",
  "ắ ằ ẳ ẵ ặ",
  "ấ ầ ẩ ẫ ậ",
  "é è ẻ ẽ ẹ",
  "ế ề ể ễ ệ",
  "í ì ỉ ĩ ị",
  "ó ò ỏ õ ọ",
  "ố ồ ổ ỗ ộ",
  "ớ ờ ở ỡ ợ",
  "ú ù ủ ũ ụ",
  "ứ ừ ử ữ ự",
  "ý ỳ ỷ ỹ ỵ",
].join(" ");

/** Alias giữ tương thích: toàn bộ nguyên âm mang thanh điệu (hoa + thường). */
export const VIETNAMESE_DIACRITICS = `${VIETNAMESE_TONES_UPPERCASE} ${VIETNAMESE_TONES_LOWERCASE}`;

export interface MotionToken {
  cssVar: string;
  value: string;
  role: string;
}

/** Danh mục token chuyển động cho /lab mục 14; giá trị khớp tokens.css (test đối chiếu). */
export const MOTION_TOKENS: readonly MotionToken[] = [
  { cssVar: "--duration-fast", value: "120ms", role: "Hover, focus, gạch chân, đổi màu" },
  { cssVar: "--duration-base", value: "200ms", role: "Dialog, dropdown, toast, nhấc thẻ" },
  { cssVar: "--duration-slow", value: "320ms", role: "Sheet, accordion, fade-trượt nhẹ" },
  {
    cssVar: "--duration-ambient",
    value: "7000ms",
    role: "Chu kỳ ambient: hơi trà, mầm trà, chớp mắt (tắt khi reduced-motion)",
  },
  {
    cssVar: "--ease-standard",
    value: "cubic-bezier(0.2, 0, 0, 1)",
    role: "Vào màn hình, hover, đổi trạng thái nhanh",
  },
  {
    cssVar: "--ease-gentle",
    value: "cubic-bezier(0.3, 0.7, 0.2, 1)",
    role: "Nhấc thẻ, mở dialog, chuyển cảnh mềm",
  },
];
