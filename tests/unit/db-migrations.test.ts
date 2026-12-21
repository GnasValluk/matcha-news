import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const drizzleDir = path.resolve(process.cwd(), "drizzle");

interface JournalEntry {
  idx: number;
  tag: string;
}
interface Journal {
  entries: JournalEntry[];
}

const journal = JSON.parse(
  readFileSync(path.join(drizzleDir, "meta", "_journal.json"), "utf8"),
) as Journal;

const migrations = journal.entries.map((entry) => ({
  tag: entry.tag,
  sql: readFileSync(path.join(drizzleDir, `${entry.tag}.sql`), "utf8"),
}));
const allSql = migrations.map((m) => m.sql).join("\n");

const CORE_TABLES = [
  "profiles",
  "media",
  "categories",
  "tags",
  "posts",
  "post_tags",
  "post_revisions",
  "seo_redirects",
  "site_settings",
  "audit_logs",
] as const;

describe("database migrations (P2-01 invariants)", () => {
  it("journal entries are ordered and every migration file exists", () => {
    expect(journal.entries.length).toBeGreaterThanOrEqual(3);
    expect(journal.entries.map((entry) => entry.idx)).toEqual(
      journal.entries.map((_, index) => index),
    );
    for (const migration of migrations) {
      expect(migration.sql.trim().length, migration.tag).toBeGreaterThan(0);
    }
  });

  it("creates every Phase 2 core table in public schema", () => {
    for (const table of CORE_TABLES) {
      expect(allSql).toMatch(new RegExp(`CREATE TABLE (?:if not exists )?(?:"public"\\.)?"${table}"`));
    }
  });

  it("enables row level security on every core table", () => {
    for (const table of CORE_TABLES) {
      expect(allSql, table).toMatch(
        new RegExp(`ALTER TABLE "public"\\."${table}" ENABLE ROW LEVEL SECURITY`),
      );
    }
  });

  it("never lets anon/authenticated write directly (server-only mutations)", () => {
    const publicPolicyWrite =
      /CREATE POLICY[\s\S]*?\bFOR\s+(INSERT|UPDATE|DELETE|ALL)\b[\s\S]*?TO\s+[^;]*"(anon|authenticated)"/i;
    expect(allSql).not.toMatch(publicPolicyWrite);

    const publicWriteGrant =
      /GRANT\s+[^;]*\b(INSERT|UPDATE|DELETE|TRUNCATE|ALL)\b[^;]*\bTO\b[^;]*"(anon|authenticated)"/i;
    expect(allSql).not.toMatch(publicWriteGrant);
  });

  it("exposes only rows of published, public posts whose time has come", () => {
    const policy = migrations
      .map((m) => m.sql)
      .find((sql) => sql.includes('CREATE POLICY "posts_public_read"'));
    expect(policy).toBeDefined();
    expect(policy).toMatch(/"status" = 'published'/);
    expect(policy).toMatch(/"visibility" = 'public'/);
    expect(policy).toMatch(/"published_at" <= now\(\)/);
  });

  it("keeps private tables server-only (no public read policy)", () => {
    for (const table of [
      "post_revisions",
      "seo_redirects",
      "site_settings",
      "audit_logs",
    ] as const) {
      expect(allSql).not.toMatch(new RegExp(`CREATE POLICY "[^"]+" ON "public"\\."${table}"`));
    }
  });

  it("wires auth user creation, updated_at triggers and the profile→auth FK", () => {
    expect(allSql).toContain('CREATE OR REPLACE FUNCTION "public"."handle_new_user"()');
    expect(allSql).toContain('REFERENCES "auth"."users"("id")');
    expect(allSql).toContain('REFERENCES "public"."media"("id")');
    for (const table of ["profiles", "posts", "categories", "site_settings"]) {
      expect(allSql).toContain(`"${table}_set_updated_at"`);
    }
  });

  it("indexes posts for listings, search and trending", () => {
    const postsMigration = migrations.find((m) => m.sql.includes('"search_document"'))?.sql ?? "";
    expect(postsMigration).toContain('"posts_status_published_at_idx"');
    expect(postsMigration).toContain('USING gin ("search_document")');
    expect(postsMigration).toContain("extensions.gin_trgm_ops");
    expect(postsMigration).toContain('"posts_trend_eligible_idx"');
    expect(postsMigration).toContain('"posts_scheduled_for_idx"');
  });
});
