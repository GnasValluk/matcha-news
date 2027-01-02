import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import { buildPagination } from "@/lib/pagination";
import {
  buildStudioPostsWorkflowNoticeHref,
  buildStudioReviewQueueHref,
  buildWorkflowActionOptions,
  canPerformWorkflowTransition,
  canRestoreWorkflowRevision,
  canSaveWorkflowRevision,
  formatWorkflowTimestamp,
  getEnabledWorkflowAction,
  getWorkflowNotice,
  hasActiveStudioReviewFilters,
  isAutoRevisionNote,
  isStudioReviewQueueStatus,
  parseStudioPostsWorkflowNotice,
  parseStudioReviewNotice,
  parseStudioReviewQueueParams,
  resolveWorkflowTransition,
  STUDIO_AUTO_REVISION_NOTES,
  STUDIO_MANUAL_REVISION_DEFAULT_NOTE,
  STUDIO_WORKFLOW_NOTICES,
  STUDIO_WORKFLOW_TRANSITION_ACTIONS,
  validateWorkflowSchedule,
  workflowIsoTimestamp,
  workflowLocalSchedule,
} from "@/features/studio/workflow-model";
import { parseStudioWorkflowInput } from "@/features/studio/workflow-schemas";
import {
  STUDIO_REVIEW_MAX_QUERY,
  STUDIO_REVIEW_NOTICE_PARAM,
  STUDIO_REVIEW_PATH,
  STUDIO_REVIEW_QUEUE_STATUSES,
  STUDIO_WORKFLOW_ACTIONS,
  STUDIO_WORKFLOW_NOTE_MAX,
  STUDIO_WORKFLOW_REVISION_NOTE_MAX,
  type StudioPostRevisionItem,
  type StudioPostWorkflowData,
  type StudioReviewQueueData,
  type StudioReviewQueueItem,
  type StudioWorkflowActionOption,
  type StudioWorkflowTransitionAction,
} from "@/features/studio/types";
import type { PostStatus } from "@/features/auth/permissions";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, replace: () => {}, push: () => {} }),
}));

import { StudioReviewView } from "@/features/studio/review-view";
import { StudioWorkflowPanel } from "@/features/studio/workflow-panel";

const POST_ID = "22222222-2222-4222-8222-222222222222";
const REVISION_ID = "55555555-5555-4555-8555-555555555555";
const actor = (role: AuthActor["role"], id = "u-ctv"): AuthActor => ({ id, role });

const ALL_TRANSITIONS: readonly StudioWorkflowTransitionAction[] = [
  "submit_review",
  "publish",
  "schedule",
  "request_changes",
  "unpublish",
  "archive",
];

const EXPECTED_MATRIX: Readonly<
  Record<PostStatus, Partial<Record<StudioWorkflowTransitionAction, PostStatus>>>
> = {
  draft: { submit_review: "in_review", schedule: "scheduled", archive: "archived" },
  in_review: {
    request_changes: "changes_requested",
    schedule: "scheduled",
    publish: "published",
    archive: "archived",
  },
  changes_requested: { submit_review: "in_review", archive: "archived" },
  scheduled: { publish: "published", archive: "archived" },
  published: { unpublish: "draft", archive: "archived" },
  archived: {},
};

function optionOf(
  options: readonly StudioWorkflowActionOption[],
  action: StudioWorkflowTransitionAction,
): StudioWorkflowActionOption {
  const option = options.find((item) => item.action === action);
  if (!option) throw new Error(`missing option ${action}`);
  return option;
}

describe("Ma trận chuyển trạng thái workflow (P3-07)", () => {
  it("mọi cặp trạng thái × hành động khớp bảng §8.1", () => {
    for (const status of Object.keys(EXPECTED_MATRIX) as PostStatus[]) {
      for (const action of ALL_TRANSITIONS) {
        expect(resolveWorkflowTransition(status, action), `${status} → ${action}`).toBe(
          EXPECTED_MATRIX[status][action] ?? null,
        );
      }
    }
  });

  it("STUDIO_WORKFLOW_TRANSITION_ACTIONS đủ 6 hành động chuyển trạng thái, không gồm lưu/khôi phục", () => {
    expect(STUDIO_WORKFLOW_TRANSITION_ACTIONS).toEqual([
      "submit_review",
      "publish",
      "schedule",
      "request_changes",
      "unpublish",
      "archive",
    ]);
    expect(STUDIO_WORKFLOW_TRANSITION_ACTIONS).not.toContain("save_revision");
    expect(STUDIO_WORKFLOW_TRANSITION_ACTIONS).not.toContain("restore_revision");
  });
});

