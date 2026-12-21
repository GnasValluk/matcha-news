-- 0002 — RLS baseline, triggers, FK vòng và quyền truy cập (P2-01)
--
-- Nguyên tắc (docs/03-ARCHITECTURE.md §6.5, §7, §12):
--   * RLS bật trên toàn bộ bảng public.
--   * Client (anon/authenticated) chỉ được SELECT dữ liệu công khai:
--       - posts: published + public + published_at <= now()
--       - categories, tags: công khai
--       - post_tags: chỉ của bài công khai
--       - media: đang active và đang được bài/category/author công khai tham chiếu
--       - profiles: tác giả/biên tập/admin (và chính chủ đọc hồ sơ mình)
--   * Không có policy INSERT/UPDATE/DELETE cho anon/authenticated — mọi thao tác ghi
--     đi qua server (role postgres/service_role bypass RLS; phân quyền kiểm tra ở server).
--   * post_revisions, seo_redirects, site_settings, audit_logs: chỉ server đọc/ghi.
--
-- Lưu ý: file này được drizzle-kit ghi nhận như custom migration (0002).
-- Không sửa các migration đã commit; thay đổi tiếp theo tạo migration mới.

-- ---------------------------------------------------------------------------
-- 1. FK vòng profiles.avatar_media_id → media.id (profiles ↔ media)
--    và FK profiles.id → auth.users.id ON DELETE CASCADE
-- ---------------------------------------------------------------------------
ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_avatar_media_id_media_id_fk"
  FOREIGN KEY ("avatar_media_id") REFERENCES "public"."media"("id")
  ON DELETE SET NULL ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_auth_users_id_fk"
  FOREIGN KEY ("id") REFERENCES "auth"."users"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- 2. updated_at tự động (metadata change) — không áp dụng cho posts.content_updated_at
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION "public"."set_updated_at"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW."updated_at" := pg_catalog.now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "profiles_set_updated_at" ON "public"."profiles";
--> statement-breakpoint
CREATE TRIGGER "profiles_set_updated_at"
  BEFORE UPDATE ON "public"."profiles"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
--> statement-breakpoint
DROP TRIGGER IF EXISTS "posts_set_updated_at" ON "public"."posts";
--> statement-breakpoint
CREATE TRIGGER "posts_set_updated_at"
  BEFORE UPDATE ON "public"."posts"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
--> statement-breakpoint
DROP TRIGGER IF EXISTS "categories_set_updated_at" ON "public"."categories";
--> statement-breakpoint
CREATE TRIGGER "categories_set_updated_at"
  BEFORE UPDATE ON "public"."categories"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
--> statement-breakpoint
DROP TRIGGER IF EXISTS "site_settings_set_updated_at" ON "public"."site_settings";
--> statement-breakpoint
CREATE TRIGGER "site_settings_set_updated_at"
  BEFORE UPDATE ON "public"."site_settings"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- 3. Trigger tạo profiles khi auth.users có user mới (role mặc định = reader)
--    Không bao giờ tin role từ client; nâng role chỉ qua server/admin.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION "public"."handle_new_user"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_suffix text;
  v_username text;
  v_slug text;
  v_display_name text;
BEGIN
  v_suffix := pg_catalog.substr(pg_catalog.replace(NEW."id"::text, '-', ''), 1, 12);
  v_username := 'user_' || v_suffix;
  v_slug := 'ban-doc-' || pg_catalog.substr(pg_catalog.replace(NEW."id"::text, '-', ''), 1, 8);
  v_display_name := coalesce(
    nullif(pg_catalog.btrim(NEW."raw_user_meta_data" ->> 'full_name'), ''),
    nullif(pg_catalog.btrim(NEW."raw_user_meta_data" ->> 'name'), ''),
    nullif(pg_catalog.split_part(coalesce(NEW."email", ''), '@', 1), ''),
    'Bạn đọc'
  );

  INSERT INTO "public"."profiles" ("id", "username", "display_name", "slug", "role")
  VALUES (NEW."id", v_username, v_display_name, v_slug, 'reader')
  ON CONFLICT ("id") DO NOTHING;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "on_auth_user_created" ON "auth"."users";
--> statement-breakpoint
CREATE TRIGGER "on_auth_user_created"
  AFTER INSERT ON "auth"."users"
  FOR EACH ROW EXECUTE FUNCTION "public"."handle_new_user"();
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- 4. Bật RLS trên toàn bộ bảng
-- ---------------------------------------------------------------------------
ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."media" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."categories" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."tags" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."posts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."post_tags" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."post_revisions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."seo_redirects" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."site_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."audit_logs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- 5. Quyền bảng: thu hồi toàn bộ rồi chỉ cấp SELECT cho đọc công khai
--    (RLS vẫn lọc từng dòng). anon/authenticated không có quyền ghi.
-- ---------------------------------------------------------------------------
REVOKE ALL ON TABLE
  "public"."profiles",
  "public"."media",
  "public"."categories",
  "public"."tags",
  "public"."posts",
  "public"."post_tags",
  "public"."post_revisions",
  "public"."seo_redirects",
  "public"."site_settings",
  "public"."audit_logs"
