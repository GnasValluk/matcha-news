/**
 * Tác giả mẫu (P2-02) — hồ sơ hư cấu, không phải người thật.
 *
 * Mỗi tác giả mẫu gắn với một dòng `auth.users` (id cố định) để thoả FK
 * `profiles.id → auth.users.id`; username/slug/bio đều ghi rõ là mẫu.
 * Email dùng tên miền `.example` (RFC 2606), không dùng để đăng nhập thật.
 */
export type SampleAuthorKey = "bien-tap" | "tac-gia-a" | "tac-gia-b";
export type SampleAuthorRole = "author" | "editor";

export interface SampleAuthorSeed {
  key: SampleAuthorKey;
  /** UUID cố định cho dòng auth.users + profiles của tài khoản mẫu. */
  id: string;
  email: string;
  username: string;
  slug: string;
  displayName: string;
  role: SampleAuthorRole;
  bio: string;
  expertise: readonly string[];
}

export const SAMPLE_EDITOR_KEY: SampleAuthorKey = "bien-tap";

export const SAMPLE_AUTHORS: readonly SampleAuthorSeed[] = [
  {
    key: "bien-tap",
    id: "00000000-0000-4000-8000-000000000101",
    email: "bien-tap-mau@matchanews.example",
    username: "mau-bien-tap",
    slug: "bien-tap-vien-mau",
    displayName: "Biên tập viên mẫu",
    role: "editor",
    bio: "Hồ sơ mẫu — không phải người thật. Phụ trách duyệt, biên tập và hoàn thiện các bài minh hoạ giao diện cho Matcha @ News.",
    expertise: ["Biên tập", "Nội dung mẫu"],
  },
  {
    key: "tac-gia-a",
    id: "00000000-0000-4000-8000-000000000102",
    email: "tac-gia-mau-a@matchanews.example",
    username: "mau-tac-gia-a",
    slug: "tac-gia-mau-a",
    displayName: "Tác giả mẫu A",
    role: "author",
    bio: "Hồ sơ mẫu — không phải người thật. Nhân vật minh hoạ cho mảng Văn hoá – Nghệ thuật và Đời sống của Matcha @ News.",
    expertise: ["Văn hoá – Nghệ thuật", "Đời sống", "Nội dung mẫu"],
  },
  {
    key: "tac-gia-b",
    id: "00000000-0000-4000-8000-000000000103",
    email: "tac-gia-mau-b@matchanews.example",
    username: "mau-tac-gia-b",
    slug: "tac-gia-mau-b",
    displayName: "Tác giả mẫu B",
    role: "author",
    bio: "Hồ sơ mẫu — không phải người thật. Nhân vật minh hoạ cho mảng Thời cuộc và Công nghệ của Matcha @ News.",
    expertise: ["Thời cuộc", "Công nghệ", "Nội dung mẫu"],
  },
];