describe("Phân quyền chuyển trạng thái theo vai trò (P3-07)", () => {
  it("contributor chỉ gửi duyệt (và gửi lại sau khi bị yêu cầu sửa), không publish/schedule", () => {
    const owner = actor("contributor", "u-ctv");
    for (const status of ["draft", "changes_requested"] as const) {
      const target = { authorId: "u-ctv", status };
      expect(canPerformWorkflowTransition(owner, target, "submit_review"), status).toBe(true);
      expect(canPerformWorkflowTransition(owner, target, "publish"), status).toBe(false);
      expect(canPerformWorkflowTransition(owner, target, "schedule"), status).toBe(false);
      expect(canPerformWorkflowTransition(owner, target, "request_changes"), status).toBe(false);
      expect(canPerformWorkflowTransition(owner, target, "unpublish"), status).toBe(false);
      expect(canPerformWorkflowTransition(owner, target, "archive"), status).toBe(false);
    }
    // Đã gửi duyệt rồi thì không gửi lại / không tự chuyển tiếp.
    expect(
      canPerformWorkflowTransition(owner, { authorId: "u-ctv", status: "in_review" }, "submit_review"),
    ).toBe(false);

    // Không phải bài của mình → không gửi duyệt được.
    expect(
      canPerformWorkflowTransition(
        owner,
        { authorId: "u-khac", status: "draft" },
        "submit_review",
      ),
    ).toBe(false);
  });

  it("contributor vẫn không publish được dù bài đã đủ điều kiện (publishReady=true)", () => {
    const options = buildWorkflowActionOptions({
      actor: actor("contributor", "u-ctv"),
      post: { authorId: "u-ctv", status: "draft" },
      publishReady: true,
    });
    const publish = optionOf(options, "publish");
    const schedule = optionOf(options, "schedule");
    expect(publish.disabled).toBe(true);
    expect(publish.disabledReason.length).toBeGreaterThan(10);
    expect(schedule.disabled).toBe(true);
    expect(optionOf(options, "submit_review").disabled).toBe(false);
  });

  it("author tự publish/schedule bài của mình, không yêu cầu sửa/gỡ/lưu trữ", () => {
    const author = actor("author", "u-author");
    const target = { authorId: "u-author", status: "in_review" as const };
    expect(canPerformWorkflowTransition(author, target, "publish")).toBe(true);
    expect(canPerformWorkflowTransition(author, target, "schedule")).toBe(true);
    expect(canPerformWorkflowTransition(author, target, "request_changes")).toBe(false);
    expect(canPerformWorkflowTransition(author, target, "unpublish")).toBe(false);
    expect(canPerformWorkflowTransition(author, target, "archive")).toBe(false);

    // Bài người khác → không publish.
    expect(
      canPerformWorkflowTransition(author, { authorId: "u-khac", status: "in_review" }, "publish"),
    ).toBe(false);

    // Bài của mình nhưng chưa đủ điều kiện → nút publish bị khoá kèm số mục còn thiếu.
    const notReady = buildWorkflowActionOptions({
      actor: author,
      post: { authorId: "u-author", status: "in_review" },
      publishReady: false,
      blockingCount: 3,
    });
    const publish = optionOf(notReady, "publish");
    expect(publish.disabled).toBe(true);
    expect(publish.disabledReason).toContain("3");
    expect(publish.disabledReason).toContain("xuất bản");
    expect(optionOf(notReady, "schedule").disabled).toBe(true);

    const ready = buildWorkflowActionOptions({
      actor: author,
      post: { authorId: "u-author", status: "in_review" },
      publishReady: true,
    });
    expect(optionOf(ready, "publish").disabled).toBe(false);
    expect(optionOf(ready, "schedule").disabled).toBe(false);
  });

  it("editor/admin chuyển được mọi bước hợp lệ; gỡ xuất bản chỉ editor+", () => {
    for (const role of ["editor", "admin"] as const) {
      const editor = actor(role, "u-ed");
      const inReview = { authorId: "u-ctv", status: "in_review" as const };
      for (const action of ["request_changes", "schedule", "publish", "archive"] as const) {
        expect(canPerformWorkflowTransition(editor, inReview, action), `${role}:${action}`).toBe(
          true,
        );
      }
      expect(canPerformWorkflowTransition(editor, inReview, "submit_review")).toBe(true);

      // Quyền chỉ xét vai trò + trạng thái bài; ma trận bước chuyển chặn ở
      // `resolveWorkflowTransition` (gỡ xuất bản chỉ hợp lệ từ `published`).
      const published = { authorId: "u-ctv", status: "published" as const };
      expect(canPerformWorkflowTransition(editor, published, "unpublish")).toBe(true);
      expect(canPerformWorkflowTransition(editor, published, "archive")).toBe(true);
      expect(resolveWorkflowTransition("published", "publish")).toBeNull();
      expect(resolveWorkflowTransition("in_review", "unpublish")).toBeNull();

      const scheduled = { authorId: "u-ctv", status: "scheduled" as const };
      expect(canPerformWorkflowTransition(editor, scheduled, "publish")).toBe(true);
      expect(canPerformWorkflowTransition(editor, scheduled, "archive")).toBe(true);
      expect(resolveWorkflowTransition("scheduled", "unpublish")).toBeNull();
    }
  });

  it("archived không chuyển đi đâu được; reader không thao tác được gì", () => {
    const editor = actor("editor", "u-ed");
    const archived = { authorId: "u-ctv", status: "archived" as const };
    expect(canPerformWorkflowTransition(editor, archived, "submit_review")).toBe(false);
    expect(canPerformWorkflowTransition(editor, archived, "publish")).toBe(false);
    expect(canPerformWorkflowTransition(editor, archived, "schedule")).toBe(false);
    for (const action of ALL_TRANSITIONS) {
      expect(resolveWorkflowTransition("archived", action), action).toBeNull();
    }
    const enabled = buildWorkflowActionOptions({
      actor: editor,
      post: archived,
      publishReady: true,
    });
    expect(enabled.every((option) => option.disabled)).toBe(true);
    expect(enabled.every((option) => option.disabledReason.startsWith("Không áp dụng cho trạng thái"))).toBe(true);

    // Contributor cũng bị chặn ở mọi hành động khi bài đã lưu trữ.
    const contributorArchived = actor("contributor", "u-ctv");
    for (const action of ALL_TRANSITIONS) {
      expect(canPerformWorkflowTransition(contributorArchived, archived, action), action).toBe(false);
    }

    const reader = actor("reader", "u-reader");
    const draft = { authorId: "u-reader", status: "draft" as const };
    for (const action of ALL_TRANSITIONS) {
      expect(canPerformWorkflowTransition(reader, draft, action), action).toBe(false);
    }
  });

  it("options đủ 6 hành động, đúng tone/requiresNote/requiresSchedule/confirm và lý do khoá", () => {
    const options = buildWorkflowActionOptions({
      actor: actor("editor", "u-ed"),
      post: { authorId: "u-ctv", status: "in_review" },
      publishReady: false,
      blockingCount: 2,
    });
    expect(options.map((item) => item.action)).toEqual(ALL_TRANSITIONS);
    expect(optionOf(options, "request_changes")).toMatchObject({
      requiresNote: true,
      requiresSchedule: false,
      confirm: false,
      tone: "secondary",
      disabled: false,
    });
    expect(optionOf(options, "schedule")).toMatchObject({
      requiresSchedule: true,
      disabled: true,
    });
    expect(optionOf(options, "publish")).toMatchObject({ confirm: true, disabled: true });
    expect(optionOf(options, "archive")).toMatchObject({ confirm: true, tone: "danger", disabled: false });
    // submit_review không áp dụng cho in_review kể cả editor (state chặn trước quyền).
    const submit = optionOf(options, "submit_review");
    expect(submit.disabled).toBe(true);
    expect(submit.disabledReason).toContain("Không áp dụng cho trạng thái");

    expect(getEnabledWorkflowAction(options, "request_changes")?.label).toBe("Yêu cầu chỉnh sửa");
    expect(getEnabledWorkflowAction(options, "publish")).toBeNull();
  });

  it("lưu/khôi phục phiên bản theo post:edit (contributor chỉ bài mình ở draft/changes_requested)", () => {
    expect(
      canSaveWorkflowRevision(actor("contributor", "u-ctv"), { authorId: "u-ctv", status: "draft" }),
    ).toBe(true);
    expect(
      canRestoreWorkflowRevision(actor("contributor", "u-ctv"), {
        authorId: "u-ctv",
        status: "changes_requested",
      }),
    ).toBe(true);
    expect(
      canSaveWorkflowRevision(actor("contributor", "u-ctv"), {
        authorId: "u-ctv",
        status: "in_review",
      }),
    ).toBe(false);
    expect(
      canSaveWorkflowRevision(actor("contributor", "u-khac"), {
        authorId: "u-ctv",
        status: "draft",
      }),
    ).toBe(false);
    expect(
      canSaveWorkflowRevision(actor("editor", "u-ed"), { authorId: "u-ctv", status: "published" }),
    ).toBe(true);
    expect(
      canSaveWorkflowRevision(actor("editor", "u-ed"), { authorId: "u-ctv", status: "archived" }),
    ).toBe(false);
  });
});

