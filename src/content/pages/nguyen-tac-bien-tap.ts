import type { StaticPageContent } from "./types";

export const nguyenTacBienTapPage: StaticPageContent = {
  id: "nguyen-tac-bien-tap",
  path: "/nguyen-tac-bien-tap",
  eyebrow: "Về tòa soạn",
  title: "Nguyên tắc biên tập",
  metaTitle: "Nguyên tắc biên tập",
  breadcrumbLabel: "Nguyên tắc biên tập",
  description:
    "Nguyên tắc biên tập của Matcha @ News: kiểm chứng nguồn, minh bạch chính sách AI, sửa sai công khai, tách rõ nội dung tài trợ và tôn trọng người đọc.",
  intro: [
    "Độc giả cần biết vì sao một bài báo đáng tin. Trang này ghi lại những nguyên tắc tụi mình tự ràng buộc mình khi viết, biên tập và đăng bài — để bạn có thể soi lại bất cứ lúc nào.",
    "Có điều gì chưa rõ hoặc cần đính chính, hãy viết cho tụi mình qua trang Liên hệ: mọi góp ý đều được đọc bằng mắt người.",
  ],
  sections: [
    {
      id: "nguon-va-dan-nguon",
      heading: "Nguồn và dẫn nguồn",
      paragraphs: [
        "Mỗi thông tin quan trọng đều cần nguồn kiểm chứng được: văn bản gốc, dữ liệu công khai hoặc người trong cuộc đồng ý trả lời. Khi không thể kiểm chứng, tụi mình nói rõ điều đó thay vì đoán.",
      ],
      bullets: [
        "Văn bản, báo cáo và dữ liệu gốc được dẫn link rõ ràng để bạn tự đọc lại.",
        "Không cắt trích dẫn làm sai nghĩa, không gộp phát ngôn của người này cho người khác.",
        "Thông tin chưa kiểm chứng không được đăng như sự thật; nếu cần nhắc tới, bài viết ghi rõ đó là thông tin chưa được xác minh.",
      ],
    },
    {
      id: "chinh-sach-ai",
      heading: "Chính sách AI (trí tuệ nhân tạo)",
      paragraphs: [
        "AI có thể là một trợ lý giấy tờ chứ không phải người viết thay tòa soạn. Tụi mình dùng AI (nếu có) để hỗ trợ ý tưởng, lập dàn ý, tra cứu và rà soát biên tập — không bao giờ để AI tự đăng bài.",
      ],
      bullets: [
        "Không có bài nào được tự động xuất bản. Mọi bài đăng đều qua biên tập viên con người duyệt.",
        "Tác giả là người chịu trách nhiệm cuối cùng về nội dung, nguồn và cách diễn đạt.",
        "Nếu AI đóng góp đáng kể vào bài viết, tòa soạn ghi chú rõ ở cuối bài.",
        "Không dùng AI tạo ảnh giả người thật, sự kiện thật hoặc trích dẫn không có thật.",
      ],
      note: "Tụi mình không hứa hẹn thứ hạng tìm kiếm hay dùng thủ thuật để lên top. Mục tiêu là làm nội dung đáng tin để bạn quay lại đọc.",
    },
    {
      id: "sua-sai",
      heading: "Sửa sai và đính chính",
      paragraphs: [
        "Vì tụi mình cũng là người, sai sót có thể xảy ra. Khi phát hiện lỗi, tòa soạn sửa nội dung và ghi chú rõ thời điểm, nội dung đã thay đổi.",
      ],
      bullets: [
        "Lỗi thông tin: sửa nội dung và ghi chú đính chính ở cuối bài.",
        "Lỗi diễn đạt hoặc chính tả: sửa trực tiếp và cập nhật ngày sửa đổi.",
        "Nếu bạn thấy bài cần đính chính, hãy gửi link bài và đoạn cần xem lại qua trang Liên hệ.",
      ],
    },
    {
      id: "tai-tro-va-affiliate",
      heading: "Tài trợ và liên kết tiếp thị",
      paragraphs: [
        "Tụi mình không bán vị trí xếp hạng và không để nhà tài trợ duyệt trước nội dung biên tập.",
      ],
      bullets: [
        "Nội dung tài trợ (nếu có) được dán nhãn rõ ở đầu bài và tách khỏi bài biên tập.",
        "Liên kết affiliate (nếu có) được ghi chú minh bạch; lựa chọn và đánh giá không vì hoa hồng mà thay đổi.",
        "Khi có nội dung tài trợ hoặc liên kết tiếp thị, tụi mình sẽ ghi nhãn rõ ràng tại chính bài viết.",
      ],
    },
    {
      id: "quyen-rieng-tu",
      heading: "Quyền riêng tư và dữ liệu",
      paragraphs: [
        "Tụi mình chỉ thu thập những dữ liệu tối thiểu để vận hành trang và gửi bản tin nếu bạn chủ động đăng ký. Lượt đọc được đo ẩn danh để tính xu hướng, không dùng để nhận diện cá nhân.",
      ],
      bullets: [
        "Bản tin dùng cơ chế double opt-in: bạn cần bấm xác nhận trong email mới được nhận.",
        "Có thể huỷ nhận bản tin bất cứ lúc nào.",
        "Không bán hoặc chia sẻ địa chỉ email cho bên thứ ba.",
      ],
    },
  ],
  updatedAt: "2026-12-24T09:00:00+07:00",
};
