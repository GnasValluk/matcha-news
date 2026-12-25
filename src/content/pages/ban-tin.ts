import type { StaticPageContent } from "./types";

export const banTinPage: StaticPageContent = {
  id: "ban-tin",
  path: "/ban-tin",
  eyebrow: "Thư từ quán",
  title: "Bản tin Matcha @ News",
  metaTitle: "Bản tin",
  breadcrumbLabel: "Bản tin",
  description:
    "Bản tin tuần của Matcha @ News: bài đáng đọc, một ghi chú bên lề và điều đang được nhắc nhiều — gửi vào sáng Chủ nhật, không spam, huỷ nhận dễ dàng.",
  intro: [
    "Mỗi Chủ nhật, tụi mình gửi một lá thư ngắn gọn: những bài đáng đọc trong tuần, một ghi chú nhỏ bên lề và vài điều đang được nhắc nhiều. Không giật tít, không spam, không bán địa chỉ email của bạn.",
    "Bản tin dùng cơ chế double opt-in: sau khi điền email, bạn mở thư xác nhận và bấm liên kết để hoàn tất đăng ký.",
  ],
  sections: [
    {
      id: "trong-thu-co-gi",
      heading: "Trong mỗi lá thư có gì",
      bullets: [
        "Vài bài đáng đọc nhất tuần, kèm một dòng vì sao tụi mình chọn.",
        "Một ghi chú nhỏ bên lề từ bàn biên tập.",
        "Điều đang được nhắc nhiều trên Matcha @ News.",
      ],
    },
    {
      id: "tan-suat",
      heading: "Tần suất và quyền riêng tư",
      bullets: [
        "Gửi vào sáng Chủ nhật hằng tuần; những tuần ít bài có thể gộp lại để thư không rỗng.",
        "Chỉ gửi đúng một lá thư xác nhận khi bạn đăng ký; chưa bấm xác nhận thì chưa nhận bản tin.",
        "Có thể huỷ nhận bất cứ lúc nào bằng liên kết ở cuối mỗi lá thư.",
        "Địa chỉ email chỉ dùng để gửi bản tin, không chia sẻ cho bên thứ ba.",
      ],
    },
    {
      id: "gop-bai",
      heading: "Bạn muốn góp bài?",
      paragraphs: [
        "Bản tin cũng là nơi tụi mình giới thiệu những góc nhìn mới. Nếu bạn có một câu chuyện muốn kể, hãy xem trang Liên hệ trước nhé.",
      ],
      links: [
        {
          label: "Liên hệ tòa soạn",
          href: "/lien-he",
          description: "Gửi ý tưởng, đính chính hoặc lời nhắn cho tụi mình.",
        },
      ],
    },
  ],
  updatedAt: "2026-12-24T09:00:00+07:00",
};