describe("Lên lịch xuất bản & ghi chú tự động (P3-07)", () => {
  const NOW = new Date("2026-12-22T03:00:00.000Z"); // 10:00 giờ Việt Nam

  it("validateWorkflowSchedule: rỗng, sai định dạng, quá khứ, hiện tại, quá 730 ngày đều bị chặn", () => {
    for (const raw of ["", "   ", "22/12/2026 10:00", "2026-12-22T10:00:00Z", "2026-02-31T10:00"]) {
      const result = validateWorkflowSchedule(raw, NOW);
      expect(result.ok, raw).toBe(false);
      if (!result.ok) expect(result.message.length).toBeGreaterThan(10);
    }
    const past = validateWorkflowSchedule("2026-12-22T09:59", NOW);
    expect(past.ok).toBe(false);
    if (!past.ok) expect(past.message).toContain("tương lai");
    const exact = validateWorkflowSchedule("2026-12-22T10:00", NOW);
    expect(exact.ok).toBe(false);

    const tooFar = validateWorkflowSchedule("2028-12-22T10:00", NOW);
    expect(tooFar.ok).toBe(false);
    if (!tooFar.ok) expect(tooFar.message).toContain("730");

    const ok = validateWorkflowSchedule("2026-12-25T09:30", NOW);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.scheduledForLocal).toBe("2026-12-25T09:30");
      expect(ok.date.toISOString()).toBe("2026-12-25T02:30:00.000Z");
    }
  });

  it("phân biệt ghi chú tự động với ghi chú lưu tay", () => {
    for (const note of Object.values(STUDIO_AUTO_REVISION_NOTES)) {
      expect(isAutoRevisionNote(note), note).toBe(true);
      expect(isAutoRevisionNote(` ${note} `), note).toBe(true);
    }
    expect(isAutoRevisionNote(STUDIO_MANUAL_REVISION_DEFAULT_NOTE)).toBe(false);
    expect(isAutoRevisionNote("Bản nháp trước khi sửa mở bài")).toBe(false);
    expect(isAutoRevisionNote("")).toBe(false);
    expect(isAutoRevisionNote(null)).toBe(false);
  });

  it("định dạng thời gian thuần nhận Date, null → — / rỗng", () => {
    expect(formatWorkflowTimestamp(null)).toBe("—");
    expect(formatWorkflowTimestamp(new Date("2026-12-22T03:00:00.000Z"))).toBe("22/12/2026 · 10:00");
    expect(workflowIsoTimestamp(null)).toBe("");
    expect(workflowIsoTimestamp(new Date("2026-12-22T03:00:00.000Z"))).toBe(
      "2026-12-22T10:00:00+07:00",
    );
    expect(workflowLocalSchedule(null)).toBe("");
    expect(workflowLocalSchedule(new Date("2026-12-22T03:00:00.000Z"))).toBe("2026-12-22T10:00");
  });
});

