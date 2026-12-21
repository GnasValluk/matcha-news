import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// drizzle-kit không tự đọc .env.local — nạp theo thứ tự ưu tiên local trước.
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) {
    process.loadEnvFile(file);
  }
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
  strict: true,
  verbose: true,
});
