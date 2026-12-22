import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTrigger,
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
  EmptyState,
  IconButton,
  IconSearch,
  Input,
  Link,
  RadioGroup,
  RadioItem,
  Select,
  Sheet,
  SheetContent,
  SheetTrigger,
  Skeleton,
  Stamp,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tag,
  Textarea,
  ToastProvider,
  Toaster,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui";
import { MASCOT_SCENES } from "@/lib/mascot";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const uiDir = path.join(root, "src", "components", "ui");
const uiFiles = readdirSync(uiDir).filter((file) => /\.(ts|tsx)$/.test(file));
const uiSources = uiFiles.map((file) => ({ file, source: read("src", "components", "ui", file) }));
const uiCss = read("src", "styles", "ui.css");
const globalsCss = read("src", "app", "globals.css");
const labSource = read("src", "app", "lab", "page.tsx");
const showcaseSource = read("src", "app", "lab", "_components", "ui-kit-showcase.tsx");
const interactiveSource = read("src", "app", "lab", "_components", "ui-kit-interactive.tsx");

const render = (element: ReactElement): string => renderToStaticMarkup(element);

const REQUIRED_COMPONENTS = [
  "Button",
  "IconButton",
  "Link",
  "Tag",
  "Stamp",
  "Input",
  "Textarea",
  "Select",
  "Checkbox",
  "Dialog",
  "Sheet",
  "Dropdown",
  "Tabs",
  "Toast",
  "Tooltip",
  "Skeleton",
  "EmptyState",
] as const;

