import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");

function walkFiles(dir: string, exts: readonly string[]): string[] {
  const result: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) result.push(...walkFiles(full, exts));
    else if (exts.some((ext) => entry.endsWith(ext))) result.push(full);
  }
  return result;
}

describe("Studio guard nhiều lớp + không rò rỉ bundle (P3-01)", () => {
  it("layout /studio: dynamic, no-store tinh thần, noindex, gọi requireStudioUser trước khi render", async () => {
    const layout = await import("@/app/studio/layout");
    expect(layout.dynamic).toBe("force-dynamic");
    expect(layout.metadata.robots).toMatchObject({ index: false, follow: false });
    expect(layout.metadata.title).toBe("Studio");

    const source = read("src", "app", "studio", "layout.tsx");
    expect(source).toContain("requireStudioUser(STUDIO_HOME_PATH)");
    expect(source).not.toContain('"use client"');
    expect(source).not.toContain("cookies(");
    expect(source).not.toContain("headers(");
    expect(source).not.toContain("searchParams");
    expect(source).not.toContain("getSession(");
  });

  it("trang /studio: dynamic, noindex, gọi requireStudioUser và render dashboard có <main> + đăng xuất", async () => {
    const page = await import("@/app/studio/page");
    expect(page.dynamic).toBe("force-dynamic");
    expect(page.metadata.robots).toMatchObject({ index: false, follow: false });

    const source = read("src", "app", "studio", "page.tsx");
    expect(source).toContain("await requireStudioUser()");
    expect(source).toContain("signOutAction");
    expect(source).toContain("StudioDashboardView");
    expect(source).not.toContain("getSession(");
    expect(source).not.toContain('"use client"');

    const view = read("src", "features", "studio", "dashboard-view.tsx");
    expect(view).toContain('id="main-content"');
    expect(view).toContain("signOut");
    expect(view).not.toContain('"use client"');
  });

  it("signOutAction xoá phiên Supabase rồi về trang chủ; mọi lỗi được nuốt an toàn", () => {
    const source = read("src", "features", "auth", "actions.ts");
    expect(source).toContain("export async function signOutAction");
    expect(source).toContain("supabase.auth.signOut()");
    expect(source).toContain('redirect("/")');
    expect(source).not.toContain("service_role");
    expect(source).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("mọi file 'use client' không import Supabase/DB/session server-only (giữ JS budget + không lộ secret)", () => {
    const files = walkFiles(path.join(root, "src"), [".ts", ".tsx"]);
    const clientFiles: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const isClient = /^\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*["']use client["']/.test(source);
      if (!isClient) continue;
      clientFiles.push(file);
      expect(source, path.relative(root, file)).not.toMatch(
        /from\s+["'](?:@supabase\/[^"']+|@\/lib\/supabase\/[^"']+|@\/db(?:\/[^"']*)?|@\/features\/auth\/session)["']/,
      );
    }
    expect(clientFiles.length).toBeGreaterThan(0);
    expect(clientFiles.some((file) => file.endsWith("auth-form.tsx"))).toBe(true);
  });

  it("chỉ file server được import @/lib/supabase/server và @supabase/ssr", () => {
    const files = walkFiles(path.join(root, "src"), [".ts", ".tsx"]);
    const serverImports: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const relative = path.relative(root, file).split(path.sep).join("/");
      if (/from\s+["']@\/lib\/supabase\/server["']/.test(source)) {
        serverImports.push(relative);
        expect(source, relative).not.toMatch(/^["']use client["']/);
      }
      if (/from\s+["']@supabase\/ssr["']/.test(source)) {
        expect(
          ["src/proxy.ts", "src/lib/supabase/server.ts", "src/lib/supabase/config.ts"],
          relative,
        ).toContain(relative);
        if (relative === "src/lib/supabase/config.ts") {
          expect(source).toMatch(/import type \{[^}]*\} from "@supabase\/ssr"/);
        }
      }
    }
    expect(serverImports.sort()).toEqual([
      "src/features/auth/actions.ts",
      "src/features/auth/callback.ts",
      "src/features/auth/session.ts",
    ]);
  });

  it("không lộ service role key trong src/components, src/app (ngoài env server) hay client bundle", () => {
    const files = walkFiles(path.join(root, "src"), [".ts", ".tsx"]);
    const hits: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      if (source.includes("SUPABASE_SERVICE_ROLE_KEY")) {
        hits.push(path.relative(root, file).split(path.sep).join("/"));
      }
    }
    expect(hits).toEqual(["src/lib/env.ts"]);
  });
});
