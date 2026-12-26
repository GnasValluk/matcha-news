#!/usr/bin/env node
/**
 * Kiểm tra tiếp cận tự động cho /lab, trang chủ /, /xu-huong, trang bài viết và
 * chuyên mục / tag / tác giả trên HTML đã build (P1-09, mở rộng ở P2-04/05/06/08).
 * Chạy: pnpm build && pnpm audit:a11y
 *
 * axe-core chạy trong jsdom (không cần trình duyệt). jsdom thiếu layout/canvas nên
 * hai luật phụ thuộc canvas (color-contrast, label-content-name-mismatch) luôn nằm
 * ở "incomplete" — phần màu đã được tests/unit/token-contrast.test.ts kiểm trực
 * tiếp từ tokens.css, còn tên nút/label kiểm ở tests/unit/ui-kit.test.tsx. QA
 * trình duyệt thật (phím, focus, responsive, dark mode) vẫn thuộc checklist thủ
 * công và Playwright ở Phase 5.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import axe from "axe-core";
import { JSDOM, VirtualConsole } from "jsdom";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const expectedRobotsByEnv =
  process.env.NEXT_PUBLIC_SITE_ENV === "production"
    ? [
        "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
        "noindex, follow",
      ]
    : ["noindex, nofollow"];

/**
 * Tìm HTML đã build của các bài viết tĩnh (SSG từ `generateStaticParams`).
 * CI staging không có DB nên không có file nào — bỏ qua; máy có dữ liệu sẽ audit đủ.
 */
function collectArticleHtml(dir) {
  if (!existsSync(dir)) return [];
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...collectArticleHtml(full));
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      found.push(full);
    }
  }
  return found.sort();
}

const articlePages = collectArticleHtml(path.join(root, ".next", "server", "app", "bai-viet")).map(
  (htmlPath) => {
    const slug = path
      .relative(path.join(root, ".next", "server", "app", "bai-viet"), htmlPath)
      .replace(/\.html$/, "")
      .split(path.sep)
      .join("/");
    return {
      label: `/bai-viet/${slug}`,
      htmlPath,
      url: `http://localhost/bai-viet/${slug}`,
      titlePrefix: "",
      titleDetail: "trang bài viết cần có <title>",
      // Build local/CI là non-production → noindex, nofollow. Production chỉ chấp nhận
      // index,follow hoặc noindex,follow (bài mẫu/bài bị đánh dấu noindex).
      expectedRobots: expectedRobotsByEnv,
      extraStructural(document) {
        const jsonLdNode = document.querySelector('script[type="application/ld+json"]');
        let graph = [];
        try {
          const parsed = JSON.parse(jsonLdNode?.textContent ?? "{}");
          graph = Array.isArray(parsed["@graph"]) ? parsed["@graph"] : [];
        } catch {
          graph = [];
        }
        const types = graph.map((node) => String(node["@type"] ?? ""));
        const hasType = (type) => types.includes(type);
        return [
          {
            id: "article-main-id",
            ok: document.querySelector("main#main-content") !== null,
            detail: 'trang bài viết cần <main id="main-content"> cho skip link',
          },
          {
            id: "article-layout",
            ok:
              document.querySelector(".article-layout") !== null &&
              document.querySelector('[aria-label="Chia sẻ và lưu bài"]') !== null &&
              document.querySelector('[role="group"][aria-label="Chia sẻ bài viết"]') !== null,
            detail: "trang bài viết cần lưới đọc, ray chia sẻ/lưu và nhóm chia sẻ",
          },
          {
            id: "article-progress",
            ok: document.querySelector('.reading-progress[aria-hidden="true"]') !== null,
            detail: "trang bài viết cần thanh tiến độ đọc aria-hidden",
          },
          {
            id: "article-jsonld",
            ok:
              (hasType("NewsArticle") || hasType("BlogPosting")) &&
              hasType("Person") &&
              hasType("ImageObject") &&
              hasType("BreadcrumbList") &&
              hasType("Organization"),
            detail:
              "JSON-LD bài viết cần NewsArticle/BlogPosting, Person, ImageObject, BreadcrumbList, Organization",
          },
        ];
      },
    };
  },
);

function graphFrom(document) {
  const script = document.querySelector('script[type="application/ld+json"]');
  if (!script)
    return {
      scripts: document.querySelectorAll('script[type="application/ld+json"]').length,
      graph: [],
    };
  let graph = [];
  try {
    const parsed = JSON.parse(script.textContent ?? "{}");
    graph = Array.isArray(parsed["@graph"]) ? parsed["@graph"] : [];
  } catch {
    graph = [];
  }
  return {
    scripts: document.querySelectorAll('script[type="application/ld+json"]').length,
    graph,
  };
}