describe("Thông báo & query param (P3-07)", () => {
  it("mọi hành động đều có thông báo tiếng Việt; parse/build ?cap-nhat= cho danh sách bài", () => {
    for (const action of STUDIO_WORKFLOW_ACTIONS) {
      expect(STUDIO_WORKFLOW_NOTICES[action].length, action).toBeGreaterThan(10);
      expect(getWorkflowNotice(action)).toBe(STUDIO_WORKFLOW_NOTICES[action]);
    }
    expect(buildStudioPostsWorkflowNoticeHref("submit_review")).toBe(
      "/studio/bai-viet?cap-nhat=submit_review",
    );
    expect(parseStudioPostsWorkflowNotice({ "cap-nhat": "publish" })).toBe("publish");
    expect(parseStudioPostsWorkflowNotice({ "cap-nhat": ["archive", "publish"] })).toBe("archive");
    for (const raw of [null, undefined, {}, { "cap-nhat": "bogus" }, { "cap-nhat": 42 }, "x"]) {
      expect(parseStudioPostsWorkflowNotice(raw)).toBeNull();
    }
  });

  it("parseStudioReviewQueueParams lenient: mặc định in_review, q gọn/cắt 100, page 1..9999", () => {
    expect(parseStudioReviewQueueParams(null)).toEqual({ status: "in_review", q: "", page: 1 });
    expect(parseStudioReviewQueueParams({})).toEqual({ status: "in_review", q: "", page: 1 });
    expect(parseStudioReviewQueueParams({ status: "published" })).toEqual({
      status: "in_review",
      q: "",
      page: 1,
    });
    for (const status of STUDIO_REVIEW_QUEUE_STATUSES) {
      expect(isStudioReviewQueueStatus(status), status).toBe(true);
      expect(parseStudioReviewQueueParams({ status }).status, status).toBe(status);
    }
    expect(isStudioReviewQueueStatus("published")).toBe(false);
    expect(
      parseStudioReviewQueueParams({
        status: ["scheduled", "draft"],
        q: "  trà   sữa \n mùa đông  ",
        page: "3",
      }),
    ).toEqual({ status: "scheduled", q: "trà sữa mùa đông", page: 3 });
    expect(parseStudioReviewQueueParams({ q: "x".repeat(200) }).q).toHaveLength(
      STUDIO_REVIEW_MAX_QUERY,
    );
    for (const page of ["0", "-1", "abc", "1.5"]) {
      expect(parseStudioReviewQueueParams({ page }).page, page).toBe(1);
    }
    expect(parseStudioReviewQueueParams({ page: "999999" }).page).toBe(9999);
  });

  it("buildStudioReviewQueueHref giữ filter + page + notice, bỏ mặc định", () => {
    expect(buildStudioReviewQueueHref({ status: "in_review", q: "" })).toBe(STUDIO_REVIEW_PATH);
    expect(buildStudioReviewQueueHref({ status: "in_review", q: "" }, 1)).toBe(STUDIO_REVIEW_PATH);
    expect(buildStudioReviewQueueHref({ status: "changes_requested", q: "trà sữa" }, 2)).toBe(
      "/studio/duyet-bai?status=changes_requested&q=tr%C3%A0+s%E1%BB%AFa&page=2",
    );
    expect(
      buildStudioReviewQueueHref({ status: "in_review", q: "" }, 1, "request_changes"),
    ).toBe(`/studio/duyet-bai?${STUDIO_REVIEW_NOTICE_PARAM}=request_changes`);
    expect(
      buildStudioReviewQueueHref({ status: "scheduled", q: "abc" }, 3, "publish"),
    ).toBe("/studio/duyet-bai?status=scheduled&q=abc&page=3&cap-nhat=publish");

    // cap-nhat không tính là bộ lọc đang bật.
    expect(hasActiveStudioReviewFilters({ status: "in_review", q: "" })).toBe(false);
    expect(hasActiveStudioReviewFilters({ status: "draft", q: "" })).toBe(true);
    expect(hasActiveStudioReviewFilters({ status: "in_review", q: "a" })).toBe(true);

    expect(parseStudioReviewNotice({ "cap-nhat": "archive" })).toBe("archive");
    expect(parseStudioReviewNotice({ "cap-nhat": ["publish"] })).toBe("publish");
    for (const raw of [null, {}, { "cap-nhat": "bogus" }, { "cap-nhat": 1 }]) {
      expect(parseStudioReviewNotice(raw)).toBeNull();
    }
  });
});

