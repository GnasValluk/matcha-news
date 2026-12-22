/**
 * Metadata cho /lab (P1-09): mục lục 15 mục và checklist QA thiết kế.
 * Nội dung hiển thị lấy từ đây để test đối chiếu với trang và tài liệu.
 */

export interface LabSection {
  id: string;
  eyebrow: string;
  title: string;
}

export const LAB_SECTIONS: readonly LabSection[] = [
  { id: "mau-light", eyebrow: "01 · Màu", title: "Primitive — Trang giấy (light)" },
  { id: "mau-dark", eyebrow: "02 · Màu", title: "Primitive — Quán đêm (dark)" },
  {
    id: "mau-ngu-nghia",
    eyebrow: "03 · Màu",
    title: "Token ngữ nghĩa (component chỉ dùng nhóm này)",
  },
  { id: "chu-vai-tro", eyebrow: "04 · Chữ", title: "Ba vai trò font" },
  { id: "chu-thang", eyebrow: "05 · Chữ", title: "Thang chữ fluid" },
  { id: "be-mat", eyebrow: "06 · Bề mặt", title: "Tờ giấy, nút và focus" },
  { id: "tuong-phan", eyebrow: "07 · Tiếp cận", title: "Kiểm tra tương phản (tự động)" },
  { id: "chat-lieu", eyebrow: "08 · Chất liệu", title: "Giấy, washi tape, con dấu & mép xé" },
  { id: "nhan-dien", eyebrow: "09 · Nhận diện", title: "Wordmark, biểu tượng & OG logo" },
  {
    id: "matchi",
    eyebrow: "10 · Matchi",
    title: "Hồ sơ linh vật: pose gốc, 8 biểu cảm, 6 scene & spot",
  },
  {
    id: "giao-dien",
    eyebrow: "11 · Giao diện",
    title: "Core UI kit — trạng thái, bàn phím & chất liệu",
  },
  {
    id: "bien-tap",
    eyebrow: "12 · Biên tập",
    title: "Editorial components — khung trang tạp chí",
  },
  {
    id: "minh-hoa",
    eyebrow: "13 · Minh hoạ",
    title: "Illustration kit — 5 trụ cột, cover, spot & pattern",
  },
  { id: "chuyen-dong", eyebrow: "14 · Chuyển động", title: "Motion tokens & reduced motion" },
  { id: "qa", eyebrow: "15 · QA", title: "Checklist thiết kế & kiểm chứng tự động" },
];

export type QaMode = "auto" | "manual" | "hybrid";

export interface QaChecklistItem {
  id: string;
  title: string;
  mode: QaMode;
  evidence: string;
}

/** 12 mục checklist QA thiết kế (docs/02-DESIGN-SYSTEM.md §13) + bằng chứng tự động. */
export const QA_CHECKLIST: readonly QaChecklistItem[] = [
  {
    id: "tokens",
    title: "Chỉ dùng token — không hard-code hex, font, shadow, duration",
    mode: "auto",
    evidence:
      "Test quét mã nguồn component (editorial, ui-kit, mascot, illustrations, brand) + pnpm lint.",
  },
  {
    id: "vietnamese",
    title: "Tiếng Việt có dấu trọn vẹn ở mọi cỡ, không bị cắt dấu",
    mode: "auto",
    evidence: "tests/unit/typography.test.ts + bộ kiểm tra chữ hoa/thường và 5 thanh ở mục 04–05.",
  },
  {
    id: "contrast",
    title: "Contrast AA cho mọi trạng thái (hover, focus, disabled, error, dark mode)",
    mode: "auto",
    evidence:
      "tests/unit/token-contrast.test.ts đọc trực tiếp tokens.css; axe trong jsdom không đo màu nên không thay thế bước này.",
  },
  {
    id: "responsive",
    title: "320 / 360 / 768 / 1024 / 1440px không vỡ layout, không cuộn ngang",
    mode: "manual",
    evidence:
      "QA trình duyệt thật ở 360/768/1440px (chưa tự động hoá — Playwright/axe trình duyệt ở Phase 5).",
  },
  {
    id: "dark-mode",
    title: "Dark mode không nháy trắng, ảnh/minh hoạ vẫn rõ, contrast đạt",
    mode: "hybrid",
    evidence:
      "Token contrast chạy tự động cho cả hai theme; kiểm tra ảnh/minh hoạ và nháy trắng thủ công.",
  },
  {
    id: "keyboard",
    title: "Bàn phím đi hết chức năng; focus ring rõ; Esc đóng dialog; skip link",
    mode: "hybrid",
    evidence:
      "Radix primitives + test markup/aria (ui-kit, editorial); kiểm tra Tab/Esc/focus thật trên trình duyệt ở Phase 5.",
  },
  {
    id: "reduced-motion",
    title: "prefers-reduced-motion tắt ambient/motion không cần thiết",
    mode: "auto",
    evidence:
      "src/styles/base.css tắt animation/transition toàn cục; src/styles/lab.css + ui/editorial.css có media query riêng; test trong tests/unit/lab-qa.test.ts.",
  },
  {
    id: "decor",
    title: "Tối đa 1–2 chi tiết trang trí/khung hình; không lặp tape/stamp vô tội vạ",
    mode: "manual",
    evidence: "Duyệt art direction trên /lab và trang public; luật ghi trong docs/02 §1, §8, §9.",
  },
  {
    id: "mascot",
    title: "Matchi đúng vùng sử dụng, không che chữ, alt/aria đúng",
    mode: "hybrid",
    evidence: "tests/unit/mascot.test.ts khoá MASCOT_RULES; kiểm tra vị trí/che chữ thủ công.",
  },
  {
    id: "images",
    title: "Ảnh có kích thước, tỷ lệ, alt, credit; không layout shift",
    mode: "hybrid",
    evidence:
      "tests/unit/brand.test.ts, illustrations.test.ts, editorial.test.tsx kiểm tra kích thước/alt; CLS đo ở Lighthouse Phase 2.",
  },
  {
    id: "content",
    title: "Không có chữ mẫu kiểu Lorem ipsum; nội dung tiếng Việt tự nhiên",
    mode: "manual",
    evidence:
      "Duyệt biên tập; dữ liệu trong /lab được ghi chú rõ là mẫu, không phải bài viết thật.",
  },
  {
    id: "states",
    title: "Trạng thái rỗng/lỗi/loading đều có thiết kế (không màn hình trắng)",
    mode: "hybrid",
    evidence:
      "Demo ở /lab mục 11–12 + test SSR state (ui-kit, editorial); rà soát thị giác thủ công.",
  },
];
