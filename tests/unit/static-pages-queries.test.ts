import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

interface CacheOptions {
  revalidate?: number;
  tags?: string[];
}

interface MockRow {
  contactEmail: string | null;
}

function mockDbChain(rows: MockRow[], capture?: { whereCalled?: boolean }) {
  const chain = {
    from: () => chain,
    where: () => {
      if (capture) capture.whereCalled = true;
      return chain;
    },
    limit: async () => rows,
  };
  return { select: () => chain };
}

const ORIGINAL_CONTACT_ENV = process.env.CONTACT_INBOX_EMAIL;

afterEach(() => {
  if (ORIGINAL_CONTACT_ENV === undefined) {
    delete process.env.CONTACT_INBOX_EMAIL;
  } else {
    process.env.CONTACT_INBOX_EMAIL = ORIGINAL_CONTACT_ENV;
  }
  vi.resetModules();
  vi.doUnmock("next/cache");
  vi.doUnmock("@/db");
  vi.doUnmock("@/lib/env");
  vi.doUnmock("@/features/static-pages/queries");
  vi.restoreAllMocks();
});

describe("Static pages data loader — email liên hệ, cache 3600s & fallback (P2-09)", () => {
  it("đọc site_settings id=1, trim email hợp lệ, cache tag site-settings/pages 3600s", async () => {
    vi.resetModules();
    delete process.env.CONTACT_INBOX_EMAIL;
    const captured: CacheOptions[] = [];
    const capture = { whereCalled: false };
    vi.doMock("next/cache", () => ({
      unstable_cache: (fn: () => Promise<unknown>, _key: unknown, options: CacheOptions) => {
        captured.push(options);
        return fn;
      },
    }));
    vi.doMock("@/db", () => ({
      getDb: () => mockDbChain([{ contactEmail: "  toasoan@matchanews.example  " }], capture),
    }));

    const queries = await import("@/features/static-pages/queries");
    const settings = await queries.getSiteContactSettings();

    expect(settings).toEqual({ contactEmail: "toasoan@matchanews.example" });
    expect(capture.whereCalled).toBe(true);
    expect(captured).toEqual([
      {
        revalidate: queries.STATIC_PAGES_REVALIDATE_SECONDS,
        tags: [...queries.STATIC_PAGES_CACHE_TAGS],
      },
    ]);
    expect(queries.STATIC_PAGES_REVALIDATE_SECONDS).toBe(3600);
    expect([...queries.STATIC_PAGES_CACHE_TAGS]).toEqual(["site-settings", "pages"]);
  });

  it("DB chưa có email hoặc email sai: fallback env CONTACT_INBOX_EMAIL đã trim; không bịa email", async () => {
    vi.resetModules();
    process.env.CONTACT_INBOX_EMAIL = "  env-inbox@matchanews.example  ";
    vi.doMock("next/cache", () => ({
      unstable_cache: (fn: () => Promise<unknown>) => fn,
    }));
    vi.doMock("@/db", () => ({
      getDb: () => mockDbChain([{ contactEmail: null }]),
    }));
    let queries = await import("@/features/static-pages/queries");
    expect(await queries.getSiteContactSettings()).toEqual({
      contactEmail: "env-inbox@matchanews.example",
    });
    expect(queries.readEnvContactEmail()).toBe("env-inbox@matchanews.example");
    expect(queries.createFallbackContactSettings()).toEqual({
      contactEmail: "env-inbox@matchanews.example",
    });

    vi.resetModules();
    vi.doMock("next/cache", () => ({
      unstable_cache: (fn: () => Promise<unknown>) => fn,
    }));
    vi.doMock("@/db", () => ({
      getDb: () => mockDbChain([{ contactEmail: "không-phải-email" }]),
    }));
    queries = await import("@/features/static-pages/queries");
    expect(await queries.getSiteContactSettings()).toEqual({
      contactEmail: "env-inbox@matchanews.example",
    });

    process.env.CONTACT_INBOX_EMAIL = "không-phải-email";
    expect(queries.readEnvContactEmail()).toBeNull();
    expect(queries.createFallbackContactSettings()).toEqual({ contactEmail: null });

    process.env.CONTACT_INBOX_EMAIL = "   ";
    expect(queries.readEnvContactEmail()).toBeNull();

    delete process.env.CONTACT_INBOX_EMAIL;
    vi.resetModules();
    vi.doMock("next/cache", () => ({
      unstable_cache: (fn: () => Promise<unknown>) => fn,
    }));
    vi.doMock("@/db", () => ({
      getDb: () => mockDbChain([]),
    }));
    queries = await import("@/features/static-pages/queries");
    expect(await queries.getSiteContactSettings()).toEqual({ contactEmail: null });
  });

  it("env ưu tiên sau DB: DB có email hợp lệ thì dùng DB dù env khác", async () => {
    vi.resetModules();
    process.env.CONTACT_INBOX_EMAIL = "env-inbox@matchanews.example";
    vi.doMock("next/cache", () => ({
      unstable_cache: (fn: () => Promise<unknown>) => fn,
    }));
    vi.doMock("@/db", () => ({
      getDb: () => mockDbChain([{ contactEmail: "db-inbox@matchanews.example" }]),
    }));

    const queries = await import("@/features/static-pages/queries");
    expect(await queries.getSiteContactSettings()).toEqual({
      contactEmail: "db-inbox@matchanews.example",
    });
  });

  it("DB/env lỗi: trả fallback an toàn, chỉ log tên lỗi và không lộ secret", async () => {
    vi.resetModules();
    process.env.CONTACT_INBOX_EMAIL = "env-inbox@matchanews.example";
    const captured: CacheOptions[] = [];
    vi.doMock("next/cache", () => ({
      unstable_cache: (fn: () => Promise<unknown>, _key: unknown, options: CacheOptions) => {
        captured.push(options);
        return fn;
      },
    }));
    vi.doMock("@/db", () => ({
      getDb: () => {
        throw new Error("postgres://user:super-secret@example.invalid/db");
      },
    }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const queries = await import("@/features/static-pages/queries");
    const settings = await queries.getSiteContactSettings();

    expect(settings).toEqual({ contactEmail: "env-inbox@matchanews.example" });
    expect(captured).toEqual([
      {
        revalidate: 3600,
        tags: ["site-settings", "pages"],
      },
    ]);

    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[static-pages]");
    expect(logged).toContain("contact settings unavailable");
    expect(logged).toContain("Error");
    expect(logged).not.toContain("super-secret");
    expect(logged).not.toContain("postgres://");
  });
});

describe("/gioi-thieu, /nguyen-tac-bien-tap, /ban-tin — route ISR 3600s, metadata & SSR (P2-09)", () => {
  const STATIC_ROUTES = [
    {
      id: "gioi-thieu",
      title: "Giới thiệu",
      schemaType: "AboutPage",
      load: () => import("@/app/gioi-thieu/page"),
    },
    {
      id: "nguyen-tac-bien-tap",
      title: "Nguyên tắc biên tập",
      schemaType: "WebPage",
      load: () => import("@/app/nguyen-tac-bien-tap/page"),
    },
    {
      id: "ban-tin",
      title: "Bản tin",
      schemaType: "WebPage",
      load: () => import("@/app/ban-tin/page"),
    },
  ] as const;

  it("generateMetadata theo môi trường và render đúng schema type, canonical self", async () => {
    vi.resetModules();
    const state = { env: "production" as "production" | "development" };
    vi.doMock("@/lib/env", () => ({
      getClientEnv: () => ({
        NEXT_PUBLIC_SITE_URL: "https://matchanews.example/",
        NEXT_PUBLIC_SITE_ENV: state.env,
      }),
    }));

    const { renderToStaticMarkup } = await import("react-dom/server");
    for (const route of STATIC_ROUTES) {
      const pageModule = await route.load();
      expect(pageModule.revalidate, route.id).toBe(3600);

      const meta = await pageModule.generateMetadata();
      expect(meta.title, route.id).toBe(route.title);
      expect(meta.alternates?.canonical, route.id).toBe(`https://matchanews.example/${route.id}`);
      expect(meta.robots, route.id).toBe(
        "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      );

      const defaultExport = pageModule.default as () => ReactElement | Promise<ReactElement>;
      const html = renderToStaticMarkup(await defaultExport());
      expect(html.match(/<main\b/g), route.id).toHaveLength(1);
      expect(html.match(/<h1\b/g), route.id).toHaveLength(1);
      expect(html, route.id).toContain('id="ban-tin"');
      expect(html, route.id).toContain(`"@type":"${route.schemaType}"`);
      expect(html, route.id).not.toMatch(/"@type":"(?:News)?Article"|"BlogPosting"/i);
    }

    state.env = "development";
    const gioiThieu = await import("@/app/gioi-thieu/page");
    const stagingMeta = await gioiThieu.generateMetadata();
    expect(stagingMeta.robots).toBe("noindex, nofollow");
  });
});

describe("/lien-he — route ISR 3600s, email từ loader & fallback minh bạch (P2-09)", () => {
  it("dùng getSiteContactSettings, production index, có/không email render tương ứng", async () => {
    vi.resetModules();
    const state = {
      env: "production" as "production" | "development",
      contactEmail: "toasoan@matchanews.example" as string | null,
      calls: 0,
    };
    vi.doMock("@/lib/env", () => ({
      getClientEnv: () => ({
        NEXT_PUBLIC_SITE_URL: "https://matchanews.example/",
        NEXT_PUBLIC_SITE_ENV: state.env,
      }),
    }));
    vi.doMock("@/features/static-pages/queries", () => ({
      getSiteContactSettings: async () => {
        state.calls += 1;
        return { contactEmail: state.contactEmail };
      },
    }));

    const pageModule = await import("@/app/lien-he/page");
    expect(pageModule.revalidate).toBe(3600);

    const meta = await pageModule.generateMetadata();
    expect(meta.title).toBe("Liên hệ");
    expect(meta.alternates?.canonical).toBe("https://matchanews.example/lien-he");
    expect(meta.robots).toBe(
      "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    );

    const { renderToStaticMarkup } = await import("react-dom/server");
    const withEmail = renderToStaticMarkup(await pageModule.default());
    expect(state.calls).toBe(1);
    expect(withEmail).toContain('href="mailto:toasoan@matchanews.example"');
    expect(withEmail).not.toContain("Hộp thư chung đang được hoàn thiện");
    expect(withEmail).toContain('"@type":"ContactPage"');
    expect(withEmail).toContain('"contactPoint"');
    expect(withEmail).not.toMatch(/"@type":"(?:News)?Article"|"BlogPosting"/i);

    state.contactEmail = null;
    state.env = "development";
    const withoutEmail = renderToStaticMarkup(await pageModule.default());
    expect(state.calls).toBe(2);
    expect(withoutEmail).not.toContain("mailto:");
    expect(withoutEmail).not.toContain("contactPoint");
    expect(withoutEmail).toContain("Hộp thư chung đang được hoàn thiện");
    expect(withoutEmail).toContain('"@type":"ContactPage"');
    expect(withoutEmail.match(/<h1\b/g)).toHaveLength(1);
    expect((await pageModule.generateMetadata()).robots).toBe("noindex, nofollow");
  });
});