describe("parseStudioWorkflowInput — Zod strict ở biên (P3-07)", () => {
  it("nhận payload hợp lệ và chỉ trả về trường allowlist theo hành động", () => {
    expect(
      parseStudioWorkflowInput({ postId: POST_ID, action: "submit_review", note: "  gửi duyệt  " }),
    ).toEqual({
      ok: true,
      value: { postId: POST_ID, action: "submit_review", note: "gửi duyệt" },
    });
    expect(
      parseStudioWorkflowInput({
        postId: POST_ID,
        action: "save_revision",
        note: "Bản trước khi sửa mở bài",
      }),
    ).toEqual({
      ok: true,
      value: {
        postId: POST_ID,
        action: "save_revision",
        note: "Bản trước khi sửa mở bài",
      },
    });
    expect(parseStudioWorkflowInput({ postId: POST_ID, action: "save_revision" })).toEqual({
      ok: true,
      value: { postId: POST_ID, action: "save_revision" },
    });
    expect(
      parseStudioWorkflowInput({
        postId: POST_ID,
        action: "schedule",
        scheduledForLocal: "2026-12-25T09:30",
        revisionId: REVISION_ID,
      }),
    ).toEqual({
      ok: true,
      value: {
        postId: POST_ID,
        action: "schedule",
        scheduledForLocal: "2026-12-25T09:30",
      },
    });
    expect(
      parseStudioWorkflowInput({
        postId: POST_ID,
        action: "restore_revision",
        revisionId: REVISION_ID,
      }),
    ).toEqual({
      ok: true,
      value: { postId: POST_ID, action: "restore_revision", revisionId: REVISION_ID },
    });
  });

  it("từ chối mọi trường quyền/nội dung/trạng thái lạ client gửi kèm (strict)", () => {
    const extras: Record<string, unknown> = {
      status: "published",
      authorId: "u-khac",
      editorId: "u-ed",
      role: "admin",
      publishedAt: "2026-01-01T00:00:00Z",
      contentJson: { type: "doc", content: [] },
      contentVersion: 3,
      slug: "slug-moi",
      scheduledFor: "2026-12-25T09:30",
      redirectTo: "/studio",
    };
    for (const [key, value] of Object.entries(extras)) {
      const result = parseStudioWorkflowInput({
        postId: POST_ID,
        action: "submit_review",
        [key]: value,
      });
      expect(result.ok, key).toBe(false);
      if (!result.ok) {
        expect(result.message.length, key).toBeGreaterThan(5);
        expect(result.fieldErrors, key).toBeUndefined();
      }
    }
  });

  it("từ chối payload rác, postId/action/revisionId sai và giới hạn độ dài ghi chú", () => {
    const cases: unknown[] = [
      null,
      undefined,
      "payload",
      [],
      {},
      { postId: "post-1", action: "publish" },
      { postId: POST_ID, action: "delete_post" },
      { postId: POST_ID, action: "publish", revisionId: "rev-1" },
      { postId: POST_ID, action: "publish", note: 42 },
      { postId: POST_ID, action: "publish", note: "x".repeat(STUDIO_WORKFLOW_NOTE_MAX + 1) },
      {
        postId: POST_ID,
        action: "save_revision",
        note: "x".repeat(STUDIO_WORKFLOW_REVISION_NOTE_MAX + 1),
      },
    ];
    for (const input of cases) {
      const result = parseStudioWorkflowInput(input);
      expect(result.ok, JSON.stringify(input)?.slice(0, 80)).toBe(false);
    }
    const tooLong = parseStudioWorkflowInput({
      postId: POST_ID,
      action: "save_revision",
      note: "x".repeat(STUDIO_WORKFLOW_REVISION_NOTE_MAX + 1),
    });
    if (!tooLong.ok) expect(tooLong.fieldErrors?.note).toBeTruthy();

    // Ghi chú đúng 300 ký tự cho lưu tay vẫn hợp lệ.
    expect(
      parseStudioWorkflowInput({
        postId: POST_ID,
        action: "save_revision",
        note: "x".repeat(STUDIO_WORKFLOW_REVISION_NOTE_MAX),
      }).ok,
    ).toBe(true);
  });

  it("request_changes bắt buộc có phản hồi; schedule bắt buộc giờ hợp lệ; restore cần revisionId", () => {
    const missingNote = parseStudioWorkflowInput({ postId: POST_ID, action: "request_changes" });
    expect(missingNote.ok).toBe(false);
    if (!missingNote.ok) expect(missingNote.fieldErrors?.note).toBeTruthy();
    const blankNote = parseStudioWorkflowInput({
      postId: POST_ID,
      action: "request_changes",
      note: "   ",
    });
    expect(blankNote.ok).toBe(false);
    if (!blankNote.ok) expect(blankNote.fieldErrors?.note).toBeTruthy();

    for (const scheduledForLocal of ["", "22/12/2026 10:00", "2026-02-31T10:00", "2026-12-22T10:00:00Z"]) {
      const result = parseStudioWorkflowInput({
        postId: POST_ID,
        action: "schedule",
        scheduledForLocal,
      });
      expect(result.ok, scheduledForLocal).toBe(false);
      if (!result.ok) expect(result.fieldErrors?.scheduledForLocal, scheduledForLocal).toBeTruthy();
    }

    const missingRevision = parseStudioWorkflowInput({
      postId: POST_ID,
      action: "restore_revision",
    });
    expect(missingRevision.ok).toBe(false);
    if (!missingRevision.ok) expect(missingRevision.fieldErrors?.revisionId).toBeTruthy();
  });
});