describe("Core UI kit — render & trạng thái (P1-06)", () => {
  it("renders Button variants, sizes, loading and disabled states with safe defaults", () => {
    const primary = render(<Button>Xuất bản</Button>);
    expect(primary).toContain('type="button"');
    expect(primary).toContain('data-variant="primary"');
    expect(primary).toContain('data-size="md"');
    expect(primary).toContain("bg-matcha");
    expect(primary).toContain("shadow-[var(--shadow-print)]");
    expect(primary).not.toContain('aria-busy="true"');

    const loading = render(
      <Button loading loadingLabel="Đang lưu…">
        Lưu
      </Button>,
    );
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("disabled");
    expect(loading).toContain("animate-spin");
    expect(loading).toContain("motion-reduce:animate-none");
    expect(loading).toContain("Đang lưu…");

    const danger = render(
      <Button variant="danger" size="lg" disabled>
        Xoá
      </Button>,
    );
    expect(danger).toContain('data-variant="danger"');
    expect(danger).toContain('data-size="lg"');
    expect(danger).toContain("bg-[var(--color-danger)]");
    expect(danger).toContain("disabled");
  });

  it("renders IconButton at least 44px with required aria-label and 24px icons", () => {
    const markup = render(
      <IconButton aria-label="Tìm kiếm" variant="outline">
        <IconSearch />
      </IconButton>,
    );
    expect(markup).toContain('aria-label="Tìm kiếm"');
    expect(markup).toContain("size-11");
    expect(markup).toContain('width="24"');
    expect(markup).toContain('stroke-width="1.5"');
    expect(markup).toContain('aria-hidden="true"');
  });

  it("renders Link variants and adds safe rel for external links", () => {
    const inline = render(
      <Link href="/bai-viet" variant="inline">
        Đọc bài
      </Link>,
    );
    expect(inline).toContain('href="/bai-viet"');
    expect(inline).toContain("text-matcha");
    expect(inline).toContain("underline-offset-4");

    const external = render(
      <Link href="https://example.com" external variant="nav">
        Nguồn
      </Link>,
    );
    expect(external).toContain('target="_blank"');
    expect(external).toContain('rel="noopener noreferrer"');
  });

  it("renders Tag, Stamp and Skeleton with decorative semantics", () => {
    const tag = render(
      <Tag tone="matcha" active onRemove={() => undefined} removeLabel="Bỏ chủ đề Công nghệ">
        Công nghệ
      </Tag>,
    );
    expect(tag).toContain("rounded-[var(--radius-sm)]");
    expect(tag).not.toContain("rounded-full border");
    expect(tag).toContain("bg-matcha");
    expect(tag).toContain('aria-label="Bỏ chủ đề Công nghệ"');

    const meaningfulStamp = render(<Stamp shape="rect">Mới</Stamp>);
    expect(meaningfulStamp).toContain("stamp-ink--rect");
    expect(meaningfulStamp).not.toContain('aria-hidden="true"');
    const decorativeStamp = render(<Stamp decorative>@</Stamp>);
    expect(decorativeStamp).toContain('aria-hidden="true"');

    const skeleton = render(<Skeleton variant="image" />);
    expect(skeleton).toContain("ui-skeleton");
    expect(skeleton).toContain('aria-hidden="true"');
  });

  it("wires Input, Textarea and Select labels, hints, errors and disabled state", () => {
    const input = render(
      <Input
        label="Email"
        hint="Dùng để xác nhận bản tin."
        error="Email chưa đúng."
        leading={<IconSearch size={18} />}
        required
        defaultValue="abc"
      />,
    );
    const id = /id="([^"]+)"/.exec(input)?.[1];
    expect(id).toBeTruthy();
    expect(input).toContain(`for="${id}"`);
    expect(input).toContain('aria-invalid="true"');
    expect(input).toContain(`aria-describedby="${id}-hint ${id}-error"`);
    expect(input).toContain(`id="${id}-hint"`);
    expect(input).toContain(`id="${id}-error"`);
    expect(input).toContain("(bắt buộc)");
    expect(input).toContain("text-[var(--color-danger)]");

    const disabledInput = render(<Input label="Slug" disabled />);
    expect(disabledInput).toContain("disabled");
    expect(disabledInput).toContain("disabled:bg-sunk");

    const textarea = render(<Textarea label="Giới thiệu" error="Thiếu nội dung." rows={6} />);
    expect(textarea).toContain("<textarea");
    expect(textarea).toContain('rows="6"');
    expect(textarea).toContain('aria-invalid="true"');

    const select = render(
      <Select
        label="Chuyên mục"
        options={[
          { value: "news", label: "Tin tức" },
          { value: "explainer", label: "Giải thích", disabled: true },
        ]}
        hint="Chọn một."
      />,
    );
    expect(select).toContain("<select");
    expect(select).toContain('<option value="news">Tin tức</option>');
    expect(select).toContain('disabled=""');
    expect(select).toContain("appearance-none");
    expect(select).toContain("m6 9 6 6 6-6");
  });

  it("renders Radix Checkbox and RadioGroup with labels, descriptions and group roles", () => {
    const checkbox = render(
      <Checkbox
        label="Đồng ý nguyên tắc"
        description="Không chia sẻ dữ liệu."
        error="Cần đồng ý."
        required
      />,
    );
    expect(checkbox).toContain('role="checkbox"');
    expect(checkbox).toContain('aria-checked="false"');
    expect(checkbox).toContain('aria-invalid="true"');
    expect(checkbox).toContain("before:-inset-3");
    const checkboxId = /id="([^"]+)"/.exec(checkbox)?.[1];
    expect(checkboxId).toBeTruthy();
    expect(checkbox).toContain(`aria-describedby="${checkboxId}-hint ${checkboxId}-error"`);
    expect(checkbox).toContain("Cần đồng ý.");

    const radio = render(
      <RadioGroup label="Chế độ" defaultValue="paper" hint="Đổi lại được.">
        <RadioItem value="paper" label="Trang giấy" description="Ban ngày." />
        <RadioItem value="night" label="Quán đêm" disabled />
      </RadioGroup>,
    );
    expect(radio).toContain('role="radiogroup"');
    expect(radio).toContain("aria-labelledby=");
    expect(radio).toContain('role="radio"');
    expect(radio).toContain('aria-checked="true"');
    expect(radio).toContain("Trang giấy");
    expect(radio).toContain('disabled=""');
  });

  it("renders closed Dialog/Sheet triggers with modal semantics and labelled content templates", () => {
    const dialog = render(
      <Dialog>
        <DialogTrigger>Mở</DialogTrigger>
        <DialogContent title="Lưu thay đổi?" description="Mô tả">
          Nội dung
        </DialogContent>
      </Dialog>,
    );
    expect(dialog).toContain('aria-haspopup="dialog"');
    expect(dialog).toContain('data-state="closed"');
    expect(dialog).not.toContain("ui-dialog-content");

    const sheet = render(
      <Sheet>
        <SheetTrigger>Mở bảng</SheetTrigger>
        <SheetContent side="bottom" title="Bộ lọc">
          Nội dung
        </SheetContent>
      </Sheet>,
    );
    expect(sheet).toContain('aria-haspopup="dialog"');
    expect(sheet).toContain('data-state="closed"');

    const dialogSource = read("src", "components", "ui", "dialog.tsx");
    expect(dialogSource).toContain("DialogPrimitive.Title");
    expect(dialogSource).toContain("DialogPrimitive.Description");
    expect(dialogSource).toContain("DialogPrimitive.Overlay");
    expect(dialogSource).toContain('closeLabel = "Đóng hộp thoại"');
    const sheetSource = read("src", "components", "ui", "sheet.tsx");
    expect(sheetSource).toContain("data-side={side}");
    expect(sheetSource).toContain('side === "bottom" && "rounded-t-[var(--radius-lg)]"');
    expect(sheetSource).toContain("ui-sheet-content");
  });

  it("renders Tabs, Dropdown and Tooltip triggers, with Radix-backed menu/tooltip templates", () => {
    const tabs = render(
      <Tabs defaultValue="24h" variant="segmented">
        <TabsList aria-label="Thời gian">
          <TabsTrigger value="24h">24 giờ</TabsTrigger>
          <TabsTrigger value="7d">7 ngày</TabsTrigger>
        </TabsList>
        <TabsContent value="24h">Nội dung 24 giờ</TabsContent>
      </Tabs>,
    );
    expect(tabs).toContain('role="tablist"');
    expect(tabs).toContain('role="tab"');
    expect(tabs).toContain('data-variant="segmented"');
    expect(tabs).toContain("Nội dung 24 giờ");

    const dropdown = render(
      <Dropdown>
        <DropdownTrigger>Mở menu</DropdownTrigger>
        <DropdownContent>
          <DropdownItem onSelect={() => undefined}>Mới nhất</DropdownItem>
        </DropdownContent>
      </Dropdown>,
    );
    expect(dropdown).toContain('aria-haspopup="menu"');
    expect(read("src", "components", "ui", "dropdown.tsx")).toContain("DropdownPrimitive.Portal");

    const tooltip = render(
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>Rê chuột</TooltipTrigger>
          <TooltipContent>Sao chép</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(tooltip).toContain("Rê chuột");
    const tooltipSource = read("src", "components", "ui", "tooltip.tsx");
    expect(tooltipSource).toContain("TooltipPrimitive.Portal");
    expect(tooltipSource).toContain("bg-[var(--color-inverse-surface)]");
    expect(tooltipSource).toContain("text-[var(--color-on-inverse)]");
  });

  it("keeps Toast semantics: 5s auto-hide, alert for errors, close button and labelled viewport", () => {
    const provider = render(
      <ToastProvider>
        <Toaster
          toasts={[
            { id: "t1", tone: "success", title: "Đã lưu" },
            { id: "t2", tone: "error", title: "Lỗi", description: "Thử lại." },
          ]}
          onDismiss={() => undefined}
        />
      </ToastProvider>,
    );
    expect(provider).toContain("Thông báo");
    const toastSource = read("src", "components", "ui", "toast.tsx");
    expect(toastSource).toContain("duration = 5000");
    expect(toastSource).toContain('item.tone === "error" ? "alert" : "status"');
    expect(toastSource).toContain('aria-label="Đóng thông báo"');
    expect(toastSource).toContain("z-[var(--z-toast)]");
    expect(toastSource).toContain("useToastQueue");
  });

  it("renders EmptyState with the matching Matchi scene, alt text and heading level", () => {
    const markup = render(
      <EmptyState
        scene="lost-404"
        title="Không tìm thấy trang"
        description="Có thể đường dẫn đã đổi."
        headingLevel="h3"
        action={<Button variant="secondary">Về trang chủ</Button>}
      />,
    );
    const scene = MASCOT_SCENES.find((item) => item.id === "lost-404");
    expect(scene).toBeDefined();
    expect(markup).toContain("<h3");
    expect(markup).toContain("Không tìm thấy trang");
    expect(markup).toContain("<img");
    expect(markup).toContain(`alt="${scene?.alt}"`);
    expect(markup).toContain('width="480"');
    expect(markup).toContain("Về trang chủ");
    expect(read("src", "components", "ui", "empty-state.tsx")).toContain("MASCOT_SCENES");
  });
});

