import type { SearchSuggestionGroup } from "@/components/editorial/search-dialog";
import type { TrendingEditorialPick, TrendingItem, TrendingRange } from "@/components/editorial/trending-list";
import type { TocEntry } from "@/lib/editor/types";

/** Dữ liệu mẫu chỉ để trưng bày giao diện trong /lab — không phải bài viết thật. */
export const DEMO_DATE = "2026-12-22T03:11:40Z";

export const DEMO_COVER = {
  src: "/mascot/matchi-character-sheet.svg",
  alt: "Tờ đặc tả linh vật Matchi (ảnh minh hoạ giao diện)",
  credit: "Matcha @ News · ảnh mẫu",
} as const;

export const DEMO_SEARCH_TRENDING = [
  {
    title: "Công nghệ",
    href: "/chu-de/cong-nghe",
    hint: "Công nghệ đặt trong đời sống con người.",
  },
  {
    title: "Văn hoá – Nghệ thuật",
    href: "/chu-de/van-hoa-nghe-thuat",
    hint: "Chiều sâu cảm xúc, thẩm mỹ và góc nhìn bản địa.",
  },
  {
    title: "Đời sống",
    href: "/chu-de/doi-song",
    hint: "Những điều nhỏ làm một ngày dễ sống hơn.",
  },
] as const;

export const DEMO_SEARCH_GROUPS: readonly SearchSuggestionGroup[] = [
  {
    label: "Bài mẫu",
    items: [
      {
        title: "Bài mẫu · Vì sao tòa soạn chọn ủ tin chậm?",
        href: "/bai-viet/bai-mau-u-cham",
        hint: "Góc nhìn · 7 phút đọc",
      },
      {
        title: "Bài mẫu · Một chén trà và ba câu chuyện nghề",
        href: "/bai-viet/bai-mau-chen-tra",
        hint: "Đời sống · 5 phút đọc",
      },
      {
        title: "Bài mẫu · Trí tuệ nhân tạo trong phòng biên tập",
        href: "/bai-viet/bai-mau-ai-bien-tap",
        hint: "Công nghệ · 9 phút đọc",
      },
    ],
  },
  {
    label: "Chủ đề",
    items: [
      {
        title: "Công nghệ",
        href: "/chu-de/cong-nghe",
        hint: "Chuyên mục",
      },
      {
        title: "Xu hướng",
        href: "/xu-huong",
        hint: "Trang tổng hợp",
      },
    ],
  },
];

export const DEMO_TRENDING_RANGES: Record<TrendingRange, readonly TrendingItem[]> = {
  "24h": [
    {
      id: "demo-1",
      title: "Bài mẫu · Vì sao tòa soạn chọn ủ tin chậm?",
      href: "/bai-viet/bai-mau-u-cham",
      category: "Góc nhìn",
      categoryHref: "/chu-de/goc-nhin",
      author: "Ban Biên tập",
      publishedAt: DEMO_DATE,
      readingMinutes: 7,
      delta: 2,
    },
    {
      id: "demo-2",
      title: "Bài mẫu · Một chén trà và ba câu chuyện nghề",
      href: "/bai-viet/bai-mau-chen-tra",
      category: "Đời sống",
      categoryHref: "/chu-de/doi-song",
      author: "Ban Biên tập",
      publishedAt: DEMO_DATE,
      readingMinutes: 5,
      delta: "new",
    },
    {
      id: "demo-3",
      title: "Bài mẫu · Trí tuệ nhân tạo trong phòng biên tập",
      href: "/bai-viet/bai-mau-ai-bien-tap",
      category: "Công nghệ",
      categoryHref: "/chu-de/cong-nghe",
      author: "Ban Biên tập",
      publishedAt: DEMO_DATE,
      readingMinutes: 9,
      delta: -1,
    },
  ],
  "7d": [
    {
      id: "demo-4",
      title: "Bài mẫu · Bản đồ xu hướng tuần này (dữ liệu giả lập)",
      href: "/bai-viet/bai-mau-ban-do-xu-huong",
      category: "Xu hướng",
      categoryHref: "/xu-huong",
      publishedAt: DEMO_DATE,
      readingMinutes: 6,
      delta: 4,
    },
    {
      id: "demo-5",
      title: "Bài mẫu · Đọc chậm một bài báo vào sáng Chủ nhật",
      href: "/bai-viet/bai-mau-doc-cham",
      category: "Đời sống",
      categoryHref: "/chu-de/doi-song",
      publishedAt: DEMO_DATE,
      readingMinutes: 4,
      delta: 0,
    },
  ],
  "30d": [],
};

export const DEMO_EDITORIAL_PICKS: readonly TrendingEditorialPick[] = [
  {
    title: "Bài mẫu · Matcha chọn: một góc nhìn được viết tử tế",
    href: "/bai-viet/bai-mau-matcha-chon",
    category: "Góc nhìn",
    categoryHref: "/chu-de/goc-nhin",
    reason: "Bài có luận cứ rõ, dẫn nguồn đầy đủ và không chạy theo tiêu đề giật gân.",
  },
  {
    title: "Bài mẫu · Ghi chú bên lề về thói quen đọc tin",
    href: "/bai-viet/bai-mau-ghi-chu",
    category: "Đời sống",
    categoryHref: "/chu-de/doi-song",
    reason: "Một ghi chú nhỏ, ấm và hữu ích cho buổi sáng ít thời gian.",
  },
];

export const DEMO_TOC: readonly TocEntry[] = [
  { id: "lab-toc-1", text: "Vì sao ủ chậm?", level: 2 },
  { id: "lab-toc-2", text: "Ba câu hỏi trước khi đăng", level: 2 },
  { id: "lab-toc-3", text: "Ghi chú từ bàn biên tập", level: 3 },
];
