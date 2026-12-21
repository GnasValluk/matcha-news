/**
 * Seed skeleton — Phase 0.
 *
 * Chạy: pnpm db:seed (nạp .env.local qua --env-file-if-exists).
 * Dữ liệu mẫu thật (12–20 bài, category, tag, tác giả) thuộc task P2-02
 * và phải idempotent, đánh dấu rõ là nội dung mẫu.
 */
import { getServerEnv } from "../lib/env.ts";

const env = getServerEnv();
const host = new URL(env.DATABASE_URL).host;

console.log(`[seed] Phase 0 — chưa có dữ liệu để seed (database target: ${host}).`);
console.log("[seed] Schema và seed nội dung sẽ được thêm ở P2-01 / P2-02.");
process.exit(0);
