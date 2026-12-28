# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Storage bucket `media` (Studio, P3-05)

Ảnh trong Studio được tối ưu ở server (sharp → WebP chất lượng 82, tối đa 2400px, kèm `blur_data_url`) rồi upload bằng service role key lên bucket public `media` qua Route Handler `POST /api/studio/media/upload`. Trình duyệt không nhận service role key và không ghi trực tiếp vào Storage.

Cấu hình bucket trên Supabase Cloud (Dashboard → Storage → New bucket):

- **Tên:** `media` — bật **Public bucket** (đọc ảnh qua `/storage/v1/object/public/media/...`).
- **File size limit:** `8MiB`.
- **Allowed MIME types:** `image/webp` (mọi object do server ghi đều là WebP).
- **Policy:** không cấp `INSERT`/`UPDATE`/`DELETE` cho `anon`/`authenticated`; chỉ service role ở server ghi/xoá. Quyền xem/sửa/lưu trữ ảnh trong Studio vẫn do RLS bảng `media` + `can()` ở server quyết định.
- Object nằm dưới tiền tố `uploads/{uuid}.webp` (`upsert: false`, cache 1 năm vì tên UUID bất biến).

Với Supabase local (khi máy có Docker): bucket đã khai báo sẵn trong `storage.buckets` của `supabase/config.jsonc` (public, 8MiB, `image/webp`).
