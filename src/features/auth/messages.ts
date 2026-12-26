/** Thông báo lỗi theo `?loi=` trên trang đăng nhập/đăng ký (dùng được ở client). */
export function authQueryErrorMessage(code: string | null | undefined): string | null {
  switch (code) {
    case "callback":
      return "Liên kết đăng nhập không hợp lệ hoặc đã hết hạn. Bạn yêu cầu mã xác nhận mới nhé.";
    case "google":
      return "Chưa hoàn tất đăng nhập Google. Bạn thử lại nhé.";
    case "cau-hinh":
      return "Đăng nhập chưa được cấu hình trên môi trường này. Bạn quay lại sau nhé.";
    case "khong-du-quyen":
      return "Tài khoản của bạn chưa có quyền vào Studio.";
    default:
      return null;
  }
}