function taxonomyTypes(graph) {
  const types = graph.map((node) => String(node["@type"] ?? ""));
  return { has: (type) => types.includes(type), types };
}

function taxonomyStructural(kind, document) {
  const robotsContent =
    document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "";
  const isProduction = process.env.NEXT_PUBLIC_SITE_ENV === "production";
  const indexable = isProduction && robotsContent.startsWith("index, follow");
  const { scripts, graph } = graphFrom(document);
  const { has, types } = taxonomyTypes(graph);

  const structural = [
    {
      id: "taxonomy-main-id",
      ok: document.querySelector("main#main-content") !== null,
      detail: 'trang taxonomy cần <main id="main-content"> cho skip link',
    },
    {
      id: "taxonomy-breadcrumb",
      ok: document.querySelector('nav[aria-label="Đường dẫn"]') !== null,
      detail: "trang taxonomy cần breadcrumb Trang chủ › mục hiện tại",
    },
    {
      id: "taxonomy-newsletter",
      ok: document.querySelector('#ban-tin input[type="email"]') !== null,
      detail: "trang taxonomy cần form bản tin có ô email",
    },
  ];

  if (kind === "author") {
    structural.push({
      id: "taxonomy-author-jsonld",
      ok: indexable
        ? scripts === 1 && has("ProfilePage") && has("Person") && has("BreadcrumbList")
        : scripts === 0 ||
          (scripts === 1 && has("ProfilePage") && has("Person") && has("BreadcrumbList")),
      detail:
        "trang tác giả đủ điều kiện cần ProfilePage + Person + BreadcrumbList (đúng 1 script); thiếu điều kiện thì không schema",
    });
    structural.push({
      id: "taxonomy-author-no-article",
      ok: !types.includes("NewsArticle") && !types.includes("BlogPosting"),
      detail: "trang hồ sơ tác giả không được đánh dấu Article",
    });
    return structural;
  }

  structural.push({
    id: "taxonomy-collection-jsonld",
    ok: indexable
      ? scripts === 1 && has("CollectionPage") && has("ItemList") && has("BreadcrumbList")
      : scripts === 0 ||
        (scripts === 1 && has("CollectionPage") && has("ItemList") && has("BreadcrumbList")),
    detail:
      "trang chuyên mục/tag đủ điều kiện cần CollectionPage + ItemList + BreadcrumbList (đúng 1 script); tag mỏng không schema",
  });
  structural.push({
    id: "taxonomy-collection-no-article",
    ok: !types.includes("NewsArticle") && !types.includes("BlogPosting"),
    detail: "trang danh sách không được đánh dấu Article",
  });
  return structural;
}

const TAXONOMY_ROOTS = [
  { dir: "chu-de", kind: "category" },
  { dir: "tag", kind: "tag" },
  { dir: "tac-gia", kind: "author" },
];

/** 4 trang tĩnh biên tập P2-09: title prefix, schema type và khối related pages. */
const STATIC_PAGE_AUDIT = [
  { id: "gioi-thieu", titlePrefix: "Giới thiệu", schemaType: "AboutPage" },
  { id: "nguyen-tac-bien-tap", titlePrefix: "Nguyên tắc biên tập", schemaType: "WebPage" },
  { id: "lien-he", titlePrefix: "Liên hệ", schemaType: "ContactPage" },
  { id: "ban-tin", titlePrefix: "Bản tin", schemaType: "WebPage" },
];

function staticPageStructural(schemaType, document) {
  const { scripts, graph } = graphFrom(document);
  const { has, types } = taxonomyTypes(graph);
  return [
    {
      id: "static-main-id",
      ok: document.querySelector("main#main-content") !== null,
      detail: 'trang tĩnh cần <main id="main-content"> cho skip link',
    },
    {
      id: "static-breadcrumb",
      ok: document.querySelector('nav[aria-label="Đường dẫn"]') !== null,
      detail: "trang tĩnh cần breadcrumb Trang chủ › mục hiện tại",
    },
    {
      id: "static-related-pages",
      ok: document.querySelector('[aria-labelledby="static-pages-aside-title"]') !== null,
      detail: "trang tĩnh cần khối Trang liên quan (Về tòa soạn)",
    },
    {
      id: "static-newsletter",
      ok: document.querySelector('#ban-tin input[type="email"]') !== null,
      detail: "trang tĩnh cần form bản tin có ô email",
    },
    {
      id: "static-jsonld",
      ok:
        scripts === 1 &&
        has("Organization") &&
        has("WebSite") &&
        has(schemaType) &&
        has("BreadcrumbList"),
      detail: `trang tĩnh cần đúng 1 JSON-LD Organization + WebSite + ${schemaType} + BreadcrumbList`,
    },
    {
      id: "static-no-article",
      ok:
        !types.includes("Article") &&
        !types.includes("NewsArticle") &&
        !types.includes("BlogPosting"),
      detail: "trang tĩnh không được đánh dấu Article",
    },
  ];
}