/* -------------------------------------------------------------------------- */
/* SSR views                                                                  */
/* -------------------------------------------------------------------------- */

function makeOption(
  action: StudioWorkflowTransitionAction,
  overrides: Partial<StudioWorkflowActionOption> = {},
): StudioWorkflowActionOption {
  return {
    action,
    label: {
      submit_review: "Gửi duyệt",
      publish: "Xuất bản",
      schedule: "Lên lịch xuất bản",
      request_changes: "Yêu cầu chỉnh sửa",
      unpublish: "Gỡ xuất bản",
      archive: "Lưu trữ",
    }[action],
    description: "Mô tả thao tác.",
    tone: "primary",
    requiresNote: false,
    requiresSchedule: false,
    confirm: false,
    disabled: false,
    disabledReason: "",
    ...overrides,
  };
}

function makeRevision(overrides: Partial<StudioPostRevisionItem> = {}): StudioPostRevisionItem {
  return {
    id: REVISION_ID,
    title: "Trà sữa mùa đông Hà Nội",
    changeNote: STUDIO_AUTO_REVISION_NOTES.submit_review,
    editorName: "Biên Tập Mẫu",
    createdAtLabel: "22/12/2026 10:00",
    createdAtIso: "2026-12-22T10:00:00+07:00",
    wordCount: 420,
    isAuto: true,
    ...overrides,
  };
}

function makeWorkflowData(
  overrides: Partial<StudioPostWorkflowData> = {},
): StudioPostWorkflowData {
  return {
    ok: true,
    actions: [
      makeOption("submit_review"),
      makeOption("publish", {
        tone: "secondary",
        confirm: true,
        disabled: true,
        disabledReason: "Còn 2 mục bắt buộc chưa đạt trước khi xuất bản.",
      }),
    ],
    revisions: [
      makeRevision(),
      makeRevision({
        id: "66666666-6666-4666-8666-666666666666",
        changeNote: "Bản trước khi sửa mở bài",
        editorName: "Cộng Tác Viên Mẫu",
        isAuto: false,
        wordCount: 395,
      }),
    ],
    revisionsOk: true,
    feedback: {
      note: "Mở bài cần thêm số liệu và nguồn kiểm chứng.",
      actorName: "Biên Tập Mẫu",
      createdAtLabel: "22/12/2026 09:30",
      createdAtIso: "2026-12-22T09:30:00+07:00",
    },
    feedbackOk: true,
    publishReady: false,
    blockingLabels: ["Mô tả SEO", "Ảnh OG"],
    canSaveRevision: true,
    canRestoreRevision: true,
    scheduledForLocal: "",
    ...overrides,
  };
}

