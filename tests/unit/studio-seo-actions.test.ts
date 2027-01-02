import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import type {
  StudioSeoError,
  StudioSeoSaveRequest,
  StudioSeoSaveResult,
} from "@/features/studio/types";

const POST_ID = "22222222-2222-4222-8222-222222222222";
const COVER_ID = "33333333-3333-4333-8333-333333333333";
const OG_ID = "44444444-4444-4444-8444-444444444444";

const VALID_DESCRIPTION =
  "Trà sữa mùa đông ở Hà Nội được nhiều bạn trẻ yêu thích bởi vị ấm, dễ uống. Dưới đây là kinh nghiệm chọn quán ngon, topping phù hợp và cách giữ ấm khi dạo phố.";

function makePayload(overrides: Record<string, unknown> = {}) {
  return {
    postId: POST_ID,
    slug: "tra-sua-mua-dong",
    seoTitle: "  Trà sữa mùa đông Hà Nội  ",
    seoDescription: `  ${VALID_DESCRIPTION}  `,
    focusKeyword: "  trà sữa mùa đông  ",
    secondaryKeywords: ["  Hà Nội  ", "hà nội"],
    articleType: "explainer",
    keyTakeaways: ["  Ý một  ", "Ý hai", "Ý ba"],
    sources: [
      {
        title: "  Báo A  ",
        url: "  https://example.com/a  ",
        publisher: "  Báo A  ",
        accessedAt: "  2026-12-20  ",
      },
    ],
    faq: [{ question: "  Hỏi?  ", answer: "  Đáp.  " }],
    canonicalUrl: "  https://matchanews.example/bai-viet/tra-sua-mua-dong/?utm_source=fb  ",
    noindex: false,
    coverMediaId: COVER_ID,
    ogMediaId: OG_ID,
    scheduledForLocal: "2026-12-25T09:30",
    ...overrides,
  };
}

function makeSuccess(): Extract<StudioSeoSaveResult, { ok: true }> {
  const normalized = {
    slug: "tra-sua-mua-dong",
    seoTitle: "Trà sữa mùa đông Hà Nội",
    seoDescription: VALID_DESCRIPTION,
    focusKeyword: "trà sữa mùa đông",
    secondaryKeywords: ["Hà Nội"],
    articleType: "explainer" as const,
    keyTakeaways: ["Ý một", "Ý hai", "Ý ba"],
    sources: [
      {
        title: "Báo A",
        url: "https://example.com/a",
        publisher: "Báo A",
        accessedAt: "2026-12-20",
      },
    ],
    faq: [{ question: "Hỏi?", answer: "Đáp." }],
    canonicalUrl: "https://matchanews.example/bai-viet/tra-sua-mua-dong",
    noindex: false,
    coverMediaId: COVER_ID,
    ogMediaId: OG_ID,
    scheduledForLocal: "2026-12-25T09:30",
  };
  return {
    ok: true,
    slug: normalized.slug,
    previousSlug: "slug-cu",
    slugChanged: true,
    redirectCreated: true,
    scheduledForLocal: normalized.scheduledForLocal,
    canonicalUrl: normalized.canonicalUrl,
    normalized,
  };
}

interface ActionSetupOptions {
  role?: AuthActor["role"];
  requireUserError?: Error;
  mutationResult?: StudioSeoSaveResult;
  mutationError?: Error;
}

