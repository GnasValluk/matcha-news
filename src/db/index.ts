import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getServerEnv } from "@/lib/env";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

let pgClient: ReturnType<typeof postgres> | undefined;
let database: Database | undefined;

/**
 * Kết nối lazy: chỉ đọc DATABASE_URL và mở kết nối ở lần gọi đầu tiên
 * (tránh fail khi build/import route chưa cần DB).
 */
export function getDb(): Database {
  if (!database) {
    const env = getServerEnv();
    pgClient ??= postgres(env.DATABASE_URL, {
      // Supabase transaction pooler (pgBouncer) không hỗ trợ prepared statements.
      prepare: false,
      // Tắt pipeline nhiều truy vấn trên cùng kết nối (postgres.js 4.3.0 có lỗi làm
      // truy vấn xếp hàng treo khi bật pipeline mặc định); mỗi kết nối một truy vấn.
      max_pipeline: 1,
      // Đủ kết nối cho các trang prerender/request đồng thời trong một tiến trình.
      max: 5,
      idle_timeout: 20,
      connect_timeout: 10,
    });
    database = drizzle(pgClient, { schema });
  }
  return database;
}

export async function closeDb(): Promise<void> {
  if (pgClient) {
    await pgClient.end({ timeout: 5 });
    pgClient = undefined;
    database = undefined;
  }
}
