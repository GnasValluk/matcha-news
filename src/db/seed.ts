/**
 * Seed tối thiểu — Phase 2 (P2-01).
 *
 * Chạy: pnpm db:seed (nạp .env.local qua --env-file-if-exists).
 * Idempotent: chỉ upsert singleton `site_settings` (id = 1). Dữ liệu mẫu thật
 * (12–20 bài, category, tag, tác giả) thuộc task P2-02 và phải đánh dấu rõ là
 * nội dung mẫu, không bịa nguồn.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getServerEnv } from "../lib/env.ts";
import { siteSettings } from "./schema.ts";

const env = getServerEnv();
const host = new URL(env.DATABASE_URL).host;

const client = postgres(env.DATABASE_URL, {
  prepare: false,
  max: 1,
  idle_timeout: 20,
  connect_timeout: 15,
});

try {
  const db = drizzle(client);

  await db
    .insert(siteSettings)
    .values({
      id: 1,
      siteTitle: "Matcha @ News",
      defaultSeoDescription: "Tin tức ủ chậm. Góc nhìn chín kỹ.",
      contributionsMode: "apply",
    })
    .onConflictDoNothing({ target: siteSettings.id });

  const rows = await db.select().from(siteSettings);
  console.log(`[seed] site_settings sẵn sàng (${rows.length} dòng) — database target: ${host}`);
  console.log("[seed] Nội dung mẫu (bài, category, tag, tác giả) sẽ được thêm ở P2-02.");
} finally {
  await client.end({ timeout: 5 });
}