const staticPages = STATIC_PAGE_AUDIT.map((page) => ({
  label: `/${page.id}`,
  htmlPath: path.join(root, ".next", "server", "app", `${page.id}.html`),
  url: `http://localhost/${page.id}`,
  titlePrefix: page.titlePrefix,
  titleDetail: `title phải bắt đầu bằng “${page.titlePrefix}”`,
  expectedRobots:
    process.env.NEXT_PUBLIC_SITE_ENV === "production" ? [expectedRobotsByEnv[0]] : undefined,
  extraStructural(document) {
    return staticPageStructural(page.schemaType, document);
  },
}));

/**
 * 404 (`not-found.tsx`): Next luôn chèn `<meta name="robots" content="noindex">`
 * trước metadata của trang, nên kiểm đủ bộ meta robots ở extraStructural thay vì
 * chỉ meta đầu tiên.
 */
/**
 * Trang đăng nhập/đăng ký P3-01: LUÔN `noindex, nofollow` ở mọi môi trường,
 * không JSON-LD, có form email + Google và link chuyển trang giữ `next`.
 */
const authPages = [
  {
    kind: "login",
    id: "dang-nhap",
    path: "/dang-nhap",
    titlePrefix: "Đăng nhập",
    titleDetail: "title trang đăng nhập phải bắt đầu bằng “Đăng nhập”",
    switchHref: "/dang-ky",
  },
  {
    kind: "signup",
    id: "dang-ky",
    path: "/dang-ky",
    titlePrefix: "Đăng ký tài khoản",
    titleDetail: "title trang đăng ký phải bắt đầu bằng “Đăng ký tài khoản”",
    switchHref: "/dang-nhap",
  },
].map((page) => ({
  label: page.path,
  htmlPath: path.join(root, ".next", "server", "app", `${page.id}.html`),
  url: `http://localhost${page.path}`,
  titlePrefix: page.titlePrefix,
  titleDetail: page.titleDetail,
  expectedRobots: ["noindex, nofollow"],
  extraStructural(document) {
    const { scripts, graph } = graphFrom(document);
    const { types } = taxonomyTypes(graph);
    const main = document.querySelector("main#main-content");
    return [
      {
        id: `auth-${page.kind}-main-id`,
        ok: main !== null,
        detail: "trang auth cần <main id=\"main-content\"> cho skip link",
      },
      {
        id: `auth-${page.kind}-form`,
        ok:
          document.querySelector('main#main-content input[type="email"][name="email"]') !== null &&
          [...document.querySelectorAll('main#main-content button[type="submit"]')].some((node) =>
            (node.textContent ?? "").includes("Tiếp tục với Google"),
          ),
        detail: "trang auth cần form email (input type=email) và nút tiếp tục với Google",
      },
      {
        id: `auth-${page.kind}-switch`,
        ok: document.querySelector(`main#main-content a[href="${page.switchHref}"]`) !== null,
        detail: `trang auth cần link chuyển sang ${page.switchHref}`,
      },
      {
        id: `auth-${page.kind}-no-jsonld`,
        ok:
          scripts === 0 &&
          !types.includes("Article") &&
          !types.includes("NewsArticle") &&
          !types.includes("BlogPosting"),
        detail: "trang auth không được đánh dấu JSON-LD/Article",
      },
    ];
  },
}));

