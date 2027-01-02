// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  StudioPostRevisionItem,
  StudioPostWorkflowData,
  StudioWorkflowActionOption,
  StudioWorkflowResult,
  StudioWorkflowTransitionAction,
} from "@/features/studio/types";
import {
  STUDIO_AUTO_REVISION_NOTES,
  STUDIO_WORKFLOW_NOTICES,
} from "@/features/studio/workflow-model";

const { actionMock, refreshMock } = vi.hoisted(() => ({
  actionMock: vi.fn(),
  refreshMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock("@/features/studio/workflow-actions", () => ({
  runStudioWorkflowAction: actionMock,
}));

import { StudioWorkflowPanel } from "@/features/studio/workflow-panel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const POST_ID = "22222222-2222-4222-8222-222222222222";
const REVISION_ID = "55555555-5555-4555-8555-555555555555";
const REVISION_ID_2 = "66666666-6666-4666-8666-666666666666";

function makeOption(
  action: StudioWorkflowTransitionAction,
  overrides: Partial<StudioWorkflowActionOption> = {},
): StudioWorkflowActionOption {
  const labels: Record<StudioWorkflowTransitionAction, string> = {
    submit_review: "Gửi duyệt",
    publish: "Xuất bản",
    schedule: "Lên lịch xuất bản",
    request_changes: "Yêu cầu chỉnh sửa",
    unpublish: "Gỡ xuất bản",
    archive: "Lưu trữ",
  };
  return {
    action,
    label: labels[action],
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
    createdAtLabel: "22/12/2026 · 10:00",
    createdAtIso: "2026-12-22T10:00:00+07:00",
    wordCount: 420,
    isAuto: true,
    ...overrides,
  };
}

function makeWorkflowData(overrides: Partial<StudioPostWorkflowData> = {}): StudioPostWorkflowData {
  return {
    ok: true,
    actions: [
      makeOption("submit_review"),
      makeOption("schedule", { tone: "secondary", requiresSchedule: true }),
      makeOption("request_changes", { tone: "secondary", requiresNote: true }),
      makeOption("publish", { confirm: true }),
      makeOption("archive", { tone: "danger", confirm: true }),
    ],
    revisions: [
      makeRevision(),
      makeRevision({
        id: REVISION_ID_2,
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
      createdAtLabel: "22/12/2026 · 09:30",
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

function makeSuccess(
  overrides: Partial<Extract<StudioWorkflowResult, { ok: true }>> = {},
): Extract<StudioWorkflowResult, { ok: true }> {
  return {
    ok: true,
    action: "submit_review",
    status: "in_review",
    statusLabel: "Chờ duyệt",
    ...overrides,
  };
}

interface Mounted {
  root: Root;
  container: HTMLElement;
  cleanup: () => Promise<void>;
}

const mounted: Mounted[] = [];

function getButton(container: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll("button")).find(
    (el) => el.textContent?.trim() === text,
  );
  if (!button) throw new Error(`Không tìm thấy nút: ${text}`);
  return button;
}

function getControlByLabel(container: HTMLElement, labelText: string): HTMLElement {
  const label = Array.from(container.querySelectorAll("label")).find((el) =>
    (el.textContent ?? "").includes(labelText),
  );
  if (!label) throw new Error(`Không tìm thấy nhãn: ${labelText}`);
  const id = label.getAttribute("for");
  const control = id ? document.getElementById(id) : null;
  if (!control) throw new Error(`Không tìm thấy ô điều khiển: ${labelText}`);
  return control;
}

async function setControlValue(control: HTMLElement, value: string): Promise<void> {
  await act(async () => {
    const proto =
      control instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    setter?.call(control, value);
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function clickButton(button: HTMLElement): Promise<void> {
  await act(async () => {
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function mountPanel(
  options: {
    workflow?: StudioPostWorkflowData;
    postStatus?: Parameters<typeof StudioWorkflowPanel>[0]["postStatus"];
  } = {},
): Promise<Mounted> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <StudioWorkflowPanel
        postId={POST_ID}
        postStatus={options.postStatus ?? "in_review"}
        workflow={options.workflow ?? makeWorkflowData()}
      />,
    );
  });
  const entry: Mounted = {
    root,
    container,
    cleanup: async () => {
      await act(async () => root.unmount());
      container.remove();
      const index = mounted.indexOf(entry);
      if (index >= 0) mounted.splice(index, 1);
    },
  };
  mounted.push(entry);
  return entry;
}

beforeEach(() => {
  actionMock.mockReset();
  refreshMock.mockReset();
});

afterEach(async () => {
  for (const entry of [...mounted]) await entry.cleanup();
  vi.restoreAllMocks();
});

describe("StudioWorkflowPanel — lưu phiên bản (DOM, P3-07)", () => {
  it("bấm Lưu phiên bản gửi note đã trim, xoá ô, hiện thông báo thành công và router.refresh()", async () => {
    actionMock.mockResolvedValueOnce(
      makeSuccess({ action: "save_revision", status: "draft", statusLabel: "Bản nháp", revisionId: "rev-3" }),
    );
    const { container } = await mountPanel();
    const noteInput = getControlByLabel(container, "Ghi chú phiên bản (tùy chọn)");
    await setControlValue(noteInput, "  Bản trước khi sửa mở bài  ");

    await clickButton(getButton(container, "Lưu phiên bản"));

    expect(actionMock).toHaveBeenCalledTimes(1);
    expect(actionMock).toHaveBeenCalledWith({
      postId: POST_ID,
      action: "save_revision",
      note: "Bản trước khi sửa mở bài",
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(STUDIO_WORKFLOW_NOTICES.save_revision);
    expect((noteInput as HTMLTextAreaElement).value).toBe("");
  });

  it("để trống ghi chú thì payload không gửi trường note", async () => {
    actionMock.mockResolvedValueOnce(
      makeSuccess({ action: "save_revision", status: "draft", statusLabel: "Bản nháp", revisionId: "rev-3" }),
    );
    const { container } = await mountPanel();
    await clickButton(getButton(container, "Lưu phiên bản"));
    expect(actionMock).toHaveBeenCalledWith({ postId: POST_ID, action: "save_revision" });
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it("lỗi từ server: hiện thông báo + lỗi ô ghi chú, giữ nội dung ô, không refresh", async () => {
    actionMock.mockResolvedValueOnce({
      ok: false,
      error: "invalid_input",
      message: "Ghi chú phiên bản tối đa 300 ký tự.",
      fieldErrors: { note: "Ghi chú phiên bản tối đa 300 ký tự." },
    });
    const { container } = await mountPanel();
    const noteInput = getControlByLabel(container, "Ghi chú phiên bản (tùy chọn)");
    await setControlValue(noteInput, "Ghi chú dài");
    await clickButton(getButton(container, "Lưu phiên bản"));

    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain("Ghi chú phiên bản tối đa 300 ký tự.");
    expect(refreshMock).not.toHaveBeenCalled();
    expect((noteInput as HTMLTextAreaElement).value).toBe("Ghi chú dài");
    expect(container.textContent).not.toContain(STUDIO_WORKFLOW_NOTICES.save_revision);
  });

  it("mất kết nối khi lưu phiên bản: thông báo tiếng Việt thân thiện, không refresh", async () => {
    actionMock.mockRejectedValueOnce(new Error("network down"));
    const { container } = await mountPanel();
    await clickButton(getButton(container, "Lưu phiên bản"));
    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain("Mất kết nối tới máy chủ");
    expect(alert?.textContent).toContain("Phiên bản chưa được lưu");
    expect(refreshMock).not.toHaveBeenCalled();
  });
});

describe("StudioWorkflowPanel — khôi phục phiên bản (DOM, P3-07)", () => {
  it("bấm Khôi phục mở xác nhận trong thẻ; Huỷ đóng; Xác nhận gửi revisionId rồi refresh", async () => {
    actionMock.mockResolvedValueOnce(
      makeSuccess({ action: "restore_revision", status: "in_review", statusLabel: "Chờ duyệt", revisionId: "rev-4" }),
    );
    const { container } = await mountPanel();

    const restoreButtons = Array.from(container.querySelectorAll("button")).filter(
      (el) => el.textContent?.trim() === "Khôi phục",
    );
    expect(restoreButtons).toHaveLength(2);

    await clickButton(restoreButtons[0] as HTMLButtonElement);
    expect(container.querySelector('[aria-label="Xác nhận khôi phục phiên bản"]')).not.toBeNull();
    expect(container.textContent).toContain("Khôi phục sẽ thay nội dung hiện tại bằng phiên bản này");

    await clickButton(getButton(container, "Huỷ"));
    expect(container.querySelector('[aria-label="Xác nhận khôi phục phiên bản"]')).toBeNull();
    expect(actionMock).not.toHaveBeenCalled();

    const restoreAgain = Array.from(container.querySelectorAll("button")).filter(
      (el) => el.textContent?.trim() === "Khôi phục",
    );
    await clickButton(restoreAgain[1] as HTMLButtonElement);
    await clickButton(getButton(container, "Xác nhận khôi phục"));

    expect(actionMock).toHaveBeenCalledTimes(1);
    expect(actionMock).toHaveBeenCalledWith({
      postId: POST_ID,
      action: "restore_revision",
      revisionId: REVISION_ID_2,
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(STUDIO_WORKFLOW_NOTICES.restore_revision);
    expect(container.querySelector('[aria-label="Xác nhận khôi phục phiên bản"]')).toBeNull();
  });

  it("khôi phục lỗi (phiên bản không còn): hiện thông báo lỗi, không refresh", async () => {
    actionMock.mockResolvedValueOnce({
      ok: false,
      error: "revision_not_found",
      message: "Phiên bản cần khôi phục không còn tồn tại.",
    });
    const { container } = await mountPanel();
    await clickButton(getButton(container, "Khôi phục"));
    await clickButton(getButton(container, "Xác nhận khôi phục"));

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Phiên bản cần khôi phục không còn tồn tại.",
    );
    expect(refreshMock).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain(STUDIO_WORKFLOW_NOTICES.restore_revision);
  });

  it("không có quyền khôi phục thì không render nút Khôi phục", async () => {
    const { container } = await mountPanel({
      workflow: makeWorkflowData({ canSaveRevision: false, canRestoreRevision: false }),
    });
    const restoreButtons = Array.from(container.querySelectorAll("button")).filter(
      (el) => el.textContent?.trim() === "Khôi phục",
    );
    expect(restoreButtons).toHaveLength(0);
    expect(container.textContent).toContain("Bản trước khi sửa mở bài");
  });
});

describe("StudioWorkflowPanel — thao tác chuyển trạng thái (DOM, P3-07)", () => {
  it("Xuất bản mở bước xác nhận trong thẻ, gửi action publish, thành công gọi refresh + thông báo", async () => {
    actionMock.mockResolvedValueOnce(
      makeSuccess({ action: "publish", status: "published", statusLabel: "Đã xuất bản" }),
    );
    const { container } = await mountPanel();
    await clickButton(getButton(container, "Xuất bản"));
    expect(container.textContent).toContain("Bài sẽ hiển thị công khai ngay sau khi xuất bản.");
    expect(actionMock).not.toHaveBeenCalled();

    await clickButton(getButton(container, "Xác nhận xuất bản"));
    expect(actionMock).toHaveBeenCalledWith({ postId: POST_ID, action: "publish" });
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(STUDIO_WORKFLOW_NOTICES.publish);
  });

  it("server trả not_ready: hiện thông báo + danh sách mục chặn, không refresh", async () => {
    actionMock.mockResolvedValueOnce({
      ok: false,
      error: "not_ready",
      message: "Chưa thể xuất bản: còn 2 mục bắt buộc chưa đạt (Đoạn mở đầu; Ảnh OG).",
      blocking: ["Đoạn mở đầu", "Ảnh OG"],
    });
    const { container } = await mountPanel();
    await clickButton(getButton(container, "Xuất bản"));
    await clickButton(getButton(container, "Xác nhận xuất bản"));

    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain("Chưa thể xuất bản");
    const items = Array.from(container.querySelectorAll('[role="alert"] li')).map((el) =>
      el.textContent?.trim(),
    );
    expect(items).toEqual(["Đoạn mở đầu", "Ảnh OG"]);
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it("Yêu cầu chỉnh sửa mở ô phản hồi bắt buộc và gửi kèm note", async () => {
    actionMock.mockResolvedValueOnce(
      makeSuccess({ action: "request_changes", status: "changes_requested", statusLabel: "Cần chỉnh sửa" }),
    );
    const { container } = await mountPanel();
    await clickButton(getButton(container, "Yêu cầu chỉnh sửa"));
    const feedbackInput = getControlByLabel(container, "Phản hồi biên tập (bắt buộc)");
    await setControlValue(feedbackInput, "  Mở bài cần thêm số liệu.  ");
    await clickButton(getButton(container, "Gửi yêu cầu chỉnh sửa"));

    // Client gửi nguyên văn ô phản hồi; schema Zod ở server tự trim.
    expect(actionMock).toHaveBeenCalledWith({
      postId: POST_ID,
      action: "request_changes",
      note: "  Mở bài cần thêm số liệu.  ",
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(STUDIO_WORKFLOW_NOTICES.request_changes);
  });

  it("Lên lịch xuất bản mở ô thời gian với giá trị mặc định từ server và gửi scheduledForLocal", async () => {
    actionMock.mockResolvedValueOnce(
      makeSuccess({
        action: "schedule",
        status: "scheduled",
        statusLabel: "Đã lên lịch",
        scheduledForLocal: "2026-12-25T09:30",
      }),
    );
    const { container } = await mountPanel({
      workflow: makeWorkflowData({
        publishReady: true,
        blockingLabels: [],
        scheduledForLocal: "2026-12-25T09:30",
      }),
    });
    await clickButton(getButton(container, "Lên lịch xuất bản"));
    const timeInput = getControlByLabel(container, "Thời gian xuất bản (giờ Việt Nam)");
    expect((timeInput as HTMLInputElement).value).toBe("2026-12-25T09:30");
    const panel = container.querySelector(".studio-workflow-option__panel");
    if (!panel) throw new Error("Không tìm thấy khung xác nhận lên lịch");
    const submit = Array.from(panel.querySelectorAll("button")).find(
      (el) => el.textContent?.trim() === "Lên lịch xuất bản",
    );
    if (!submit) throw new Error("Không tìm thấy nút gửi lên lịch trong khung xác nhận");
    await clickButton(submit);

    expect(actionMock).toHaveBeenCalledWith({
      postId: POST_ID,
      action: "schedule",
      scheduledForLocal: "2026-12-25T09:30",
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it("nút bị khoá có lý do kèm aria-describedby và bấm không gọi action", async () => {
    const workflow = makeWorkflowData({
      actions: [
        makeOption("publish", {
          confirm: true,
          disabled: true,
          disabledReason: "Còn 2 mục bắt buộc chưa đạt trước khi xuất bản.",
        }),
      ],
    });
    const { container } = await mountPanel({ workflow, postStatus: "in_review" });
    const publish = getButton(container, "Xuất bản");
    expect(publish.disabled).toBe(true);
    expect(publish.getAttribute("aria-describedby")).toBe("workflow-option-publish-reason");
    expect(container.textContent).toContain("Còn 2 mục bắt buộc chưa đạt trước khi xuất bản.");
    await clickButton(publish);
    expect(actionMock).not.toHaveBeenCalled();
    expect(refreshMock).not.toHaveBeenCalled();
  });
});
