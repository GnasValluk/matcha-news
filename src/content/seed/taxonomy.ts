/**
 * Chuyên mục + tag mẫu (P2-02).
 * 5 chuyên mục khớp `SITE_SECTIONS`; tag nào cũng có mô tả riêng để sau này
 * `evaluateTagIndexability` chỉ còn xét ngưỡng 3 bài. Hai tag mỏng (`nhat-ky`,
 * `xu-huong`) cố ý ít bài để minh hoạ luật noindex, follow.
 */
import type { IllustrationSectionSlug } from "../../lib/illustrations.ts";

export type SampleAccentToken =
  "matcha-700" | "matcha-600" | "persimmon-600" | "hojicha-600" | "kinako";

export interface SampleCategorySeed {
  slug: IllustrationSectionSlug;
  name: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  accentToken: SampleAccentToken;
  sortOrder: number;
}

export const SAMPLE_CATEGORIES = [
  {
    slug: "thoi-cuoc",
    name: "Thời cuộc",
    description:
      "Giải thích điều đang xảy ra mà không chạy theo tiếng ồn: bối cảnh, dữ kiện và những câu hỏi còn bỏ ngỏ. Mỗi bài thời cuộc ở đây ưu tiên sự rõ ràng, nguồn gốc và trách nhiệm với người đọc.",
    seoTitle: "Thời cuộc — đọc tin chậm, hiểu bối cảnh",
    seoDescription:
      "Chuyên mục Thời cuộc của Matcha @ News: giải thích bối cảnh, sàng lọc nguồn và gợi mở cách đọc tin chậm rãi, có trách nhiệm.",
    accentToken: "persimmon-600",
    sortOrder: 1,
  },
  {
    slug: "van-hoa-nghe-thuat",
    name: "Văn hoá – Nghệ thuật",
    description:
      "Nơi văn hoá đọc, nghệ thuật thị giác và đời sống thẩm mỹ được kể chậm rãi, có chiều sâu. Từ một trang sách, một chén trà đến cách bày biện một góc nhỏ, tất cả đều là chất liệu để nhìn kỹ hơn.",
    seoTitle: "Văn hoá – Nghệ thuật — chiều sâu và nhịp chậm",
    seoDescription:
      "Văn hoá – Nghệ thuật tại Matcha @ News: sách, trang in, trà xanh và những câu chuyện thẩm mỹ được kể chậm mà kỹ.",
    accentToken: "hojicha-600",
    sortOrder: 2,
  },
  {
    slug: "cong-nghe",
    name: "Công nghệ",
    description:
      "Công nghệ đặt trong đời sống con người: thói quen, sự chú ý và những lựa chọn nhỏ mỗi ngày. Chúng tôi tránh thông cáo sản phẩm, thay vào đó là giải thích và gợi ý có thể áp dụng ngay.",
    seoTitle: "Công nghệ — công cụ phục vụ đời sống",
    seoDescription:
      "Chuyên mục Công nghệ của Matcha @ News: thông báo, mặc định thiết bị và thói quen số được nhìn từ trải nghiệm hằng ngày.",
    accentToken: "matcha-700",
    sortOrder: 3,
  },
  {
    slug: "doi-song",
    name: "Đời sống",
    description:
      "Những điều nhỏ làm một ngày dễ sống hơn: một tách trà, một góc bàn, một nghi thức trước khi bắt đầu. Đây là chuyên mục của những hướng dẫn dịu dàng, cụ thể và có thể thử ngay.",
    seoTitle: "Đời sống — những nghi thức nhỏ mỗi ngày",
    seoDescription:
      "Đời sống tại Matcha @ News: nghi thức pha trà, góc làm việc ít thông báo và những thói quen nhỏ giúp ngày trôi nhẹ hơn.",
    accentToken: "matcha-600",
    sortOrder: 4,
  },
  {
    slug: "goc-nhin",
    name: "Góc nhìn",
    description:
      "Quan điểm cá nhân có luận cứ, được trình bày thẳng thắn và tôn trọng người đọc. Góc nhìn ở đây không phải chân lý đóng hộp mà là lời mời cùng suy nghĩ lại.",
    seoTitle: "Góc nhìn — quan điểm có luận cứ",
    seoDescription:
      "Góc nhìn của Matcha @ News: những bài ý kiến về nhịp sống, biên tập và cách đọc, trình bày rõ cảm nhận tách khỏi dữ kiện.",
    accentToken: "kinako",
    sortOrder: 5,
  },
] as const satisfies readonly SampleCategorySeed[];

export type SampleCategorySlug = (typeof SAMPLE_CATEGORIES)[number]["slug"];

export interface SampleTagSeed {
  slug: string;
  name: string;
  description: string;
}

export const SAMPLE_TAGS = [
  {
    slug: "matcha",
    name: "Matcha",
    description:
      "Màu trà, cách pha và những câu chuyện xoay quanh matcha trong đời sống thường ngày.",
  },
  {
    slug: "tra-xanh",
    name: "Trà xanh",
    description: "Rộng hơn matcha: các loại trà xanh, cách thưởng trà và nhịp uống trà trong ngày.",
  },
  {
    slug: "song-cham",
    name: "Sống chậm",
    description: "Chọn nhịp sống có chủ đích, ít thông báo hơn và nhiều khoảng thở hơn.",
  },
  {
    slug: "thoi-quen-doc",
    name: "Thói quen đọc",
    description: "Cách chọn nguồn, đọc hết bài và giữ lại điều đáng nhớ sau khi đọc.",
  },
  {
    slug: "doc-cham",
    name: "Đọc chậm",
    description: "Đọc sâu, chú ý chi tiết và cho ý tưởng đủ thời gian để lắng lại.",
  },
  {
    slug: "ky-thuat-so",
    name: "Kỹ thuật số",
    description: "Thiết bị, giao diện và thói quen số được đặt trong đời sống hằng ngày.",
  },
  {
    slug: "chu-y",
    name: "Chú ý",
    description: "Sự chú ý như một tài nguyên cần được chăm sóc và sắp xếp.",
  },
  {
    slug: "van-hoa-doc",
    name: "Văn hoá đọc",
    description: "Sách, trang in, sổ tay và những nghi thức đọc còn lại giữa thời số.",
  },
  {
    slug: "sang-tao",
    name: "Sáng tạo",
    description: "Quy trình làm ra một trang, một dòng tít hay một khoảng trống có chủ đích.",
  },
  {
    slug: "bien-tap",
    name: "Biên tập",
    description: "Lựa chọn, kiểm chứng và trình bày nội dung có trách nhiệm với người đọc.",
  },
  {
    slug: "goc-nhin-ca-nhan",
    name: "Góc nhìn cá nhân",
    description: "Ý kiến có luận cứ của người viết, tách rõ cảm nhận khỏi dữ kiện.",
  },
  {
    slug: "nhat-ky",
    name: "Nhật ký",
    description: "Ghi chép rời rạc theo ngày, chưa đủ dày để thành chuyên đề riêng.",
  },
  {
    slug: "xu-huong",
    name: "Xu hướng",
    description: "Tín hiệu mới còn đang lắng lại, cần thêm bài để đủ rõ.",
  },
] as const satisfies readonly SampleTagSeed[];

export type SampleTagSlug = (typeof SAMPLE_TAGS)[number]["slug"];