function setupAction(options: ActionSetupOptions = {}) {
  const state = {
    mutationCalls: [] as Array<{ actor: AuthActor; input: StudioSeoSaveRequest }>,
  };
  const user = {
    id: "u-ctv",
    email: "ctv@matchanews.example",
    profile: {
      id: "u-ctv",
      role: options.role ?? ("contributor" as AuthActor["role"]),
      username: "ctv_mau",
      displayName: "Cộng Tác Viên Mẫu",
      slug: "ctv-mau",
    },
  };
  vi.doMock("@/features/auth/session", () => ({
    requireStudioUser: async () => {
      if (options.requireUserError) throw options.requireUserError;
      return user;
    },
    toAuthActor: (value: typeof user) => ({ id: value.id, role: value.profile.role }),
  }));
  vi.doMock("@/features/studio/seo-mutations", () => ({
    saveStudioPostSeo: async (actorArg: AuthActor, input: StudioSeoSaveRequest) => {
      state.mutationCalls.push({ actor: actorArg, input });
      if (options.mutationError) throw options.mutationError;
      return options.mutationResult ?? makeSuccess();
    },
  }));
  return state;
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/features/auth/session");
  vi.doUnmock("@/features/studio/seo-mutations");
  vi.restoreAllMocks();
});

describe("saveStudioSeoAction — Server Action lưu cấu hình SEO (P3-06)", () => {
  it("requireStudioUser ném redirect/exception thì lan ra ngoài, không bị nuốt thành db_error", async () => {
    const redirectSentinel = new Error("NEXT_REDIRECT;replace;/dang-nhap");
    const state = setupAction({ requireUserError: redirectSentinel });
    const actions = await import("@/features/studio/seo-actions");
    await expect(actions.saveStudioSeoAction(makePayload())).rejects.toBe(redirectSentinel);
    expect(state.mutationCalls).toEqual([]);
  });

  it("payload sai hoặc kèm trường quyền/nội dung lạ → invalid_input, không gọi mutation", async () => {
    const state = setupAction();
    const actions = await import("@/features/studio/seo-actions");
    const invalidInputs: unknown[] = [
      null,
      "string",
      [],
      {},
      makePayload({ postId: "bad" }),
      makePayload({ role: "admin" }),
      makePayload({ status: "published" }),
      makePayload({ authorId: "u-khac" }),
      makePayload({ contentJson: { type: "doc", content: [] } }),
      makePayload({ contentVersion: 5 }),
      makePayload({ title: "x" }),
      makePayload({ slug: "Slug Sai" }),
      makePayload({ noindex: "false" }),
      makePayload({ scheduledForLocal: "ngay-mai" }),
    ];
    for (const input of invalidInputs) {
      const result = await actions.saveStudioSeoAction(input);
      expect(result.ok, JSON.stringify(input)?.slice(0, 100)).toBe(false);
      if (result.ok) continue;
      expect(result.error).toBe("invalid_input");
      expect(result.message).toMatch(/(?:chưa|không) hợp lệ/i);
      expect(result.message).not.toMatch(/Error:|postgres|stack/i);
    }
    expect(state.mutationCalls).toEqual([]);
  });

  it("lỗi theo ô từ Zod được trả về UI (gồm map scheduledForLocal → scheduledFor)", async () => {
    const state = setupAction();
    const actions = await import("@/features/studio/seo-actions");
    const result = await actions.saveStudioSeoAction(
      makePayload({
        slug: "Slug Sai",
        scheduledForLocal: "2026-02-31T10:00",
        sources: [{ title: "A", url: "ftp://example.com", publisher: "", accessedAt: "" }],
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("invalid_input");
    expect(result.fieldErrors?.slug).toBeTruthy();
    expect(result.fieldErrors?.scheduledFor).toBeTruthy();
    expect(result.fieldErrors?.sources).toBeTruthy();
    expect(state.mutationCalls).toEqual([]);
  });

  it("hợp lệ: chỉ chuyển actor đã xác thực + payload đã chuẩn hoá (trim/dedupe/canonical sạch)", async () => {
    const state = setupAction();
    const actions = await import("@/features/studio/seo-actions");
    const result = await actions.saveStudioSeoAction(makePayload());
    expect(result).toEqual(makeSuccess());
    expect(state.mutationCalls).toHaveLength(1);
    const [call] = state.mutationCalls;
    expect(call?.actor).toEqual({ id: "u-ctv", role: "contributor" });
    expect(call?.input).toEqual({
      postId: POST_ID,
      slug: "tra-sua-mua-dong",
      seoTitle: "Trà sữa mùa đông Hà Nội",
      seoDescription: VALID_DESCRIPTION,
      focusKeyword: "trà sữa mùa đông",
      secondaryKeywords: ["Hà Nội"],
      articleType: "explainer",
      keyTakeaways: ["Ý một", "Ý hai", "Ý ba"],
      sources: [
        {
          title: "Báo A",
          url: "https://example.com/a",
          publisher: "Báo A",
          accessedAt: "2026-12-20",
        },
      ],
      faq: [{ question: "Hỏi?", answer: "Đáp." }],
      canonicalUrl: "https://matchanews.example/bai-viet/tra-sua-mua-dong",
      noindex: false,
      coverMediaId: COVER_ID,
      ogMediaId: OG_ID,
      scheduledForLocal: "2026-12-25T09:30",
    });
  });

  it("mọi lỗi nghiệp vụ từ mutation được map sang thông báo tiếng Việt; giữ message/fieldErrors/blocking khi có", async () => {
    const expected: Record<StudioSeoError, RegExp> = {
      invalid_input: /chưa hợp lệ/i,
      forbidden: /không đủ quyền sửa cấu hình SEO/i,
      not_found: /không còn tồn tại/i,
      slug_taken: /Slug này đã được dùng/i,
      invalid_media: /Ảnh bìa hoặc ảnh OG không hợp lệ/i,
      invalid_schedule: /Thời gian lên lịch chưa hợp lệ/i,
      schedule_forbidden: /không đủ quyền lên lịch/i,
      not_ready: /chưa đạt đủ điều kiện bắt buộc/i,
      db_error: /Chưa lưu được cấu hình SEO lên máy chủ/i,
    };
    for (const error of Object.keys(expected) as StudioSeoError[]) {
      vi.resetModules();
      const extra =
        error === "not_ready"
          ? { blocking: ["lead", "meta"], fieldErrors: { scheduledFor: "Chưa sẵn sàng." }, message: "Còn 2 mục bắt buộc." }
          : error === "slug_taken"
            ? { fieldErrors: { slug: "Slug này đã được dùng cho bài viết khác." } }
            : {};
      const state = setupAction({
        mutationResult: { ok: false, error, ...extra },
      });
      const actions = await import("@/features/studio/seo-actions");
      const result = await actions.saveStudioSeoAction(makePayload());
      expect(result.ok, error).toBe(false);
      if (result.ok) continue;
      expect(result.error, error).toBe(error);
      if (extra.message) {
        expect(result.message, error).toBe(extra.message);
      } else {
        expect(result.message, error).toMatch(expected[error]);
      }
      expect(result.message, error).not.toMatch(/postgres|secret|stack|Error:/i);
      if (error === "not_ready") {
        expect(result.blocking).toEqual(["lead", "meta"]);
        expect(result.fieldErrors).toEqual({ scheduledFor: "Chưa sẵn sàng." });
      } else if (error === "slug_taken") {
        expect(result.fieldErrors).toEqual({ slug: "Slug này đã được dùng cho bài viết khác." });
        expect(result).not.toHaveProperty("blocking");
      } else {
        expect(result).not.toHaveProperty("fieldErrors");
        expect(result).not.toHaveProperty("blocking");
      }
      expect(state.mutationCalls).toHaveLength(1);
    }
  });

  it("mutation ném exception (mất DB đột ngột): trả db_error an toàn, chỉ log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("postgres://user:secret@example.invalid/db");
    setupAction({ mutationError: secret });
    const actions = await import("@/features/studio/seo-actions");
    const result = await actions.saveStudioSeoAction(makePayload());
    expect(result).toEqual({
      ok: false,
      error: "db_error",
      message: expect.stringContaining("Chưa lưu được cấu hình SEO lên máy chủ"),
    });
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] seo action failed (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});
