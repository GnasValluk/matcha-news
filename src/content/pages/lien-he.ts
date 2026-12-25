import type { StaticPageContent } from "./types";

export const lienHePage: StaticPageContent = {
  id: "lien-he",
  path: "/lien-he",
  eyebrow: "Về tòa soạn",
  title: "Liên hệ tòa soạn",
  metaTitle: "Liên hệ",
  breadcrumbLabel: "Liên hệ",
  description:
    "Gửi góp ý, báo lỗi bài viết, đề xuất đề tài hoặc trao đổi hợp tác với Matcha @ News. Tòa soạn đọc mọi tin nhắn bằng mắt người và phản hồi sớm nhất có thể.",
  intro: [
    "Bạn muốn báo một lỗi trong bài, gợi ý đề tài, gửi thư độc giả hay bàn chuyện cộng tác? Tụi mình rất mong nghe từ bạn. Mọi tin nhắn đều được đọc bằng mắt người, không qua trả lời tự động.",
    "Để tòa soạn xử lý nhanh hơn, bạn ghi rõ đường dẫn bài viết hoặc chủ đề trong tiêu đề thư nhé.",
  ],
  sections: [
    {
      id: "gui-gi",
      heading: "Bạn có thể gửi gì",
      bullets: [
        "Đính chính hoặc báo lỗi bài viết: gửi link bài và đoạn cần xem lại.",
        "Góp ý biên tập, đề xuất đề tài, gửi thư độc giả.",
        "Cộng tác và gửi bài: giới thiệu ngắn về bạn cùng một hoặc hai ý tưởng bạn muốn viết.",
        "Cơ hội hợp tác, báo chí, sự kiện: ghi rõ đơn vị và thời hạn phản hồi nếu có.",
      ],
    },
    {
      id: "luu-y",
      heading: "Vài lưu ý nhỏ",
      bullets: [
        "Tụi mình không nhận thông tin nội bộ chưa được phép công bố; đừng chia sẻ dữ liệu cá nhân nhạy cảm qua email.",
        "Vì là tòa soạn nhỏ, thời gian phản hồi có thể lâu hơn bạn mong; tin nhắn nào cũng được đọc.",
        "Nội dung gửi về không được tự động đăng; mọi bài đăng đều qua biên tập.",
        "Tiêu đề thư gợi ý: [Đính chính], [Góp ý], [Cộng tác] hoặc [Đề tài].",
      ],
    },
    {
      id: "kenh-khac",
      heading: "Kênh khác",
      paragraphs: ["Bạn có thể tìm hiểu thêm về tòa soạn hoặc theo dõi bài mới qua:"],
      links: [
        {
          label: "Giới thiệu Matcha @ News",
          href: "/gioi-thieu",
          description: "Tụi mình tin điều gì và làm việc thế nào.",
        },
        {
          label: "Nguyên tắc biên tập",
          href: "/nguyen-tac-bien-tap",
          description: "Nguồn, chính sách AI, sửa sai và tài trợ.",
        },
        {
          label: "Bản tin",
          href: "/ban-tin",
          description: "Nhận bài đáng đọc mỗi sáng Chủ nhật.",
        },
      ],
    },
  ],
  updatedAt: "2026-12-24T09:00:00+07:00",
};