const notFoundPage = {
  label: "404",
  htmlPath: path.join(root, ".next", "server", "app", "_not-found.html"),
  url: "http://localhost/khong-ton-tai",
  titlePrefix: "Không tìm thấy trang",
  titleDetail: "title trang 404 phải bắt đầu bằng “Không tìm thấy trang”",
  expectedRobots: ["noindex"],
  extraStructural(document) {
    const robotsContents = [...document.querySelectorAll('meta[name="robots"]')].map(
      (node) => node.getAttribute("content") ?? "",
    );
    const ownRobots =
      process.env.NEXT_PUBLIC_SITE_ENV === "production" ? "noindex, follow" : "noindex, nofollow";
    const scene = document.querySelector('img[src*="matchi-scene-lost-404.svg"]');
    return [
      {
        id: "not-found-robots",
        ok:
          robotsContents.length > 0 &&
          robotsContents.every((content) => content.startsWith("noindex")) &&
          robotsContents.includes(ownRobots),
        detail: `trang 404 phải noindex và có meta robots “${ownRobots}”`,
      },
      {
        id: "not-found-matchi",
        ok:
          scene !== null &&
          (scene.getAttribute("alt") ?? "").trim().length > 0 &&
          scene.getAttribute("width") !== null &&
          scene.getAttribute("height") !== null,
        detail: "trang 404 cần scene Matchi lost-404 có alt và kích thước",
      },
      {
        id: "not-found-cta",
        ok:
          document.querySelector('main#main-content a[href="/"]') !== null &&
          document.querySelector('main#main-content a[href="/tim-kiem"]') !== null,
        detail: "trang 404 cần link về trang chủ và tìm kiếm trong main",
      },
    ];
  },
};

/**
 * Trang chuyên mục/tag/tác giả trang 1 được SSG; CI staging không có DB nên
 * không có file nào — bỏ qua. Trang `?page=N` là ISR on-demand, không có HTML tĩnh.
 */
const taxonomyPages = TAXONOMY_ROOTS.flatMap(({ dir, kind }) => {
  const base = path.join(root, ".next", "server", "app", dir);
  return collectArticleHtml(base)
    .filter(
      (htmlPath) =>
        !path
          .relative(base, htmlPath)
          .split(path.sep)
          .some((part) => part.startsWith("[")),
    )
    .map((htmlPath) => {
      const slug = path
        .relative(base, htmlPath)
        .replace(/\.html$/, "")
        .split(path.sep)
        .join("/");
      return {
        label: `/${dir}/${slug}`,
        htmlPath,
        url: `http://localhost/${dir}/${slug}`,
        titlePrefix: "",
        titleDetail: `trang ${kind} cần có <title>`,
        expectedRobots: expectedRobotsByEnv,
        extraStructural(document) {
          return taxonomyStructural(kind, document);
        },
      };
    });
});