describe("Core UI kit — token, accessibility & lab guardrails (P1-06)", () => {
  it("ships every required component module and exports it through the barrel", () => {
    const index = read("src", "components", "ui", "index.ts");
    for (const name of REQUIRED_COMPONENTS) {
      expect(index, name).toContain(name);
    }
    const files = new Set(uiFiles);
    for (const expected of [
      "button.tsx",
      "icon-button.tsx",
      "link.tsx",
      "tag.tsx",
      "stamp.tsx",
      "input.tsx",
      "textarea.tsx",
      "select.tsx",
      "checkbox.tsx",
      "radio.tsx",
      "dialog.tsx",
      "sheet.tsx",
      "dropdown.tsx",
      "tabs.tsx",
      "toast.tsx",
      "tooltip.tsx",
      "skeleton.tsx",
      "empty-state.tsx",
      "index.ts",
    ]) {
      expect(files.has(expected), expected).toBe(true);
    }
  });

  it("uses only semantic tokens — no hex, rgb/hsl literals or external URLs in components", () => {
    const forbidden = [/#[0-9a-f]{3,8}\b/i, /\brgba?\(/i, /\bhsla?\(/i, /https?:\/\//i];
    for (const { file, source } of uiSources) {
      const cleaned = source.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, "");
      for (const pattern of forbidden) {
        expect(cleaned, `${file} matches ${pattern}`).not.toMatch(pattern);
      }
      expect(source, file).not.toMatch(/dangerouslySetInnerHTML|<script|<style/i);
      expect(source, file).not.toMatch(
        /\b(?:bg|text|border)-(?:white|black|slate|gray|zinc|neutral|stone|red|green|blue|amber|yellow)-\d{2,3}\b/,
      );
      expect(source, file).not.toMatch(/\brounded-(?:2xl|3xl)\b/);
    }
    expect(uiCss).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(uiCss).not.toMatch(/\brgba?\(/i);
    expect(uiCss).not.toMatch(/https?:\/\//i);
    expect(globalsCss).toContain('@import "../styles/ui.css";');
  });

  it("marks interactive modules as client components and keeps Button SSR-friendly", () => {
    const clientModules = [
      "checkbox.tsx",
      "dialog.tsx",
      "dropdown.tsx",
      "field.tsx",
      "input.tsx",
      "radio.tsx",
      "select.tsx",
      "sheet.tsx",
      "tabs.tsx",
      "textarea.tsx",
      "toast.tsx",
      "tooltip.tsx",
    ];
    for (const name of clientModules) {
      const source = uiSources.find((entry) => entry.file === name)?.source ?? "";
      expect(source.startsWith('"use client";'), name).toBe(true);
    }
    const buttonSource = uiSources.find((entry) => entry.file === "button.tsx")?.source ?? "";
    expect(buttonSource.startsWith('"use client";')).toBe(false);
  });

  it("honours reduced motion and documents all component states in ui.css/base.css", () => {
    expect(uiCss).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(uiCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.ui-skeleton::after[\s\S]*animation: none !important/,
    );
    for (const className of [
      ".ui-overlay",
      ".ui-dialog-content",
      ".ui-sheet-content",
      ".ui-dropdown-content",
      ".ui-tooltip-content",
      ".ui-toast-root",
      ".ui-skeleton",
      ".ui-tabs-trigger--underline",
    ]) {
      expect(uiCss, className).toContain(className);
    }
    const baseCss = read("src", "styles", "base.css");
    expect(baseCss).toMatch(/:focus-visible\s*\{[\s\S]*outline:\s*2px solid var\(--color-focus\)/);
    expect(baseCss).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    const spinnerSource = read("src", "components", "ui", "spinner.tsx");
    expect(spinnerSource).toContain("animate-spin");
    expect(spinnerSource).toContain("motion-reduce:animate-none");
  });

  it("declares radix-ui in dependencies (per ADR-0001) without adding another UI library", () => {
    const pkg = JSON.parse(read("package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    expect(pkg.dependencies["radix-ui"]).toBeTruthy();
    const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
    expect(Object.keys(allDeps).filter((name) => name.startsWith("@radix-ui/"))).toHaveLength(0);
    expect(
      Object.keys(allDeps).filter((name) => /headless|mui|chakra|antd|shadcn/i.test(name)),
    ).toHaveLength(0);
  });

  it("exposes the full kit in /lab section 11 with interactive and static states", () => {
    expect(labSource).toContain("11 · Giao diện");
    expect(labSource).toContain("UiKitShowcase");
    const combinedLabSources = `${showcaseSource}\n${interactiveSource}`;
    for (const name of REQUIRED_COMPONENTS) {
      expect(combinedLabSources, name).toContain(name);
    }
    for (const expression of [
      "Dialog",
      "Sheet",
      "Dropdown",
      "Tabs",
      "Tooltip",
      "Toast",
      "Checkbox",
      "RadioGroup",
      "Tag",
      "onRemove",
    ]) {
      expect(interactiveSource, expression).toContain(expression);
    }
    expect(interactiveSource).toContain('"use client"');
  });
});