describe("StudioWorkflowPanel SSR (P3-07)", () => {
  it("hiển thị trạng thái, phản hồi biên tập, điều kiện xuất bản, nút thao tác kèm lý do khoá", () => {
    const html = renderToStaticMarkup(
      <StudioWorkflowPanel postId={POST_ID} postStatus="changes_requested" workflow={makeWorkflowData()} />,
    );
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(0);
    expect(html).toContain("Xuất bản &amp; phiên bản");
    expect(html).toContain("Cần chỉnh sửa");
    expect(html).toContain("Phản hồi biên tập gần nhất");
    expect(html).toContain("Mở bài cần thêm số liệu và nguồn kiểm chứng.");
    expect(html).toContain("Biên Tập Mẫu");
    expect(html).toContain('dateTime="2026-12-22T09:30:00+07:00"');
    expect(html).toContain("Còn 2 mục bắt buộc chưa đạt trước khi xuất bản:");
    expect(html).toContain("Mô tả SEO");
    expect(html).toContain("Ảnh OG");
    expect(html).toContain("Gửi duyệt");
    expect(html).toContain("Xuất bản");
    expect(html).toContain("Còn 2 mục bắt buộc chưa đạt trước khi xuất bản.");
    expect(html).toContain('aria-describedby="workflow-option-publish-reason"');
    expect(html).not.toContain("matchi-scene");
    expect(html).not.toContain("Duyệt bài");
  });

  it("lịch sử phiên bản: ghi chú, nhãn Tự động/Thủ công, người lưu, thời gian, từ, nút khôi phục", () => {
    const html = renderToStaticMarkup(
      <StudioWorkflowPanel postId={POST_ID} postStatus="draft" workflow={makeWorkflowData()} />,
    );
    expect(html).toContain("Phiên bản &amp; lịch sử");
    expect(html).toContain("2 phiên bản gần nhất");
    expect(html).toContain(STUDIO_AUTO_REVISION_NOTES.submit_review);
    expect(html).toContain("Bản trước khi sửa mở bài");
    expect(html).toContain(">Tự động</span>");
    expect(html).toContain(">Thủ công</span>");
    expect(html).toContain("420 từ");
    expect(html).toContain("395 từ");
    expect(html).toContain("Lưu phiên bản");
    expect(html).toContain("Ghi chú phiên bản (tùy chọn)");
    expect(html).toContain("Khôi phục");
    expect(html.match(/Khôi phục<\/button>/g) ?? []).toHaveLength(2);
    expect(html).not.toContain("Xác nhận khôi phục");
  });

  it("khi không đủ quyền lưu/khôi phục thì ẩn form lưu và nút khôi phục", () => {
    const html = renderToStaticMarkup(
      <StudioWorkflowPanel
        postId={POST_ID}
        postStatus="in_review"
        workflow={makeWorkflowData({ canSaveRevision: false, canRestoreRevision: false, publishReady: true, blockingLabels: [] })}
      />,
    );
    expect(html).not.toContain("Lưu phiên bản");
    expect(html).not.toContain("Khôi phục");
    expect(html).toContain("Đã đạt đủ các mục bắt buộc để xuất bản hoặc lên lịch.");
  });

  it("trạng thái lỗi từng phần và dữ liệu rỗng hiện thông báo trung thực, không bịa dữ liệu", () => {
    const failed = renderToStaticMarkup(
      <StudioWorkflowPanel
        postId={POST_ID}
        postStatus="draft"
        workflow={makeWorkflowData({
          ok: false,
          actions: [],
          revisionsOk: false,
          revisions: [],
          feedback: null,
          feedbackOk: false,
          blockingLabels: [],
          canSaveRevision: false,
          canRestoreRevision: false,
        })}
      />,
    );
    expect(failed).toContain("Chưa tải được phản hồi biên tập từ máy chủ");
    expect(failed).toContain("Chưa tải được trạng thái quy trình xuất bản");
    expect(failed).toContain("Chưa tải được lịch sử phiên bản từ máy chủ");
    expect(failed).toContain("Chưa tải được lịch sử");
    expect(failed).not.toContain("Chưa có phiên bản nào được lưu");

    const empty = renderToStaticMarkup(
      <StudioWorkflowPanel
        postId={POST_ID}
        postStatus="draft"
        workflow={makeWorkflowData({ revisions: [], feedback: null })}
      />,
    );
    expect(empty).toContain("0 phiên bản gần nhất");
    expect(empty).toContain("Chưa có phiên bản nào được lưu.");
    expect(empty).not.toContain("Phản hồi biên tập gần nhất");
    expect(empty).not.toContain("Chưa tải được phản hồi biên tập");
  });
});

function makeQueueItem(
  index: number,
  overrides: Partial<StudioReviewQueueItem> = {},
): StudioReviewQueueItem {
  return {
    id: `77777777-7777-4777-8777-77777777777${index}`,
    slug: `bai-cho-duyet-${index}`,
    title: `Bài chờ duyệt ${index}`,
    dek: "Mô tả ngắn của bài chờ duyệt.",
    status: "in_review",
    authorName: "Cộng Tác Viên Mẫu",
    categoryName: "Công nghệ",
    updatedAtLabel: "22/12/2026 10:00",
    updatedAtIso: "2026-12-22T10:00:00+07:00",
    scheduledForLabel: "Chưa đặt lịch",
    scheduledForIso: "",
    scheduledForLocal: "",
    editHref: `/studio/bai-viet/77777777-7777-4777-8777-77777777777${index}`,
    publishReady: false,
    blockingCount: 1,
    blockingLabels: ["Ảnh OG"],
    actions: [
      makeOption("request_changes", { requiresNote: true, tone: "secondary" }),
      makeOption("publish", {
        confirm: true,
        disabled: true,
        disabledReason: "Còn 1 mục bắt buộc chưa đạt trước khi xuất bản.",
      }),
      makeOption("archive", {
        tone: "danger",
        confirm: true,
        disabled: true,
        disabledReason: "Không áp dụng cho trạng thái “Đang chờ duyệt”.",
      }),
    ],
    ...overrides,
  };
}

function makeQueueData(overrides: Partial<StudioReviewQueueData> = {}): StudioReviewQueueData {
  const items = overrides.items ?? [makeQueueItem(1)];
  const total = overrides.meta?.totalItems ?? items.length;
  return {
    ok: true,
    forbidden: false,
    items,
    meta: buildPagination(total, { page: 1, pageSize: 10 }),
    filters: { status: "in_review", q: "" },
    counts: { in_review: 12, changes_requested: 2, scheduled: 1, draft: 5 },
    ...overrides,
  };
}

