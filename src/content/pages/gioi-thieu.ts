import { SITE_SECTIONS } from "@/lib/site";
import type { StaticPageContent } from "./types";

export const gioiThieuPage: StaticPageContent = {
  id: "gioi-thieu",
  path: "/gioi-thieu",
  eyebrow: "Về tòa soạn",
  title: "Giới thiệu Matcha @ News",
  metaTitle: "Giới thiệu",
  breadcrumbLabel: "Giới thiệu",
  description:
    "Matcha @ News là tạp chí số độc lập về thời cuộc, văn hoá – nghệ thuật, công nghệ, đời sống và góc nhìn — ủ chậm để tử tế, viết kỹ để đáng tin.",
  intro: [
    "Matcha @ News là tạp chí số độc lập, ra đời để làm chậm nhịp đọc giữa một internet đầy tin nhanh và tiêu đề giật gân. Tụi mình chọn một chén matcha mỗi sáng: đọc vài điều đáng biết, hiểu một câu chuyện đủ sâu, và giữ một góc nhìn khiến bạn nghĩ khác đi.",
    "Tất cả nằm trên một trang giấy yên tĩnh, không quảng cáo ồn ào, không popup che chữ — chỉ có chữ, ảnh và sự tử tế.",
  ],
  sections: [
    {
      id: "tuong-lai",
      heading: "Tụi mình tin điều gì",
      paragraphs: [
        "Tin tức không nhất thiết phải nhanh hơn tất cả, nhưng phải đúng, có bối cảnh và có ích cho người đọc. Một bài viết tốt giúp bạn hiểu chuyện gì đang xảy ra, vì sao nó quan trọng và điều gì có thể xảy ra tiếp theo.",
      ],
      bullets: [
        "Chậm mà chắc: ưu tiên kiểm chứng, dẫn nguồn và giải thích rõ ràng hơn là đua tin đầu tiên.",
        "Không giật tít, không bịa nguồn, không tự bịa số liệu hay trích dẫn.",
        "Minh bạch: nói rõ điều gì đã biết và điều gì còn chưa chắc chắn.",
        "Tôn trọng người đọc: không dạy đời, không khai thác cảm xúc tiêu cực.",
      ],
    },
    {
      id: "tru-cot",
      heading: "Năm trụ cột nội dung",
      paragraphs: [
        "Matcha @ News xoay quanh năm trụ cột, mỗi trụ cột có một không gian riêng để bạn đọc theo mạch:",
      ],
      links: SITE_SECTIONS.map((section) => ({
        label: section.name,
        href: section.href,
        description: section.description,
      })),
    },
    {
      id: "cach-lam",
      heading: "Người viết và cách làm",
      paragraphs: [
        "Mỗi bài viết đều đi qua bàn biên tập của con người trước khi lên trang. Matcha @ News không tự động đăng bài, không mua bản tin và không chạy theo thuật toán để đánh đổi chất lượng.",
      ],
      bullets: [
        "Bài gốc có tên tác giả hoặc tên tòa soạn rõ ràng.",
        "Thông tin chưa kiểm chứng được ghi rõ và chưa xuất bản khi còn thiếu căn cứ.",
        "Chính sách AI, sửa sai và tài trợ được ghi đầy đủ ở trang Nguyên tắc biên tập.",
      ],
      links: [
        {
          label: "Nguyên tắc biên tập",
          href: "/nguyen-tac-bien-tap",
          description: "Nguồn, chính sách AI, sửa sai, tài trợ và quyền riêng tư.",
        },
        {
          label: "Liên hệ tòa soạn",
          href: "/lien-he",
          description: "Gửi đính chính, góp ý, đề xuất đề tài hoặc trao đổi cộng tác.",
        },
        {
          label: "Bản tin",
          href: "/ban-tin",
          description: "Một lá thư ủ chậm mỗi tuần, gửi vào sáng Chủ nhật.",
        },
      ],
    },
  ],
  updatedAt: "2026-12-24T09:00:00+07:00",
};