const currentPages = [
  {
    label: "/lab",
    htmlPath: path.join(root, ".next", "server", "app", "lab.html"),
    url: "http://localhost/lab",
    titlePrefix: "Lab",
    titleDetail: "title phải bắt đầu bằng “Lab”",
  },
  {
    label: "/",
    htmlPath: path.join(root, ".next", "server", "app", "index.html"),
    url: "http://localhost/",
    titlePrefix: "Matcha @ News",
    titleDetail: "title phải bắt đầu bằng “Matcha @ News”",
    expectedRobots:
      process.env.NEXT_PUBLIC_SITE_ENV === "production" ? ["index, follow"] : undefined,
    extraStructural(document) {
      const jsonLdNode = document.querySelector('script[type="application/ld+json"]');
      let graph = [];
      try {
        const parsed = JSON.parse(jsonLdNode?.textContent ?? "{}");
        graph = Array.isArray(parsed["@graph"]) ? parsed["@graph"] : [];
      } catch {
        graph = [];
      }
      const types = graph.map((node) => JSON.stringify(node["@type"] ?? ""));
      const hasType = (type) => types.some((entry) => entry.includes(`"${type}"`));
      return [
        {
          id: "home-main-id",
          ok: document.querySelector("main#main-content") !== null,
          detail: 'trang chủ cần <main id="main-content"> cho skip link',
        },
        {
          id: "home-sections",
          ok: ["dang-duoc-nhac-nhieu", "bai-moi", "chu-de", "ban-tin"].every(
            (id) => document.getElementById(id) !== null,
          ),
          detail: "trang chủ cần đủ section xu hướng, bài mới, chủ đề và bản tin",
        },
        {
          id: "home-newsletter",
          ok: document.querySelector('#ban-tin input[type="email"]') !== null,
          detail: "trang chủ cần form đăng ký bản tin có ô email",
        },
        {
          id: "home-jsonld",
          ok:
            hasType("Organization") &&
            hasType("WebSite") &&
            hasType("CollectionPage") &&
            !types.some((entry) => /"(?:News)?Article"|"BlogPosting"/.test(entry)),
          detail:
            "JSON-LD trang chủ cần Organization, WebSite, CollectionPage và không đánh dấu Article",
        },
      ];
    },
  },
  {
    label: "/xu-huong",
    htmlPath: path.join(root, ".next", "server", "app", "xu-huong.html"),
    url: "http://localhost/xu-huong",
    titlePrefix: "Đang được nhắc nhiều",
    titleDetail: "title phải bắt đầu bằng “Đang được nhắc nhiều”",
    expectedRobots:
      process.env.NEXT_PUBLIC_SITE_ENV === "production" ? [expectedRobotsByEnv[0]] : undefined,
    extraStructural(document) {
      const { scripts, graph } = graphFrom(document);
      const { has, types } = taxonomyTypes(graph);
      const text = document.body.textContent ?? "";
      const tabLabels = [...document.querySelectorAll('[role="tab"]')].map(
        (node) => node.textContent?.trim() ?? "",
      );
      return [
        {
          id: "trending-main-id",
          ok: document.querySelector("main#main-content") !== null,
          detail: 'trang xu hướng cần <main id="main-content"> cho skip link',
        },
        {
          id: "trending-tabs",
          ok:
            document.querySelector('[role="tablist"][aria-label="Khung thời gian xếp hạng"]') !==
              null && ["24 giờ", "7 ngày", "30 ngày"].every((label) => tabLabels.includes(label)),
          detail: "trang xu hướng cần đủ 3 tab 24 giờ / 7 ngày / 30 ngày",
        },
        {
          id: "trending-method",
          ok: text.includes("Bảng này được tính thế nào?"),
          detail: "trang xu hướng cần khối giải thích tiêu chí xếp hạng",
        },
        {
          id: "trending-breadcrumb",
          ok: document.querySelector('nav[aria-label="Đường dẫn"]') !== null,
          detail: "trang xu hướng cần breadcrumb Trang chủ › Xu hướng",
        },
        {
          id: "trending-newsletter",
          ok: document.querySelector('#ban-tin input[type="email"]') !== null,
          detail: "trang xu hướng cần form bản tin có ô email",
        },
        {
          id: "trending-jsonld",
          ok:
            scripts === 0 ||
            (scripts === 1 && has("CollectionPage") && has("ItemList") && has("BreadcrumbList")),
          detail:
            "trang xu hướng có bài cần đúng 1 JSON-LD CollectionPage + ItemList + BreadcrumbList",
        },
        {
          id: "trending-no-article",
          ok:
            !types.includes("Article") &&
            !types.includes("NewsArticle") &&
            !types.includes("BlogPosting"),
          detail: "trang xu hướng không được đánh dấu Article cho toàn bộ danh sách",
        },
      ];
    },
  },
  ...staticPages,
  ...authPages,
  notFoundPage,
  ...articlePages,
  ...taxonomyPages,
];

const blockingImpacts = new Set(["serious", "critical"]);
let failed = false;