FROM "anon", "authenticated";
--> statement-breakpoint
GRANT SELECT ON TABLE
  "public"."profiles",
  "public"."media",
  "public"."categories",
  "public"."tags",
  "public"."posts",
  "public"."post_tags"
TO "anon", "authenticated";
--> statement-breakpoint
GRANT ALL ON TABLE
  "public"."profiles",
  "public"."media",
  "public"."categories",
  "public"."tags",
  "public"."posts",
  "public"."post_tags",
  "public"."post_revisions",
  "public"."seo_redirects",
  "public"."site_settings",
  "public"."audit_logs"
TO "service_role";
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- 6. Policy SELECT công khai
-- ---------------------------------------------------------------------------

-- profiles: chỉ hồ sơ tác giả/biên tập/admin; người dùng đăng nhập đọc được hồ sơ mình.
DROP POLICY IF EXISTS "profiles_public_read" ON "public"."profiles";
--> statement-breakpoint
CREATE POLICY "profiles_public_read" ON "public"."profiles"
  FOR SELECT TO "anon", "authenticated"
  USING ("role" IN ('author', 'editor', 'admin'));
--> statement-breakpoint
DROP POLICY IF EXISTS "profiles_self_read" ON "public"."profiles";
--> statement-breakpoint
CREATE POLICY "profiles_self_read" ON "public"."profiles"
  FOR SELECT TO "authenticated"
  USING ("id" = (SELECT "auth"."uid"()));
--> statement-breakpoint

-- posts: chỉ bài published + public + đã tới giờ đăng.
DROP POLICY IF EXISTS "posts_public_read" ON "public"."posts";
--> statement-breakpoint
CREATE POLICY "posts_public_read" ON "public"."posts"
  FOR SELECT TO "anon", "authenticated"
  USING (
    "status" = 'published'
    AND "visibility" = 'public'
    AND "published_at" IS NOT NULL
    AND "published_at" <= now()
  );
--> statement-breakpoint

-- categories / tags: công khai (trang category/tag tự áp luật index ở tầng SEO).
DROP POLICY IF EXISTS "categories_public_read" ON "public"."categories";
--> statement-breakpoint
CREATE POLICY "categories_public_read" ON "public"."categories"
  FOR SELECT TO "anon", "authenticated"
  USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS "tags_public_read" ON "public"."tags";
--> statement-breakpoint
CREATE POLICY "tags_public_read" ON "public"."tags"
  FOR SELECT TO "anon", "authenticated"
  USING (true);
--> statement-breakpoint

-- post_tags: chỉ quan hệ gắn với bài công khai.
DROP POLICY IF EXISTS "post_tags_public_read" ON "public"."post_tags";
--> statement-breakpoint
CREATE POLICY "post_tags_public_read" ON "public"."post_tags"
  FOR SELECT TO "anon", "authenticated"
  USING (
    EXISTS (
      SELECT 1
      FROM "public"."posts" p
      WHERE p."id" = "post_id"
        AND p."status" = 'published'
        AND p."visibility" = 'public'
        AND p."published_at" IS NOT NULL
        AND p."published_at" <= now()
    )
  );
--> statement-breakpoint

-- media: chỉ ảnh active đang được bài/category/tác giả công khai tham chiếu.
DROP POLICY IF EXISTS "media_public_read" ON "public"."media";
--> statement-breakpoint
CREATE POLICY "media_public_read" ON "public"."media"
  FOR SELECT TO "anon", "authenticated"
  USING (
    "status" = 'active'
    AND (
      EXISTS (
        SELECT 1
        FROM "public"."posts" p
        WHERE p."status" = 'published'
          AND p."visibility" = 'public'
          AND p."published_at" IS NOT NULL
          AND p."published_at" <= now()
          AND (p."cover_media_id" = "media"."id" OR p."og_media_id" = "media"."id")
      )
      OR EXISTS (
        SELECT 1
        FROM "public"."categories" c
        WHERE c."cover_media_id" = "media"."id"
      )
      OR EXISTS (
        SELECT 1
        FROM "public"."profiles" pr
        WHERE pr."avatar_media_id" = "media"."id"
          AND pr."role" IN ('author', 'editor', 'admin')
      )
    )
  );
