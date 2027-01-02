-- 0004 — RLS + quyền bảng cho contributor_applications (P3-08)
--
-- Cùng nguyên tắc với 0002: bảng nội bộ chỉ server (service_role / postgres) đọc ghi.
-- Client (anon, authenticated) không được SELECT/INSERT/UPDATE/DELETE trực tiếp;
-- mọi thao tác công khai và Studio đều đi qua Server Action/Route Handler có guard.

ALTER TABLE "public"."contributor_applications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "public"."contributor_applications" FROM "anon", "authenticated";
--> statement-breakpoint
GRANT ALL ON TABLE "public"."contributor_applications" TO "service_role";