for (const page of currentPages) {
  if (!existsSync(page.htmlPath)) {
    console.error(
      `Không tìm thấy ${path.relative(root, page.htmlPath)} — chạy \`pnpm build\` trước rồi thử lại.`,
    );
    process.exit(1);
  }

  const html = readFileSync(page.htmlPath, "utf8");
  const virtualConsole = new VirtualConsole();
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    pretendToBeVisual: true,
    url: page.url,
    virtualConsole,
  });
  const { window } = dom;
  const { document } = window;

  // jsdom không có layout: axe gọi elementFromPoint để phát hiện dialog đang mở.
  // Trả null là trạng thái "không có lớp phủ" an toàn cho HTML tĩnh.
  document.elementFromPoint = () => null;

  window.eval(axe.source);
  const results = await window.axe.run(document, {
    resultTypes: ["violations", "passes", "incomplete"],
  });

  const violations = results.violations.filter((violation) =>
    blockingImpacts.has(violation.impact ?? ""),
  );
  const softerViolations = results.violations.filter(
    (violation) => !blockingImpacts.has(violation.impact ?? ""),
  );

  const robotsContent =
    document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "";
  const expectedRobots = page.expectedRobots ?? ["noindex, nofollow"];
  const structural = [
    {
      id: "robots-noindex",
      ok: expectedRobots.includes(robotsContent),
      detail: `meta robots phải là ${expectedRobots.join(" hoặc ")}`,
    },
    {
      id: "single-main",
      ok: document.querySelectorAll("main").length === 1,
      detail: "cần đúng một landmark <main>",
    },
    {
      id: "skip-link",
      ok: document.querySelector('a[href="#main-content"]') !== null,
      detail: 'mọi trang cần skip link <a href="#main-content"> ("Bỏ qua tới nội dung chính")',
    },
    {
      id: "single-h1",
      ok: document.querySelectorAll("h1").length === 1,
      detail: "cần đúng một <h1>",
    },
    {
      id: "page-title",
      ok:
        page.titlePrefix === ""
          ? document.title.trim().length > 0
          : document.title.startsWith(page.titlePrefix),
      detail: page.titleDetail,
    },
    {
      id: "lang-vi",
      ok: document.documentElement.lang === "vi",
      detail: "html lang phải là vi",
    },
    {
      id: "feed-autodiscovery",
      ok:
        document.querySelector(
          'link[rel="alternate"][type="application/rss+xml"][href$="/rss.xml"]',
        ) !== null &&
        document.querySelector(
          'link[rel="alternate"][type="application/feed+json"][href$="/feed.json"]',
        ) !== null,
      detail: "mọi trang cần link autodiscovery RSS (/rss.xml) và JSON Feed (/feed.json)",
    },
    {
      id: "og-twitter-image",
      ok:
        (document.querySelector('meta[property="og:image"]')?.getAttribute("content") ?? "")
          .trim()
          .length > 0 &&
        document
          .querySelector('meta[property="og:image:width"]')
          ?.getAttribute("content") === "1200" &&
        document
          .querySelector('meta[property="og:image:height"]')
          ?.getAttribute("content") === "630" &&
        (document.querySelector('meta[property="og:image:alt"]')?.getAttribute("content") ?? "")
          .trim().length > 0 &&
        document.querySelector('meta[name="twitter:card"]')?.getAttribute("content") ===
          "summary_large_image" &&
        (document.querySelector('meta[name="twitter:image"]')?.getAttribute("content") ?? "")
          .trim().length > 0,
      detail: "mỗi trang cần og:image 1200×630, og:image:alt và twitter:image summary_large_image",
    },
    ...(page.extraStructural?.(document) ?? []),
  ];

  const incomplete = results.incomplete.map((item) => `${item.id}:${item.nodes.length}`);
  console.log(
    `${page.label} a11y — axe pass ${results.passes.length}, violations ${results.violations.length} ` +
      `(serious/critical ${violations.length}), incomplete ${results.incomplete.length} ` +
      `[${incomplete.join(", ")}]`,
  );

  for (const item of structural) {
    if (!item.ok) console.error(`✗ ${item.id}: ${item.detail}`);
  }

  for (const violation of softerViolations) {
    console.warn(
      `! ${violation.impact ?? "unknown"} · ${violation.id} (${violation.nodes.length} node) — ${violation.help}`,
    );
  }

  for (const violation of violations) {
    console.error(
      `✗ ${violation.impact} · ${violation.id} (${violation.nodes.length} node) — ${violation.help}`,
    );
    for (const node of violation.nodes.slice(0, 5)) {
      console.error(`    ${node.target.join(" ")} :: ${node.failureSummary ?? ""}`);
    }
  }

  if (violations.length > 0 || structural.some((item) => !item.ok)) {
    failed = true;
  }

  dom.window.close();
}

// `/studio/*` là dynamic + guard phía server: không được có HTML tĩnh lọt ra build
// (nếu có nghĩa là route đã bị prerender khi chưa xác thực — rò rỉ nội dung).
const studioBuildDir = path.join(root, ".next", "server", "app", "studio");
const studioStaticHtml = [
  ...collectArticleHtml(studioBuildDir),
  ...(existsSync(path.join(root, ".next", "server", "app", "studio.html"))
    ? [path.join(root, ".next", "server", "app", "studio.html")]
    : []),
];
if (studioStaticHtml.length > 0) {
  console.error(
    `✗ studio-static-html: /studio/* không được prerender HTML tĩnh (${studioStaticHtml
      .map((file) => path.relative(root, file))
      .join(", ")})`,
  );
  failed = true;
}

if (failed) {
  console.error(
    "A11y audit thất bại: sửa các mục ✗ ở trên rồi chạy lại `pnpm build && pnpm audit:a11y`.",
  );
  process.exit(1);
}

console.log("A11y audit đạt: 0 lỗi serious/critical, cấu trúc trang hợp lệ.");