describe("StudioReviewView SSR (P3-07)", () => {
  it("một main/h1, tab trạng thái kèm số lượng, form GET thật, thẻ bài kèm điều kiện và thao tác", () => {
    const data = makeQueueData({
      items: [makeQueueItem(1), makeQueueItem(2)],
      meta: buildPagination(12, { page: 2, pageSize: 10 }),
    });
    const html = renderToStaticMarkup(<StudioReviewView data={data} />);
    expect(html.match(/<main\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain("Duyệt bài");
    expect(html).toContain('aria-label="Trạng thái hàng đợi duyệt"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("Chờ duyệt");
    expect(html).toContain("Cần chỉnh sửa");
    expect(html).toContain("Đã lên lịch");
    expect(html).toContain("Bản nháp");
    expect(html).toContain('href="/studio/duyet-bai?status=changes_requested"');
    expect(html).toContain('href="/studio/duyet-bai?status=scheduled"');
    expect(html).toContain('href="/studio/duyet-bai?status=draft"');
    expect(html).toContain('action="/studio/duyet-bai"');
    expect(html).toContain('method="get"');
    expect(html).toContain('name="q"');
    expect(html).not.toContain('name="status"');
    expect(html).toContain("Bài chờ duyệt 1");
    expect(html).toContain(`href="/studio/bai-viet/77777777-7777-4777-8777-777777777771"`);
    expect(html).toContain("Mở trong trình soạn thảo");
    expect(html).toContain("Tác giả: Cộng Tác Viên Mẫu");
    expect(html).toContain("Chuyên mục: Công nghệ");
    expect(html).toContain("Còn 1 mục bắt buộc chưa đạt trước khi xuất bản:");
    expect(html).toContain("Yêu cầu chỉnh sửa");
    // Compact ẩn hành động không áp dụng cho trạng thái hiện tại.
    expect(html).not.toContain("Lưu trữ");
    expect(html).toContain("Hiển thị 11–12 trên tổng 12 bài viết.");
    expect(html).toContain('aria-label="Phân trang hàng đợi duyệt"');
    expect(html).toContain('aria-label="Trang 1"');
    expect(html).toContain('href="/studio/duyet-bai"');
    expect(html).not.toContain("matchi-scene");
  });

  it("hiện banner thông báo sau thao tác (từ ?cap-nhat=) và giữ filter khi đổi trạng thái", () => {
    const html = renderToStaticMarkup(
      <StudioReviewView
        data={makeQueueData({
          filters: { status: "in_review", q: "matcha" },
          meta: buildPagination(1, { page: 1, pageSize: 10 }),
        })}
        notice="request_changes"
      />,
    );
    expect(html).toContain(STUDIO_WORKFLOW_NOTICES.request_changes);
    expect(html).not.toContain('name="status"');
    expect(html).toContain('value="matcha"');
    expect(html).toContain("Đang áp dụng bộ lọc.");
    expect(html).toContain('href="/studio/duyet-bai?status=changes_requested&amp;q=matcha"');
    expect(html).toContain("Xoá bộ lọc");

    // Tab khác mặc định mới cần hidden status để form GET giữ trạng thái.
    const draftTab = renderToStaticMarkup(
      <StudioReviewView
        data={makeQueueData({
          filters: { status: "draft", q: "nhap" },
          meta: buildPagination(0, { page: 1, pageSize: 10 }),
          items: [],
        })}
      />,
    );
    expect(draftTab).toContain('name="status"');
    expect(draftTab).toContain('value="draft"');
    expect(draftTab).toContain('value="nhap"');
    expect(draftTab).toContain("Không có bài nào khớp từ khoá");
  });

  it("rỗng: EmptyState Matchi tuỳ tab; tìm không khớp có nút xoá từ khoá", () => {
    const empty = renderToStaticMarkup(
      <StudioReviewView
        data={makeQueueData({
          items: [],
          meta: buildPagination(0, { page: 1, pageSize: 10 }),
          counts: { in_review: 0, changes_requested: 0, scheduled: 0, draft: 0 },
        })}
      />,
    );
    expect(empty).toContain("Chưa có bài nào đang chờ duyệt");
    expect(empty).toContain("matchi-scene-search-empty.svg");
    expect(empty).toContain("Hàng đợi biên tập");
    expect(empty).not.toContain("Hiển thị");

    const noMatch = renderToStaticMarkup(
      <StudioReviewView
        data={makeQueueData({
          items: [],
          filters: { status: "in_review", q: "khongco" },
          meta: buildPagination(0, { page: 1, pageSize: 10 }),
        })}
      />,
    );
    expect(noMatch).toContain("Không có bài nào khớp từ khoá");
    expect(noMatch).toContain("Xoá từ khoá");
    expect(noMatch).toContain("matchi-scene-search-empty.svg");
  });

  it("không đủ quyền hoặc lỗi DB: nói rõ, không hiện tab/empty state giả", () => {
    const forbidden = renderToStaticMarkup(
      <StudioReviewView data={makeQueueData({ ok: false, forbidden: true, items: [] })} />,
    );
    expect(forbidden).toContain("Bạn không đủ quyền xem hàng đợi duyệt bài.");
    expect(forbidden).not.toContain("Trạng thái hàng đợi duyệt");
    expect(forbidden).not.toContain("matchi-scene");

    const failed = renderToStaticMarkup(
      <StudioReviewView data={makeQueueData({ ok: false, forbidden: false, items: [] })} />,
    );
    expect(failed).toContain("Chưa tải được hàng đợi duyệt từ cơ sở dữ liệu.");
    expect(failed).not.toContain("Chưa có bài nào đang chờ duyệt");
    expect(failed).not.toContain("matchi-scene");
  });
});
