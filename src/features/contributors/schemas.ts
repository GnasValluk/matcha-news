/**
 * Validate biên cho form gửi đơn cộng tác + thao tác duyệt/đổi vai trò/mode (P3-08).
 *
 * - Mọi schema đều `.strict()` để từ chối trường lạ (role, status, userId giả…).
 * - Không bao giờ nhận quyền/vai trò từ client; chỉ nhận dữ liệu nghiệp vụ.
 * - Liên kết bài mẫu chỉ chấp nhận http(s), tối đa 5 URL, mỗi URL ≤ 500 ký tự.
 */
import { z } from "zod";
import { USER_ROLES } from "@/features/auth/roles";
import { parseSampleUrlsInput } from "./model";
import {
  APPLICATION_MESSAGE_MAX,
  APPLICATION_MESSAGE_MIN,
  APPLICATION_REVIEW_NOTE_MAX,
  APPLICATION_SAMPLE_URLS_INPUT_MAX,
  CONTRIBUTIONS_MODE_VALUES,
  type ContributorApplicationFormField,
  type ContributionsModeField,
  type StudioApplicationReviewField,
  type StudioApplicationReviewRequest,
  type StudioMemberRoleField,
  type StudioMemberRoleRequest,
} from "./types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function collectFieldErrors<K extends string>(
  issues: readonly { path: PropertyKey[]; message: string }[],
  fields: readonly K[],
): Partial<Record<K, string>> | undefined {
  const allowed = new Set<string>(fields);
  const errors: Partial<Record<K, string>> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key !== "string" || !allowed.has(key)) continue;
    (errors as Record<string, string>)[key] ??= issue.message;
  }
  return Object.keys(errors).length > 0 ? errors : undefined;
}

/* -------------------------------------------------------------------------- */
/* Gửi đơn công khai                                                          */
/* -------------------------------------------------------------------------- */

const contributorApplicationSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(
        APPLICATION_MESSAGE_MIN,
        `Bạn giới thiệu mình và ý tưởng gửi bài dài tối thiểu ${APPLICATION_MESSAGE_MIN} ký tự nhé.`,
      )
      .max(
        APPLICATION_MESSAGE_MAX,
        `Phần giới thiệu tối đa ${APPLICATION_MESSAGE_MAX} ký tự.`,
      ),
    sampleUrls: z
      .string()
      .trim()
      .max(
        APPLICATION_SAMPLE_URLS_INPUT_MAX,
        "Phần liên kết bài mẫu quá dài — mỗi dòng một liên kết, tối đa 5 liên kết.",
      )
      .optional(),
  })
  .strict();

export type ParseContributorApplicationResult =
  | { ok: true; value: { message: string; sampleUrls: string[] } }
  | {
      ok: false;
      message: string;
      fieldErrors?: Partial<Record<ContributorApplicationFormField, string>>;
    };

export function parseContributorApplicationInput(
  input: unknown,
): ParseContributorApplicationResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, message: "Đơn gửi lên chưa hợp lệ. Bạn thử lại sau nhé." };
  }
  const parsed = contributorApplicationSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = collectFieldErrors(parsed.error.issues, ["message", "sampleUrls"]);
    return {
      ok: false,
      message: fieldErrors
        ? "Bạn kiểm tra lại các ô được đánh dấu."
        : "Đơn gửi lên chưa hợp lệ. Bạn thử lại sau nhé.",
      ...(fieldErrors ? { fieldErrors } : {}),
    };
  }
  const urls = parseSampleUrlsInput(parsed.data.sampleUrls ?? "");
  if (!urls.ok) {
    return {
      ok: false,
      message: "Bạn kiểm tra lại các ô được đánh dấu.",
      fieldErrors: { sampleUrls: urls.message },
    };
  }
  return {
    ok: true,
    value: { message: parsed.data.message, sampleUrls: urls.urls },
  };
}

/* -------------------------------------------------------------------------- */
/* Duyệt / từ chối đơn                                                        */
/* -------------------------------------------------------------------------- */

const applicationReviewSchema = z
  .object({
    applicationId: z
      .string()
      .trim()
      .regex(UUID_PATTERN, "Mã đơn cộng tác không hợp lệ."),
    action: z.enum(["approve", "reject"]),
    note: z
      .string()
      .trim()
      .max(
        APPLICATION_REVIEW_NOTE_MAX,
        `Ghi chú phản hồi tối đa ${APPLICATION_REVIEW_NOTE_MAX} ký tự.`,
      )
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.action === "reject" && (!data.note || data.note.length < 3)) {
      ctx.addIssue({
        code: "custom",
        path: ["note"],
        message: "Vui lòng ghi rõ lý do từ chối để ứng viên biết cần cải thiện gì.",
      });
    }
  });

export type ParseStudioApplicationReviewResult =
  | { ok: true; value: StudioApplicationReviewRequest }
  | {
      ok: false;
      message: string;
      fieldErrors?: Partial<Record<StudioApplicationReviewField, string>>;
    };

export function parseStudioApplicationReviewInput(
  input: unknown,
): ParseStudioApplicationReviewResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, message: "Yêu cầu duyệt đơn chưa hợp lệ." };
  }
  const parsed = applicationReviewSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = collectFieldErrors(parsed.error.issues, [
      "applicationId",
      "action",
      "note",
    ]);
    return {
      ok: false,
      message: fieldErrors
        ? "Thao tác duyệt đơn chưa hợp lệ. Bạn kiểm tra lại các ô được đánh dấu."
        : "Yêu cầu duyệt đơn chưa hợp lệ.",
      ...(fieldErrors ? { fieldErrors } : {}),
    };
  }
  const value: StudioApplicationReviewRequest = {
    applicationId: parsed.data.applicationId,
    action: parsed.data.action,
  };
  if (parsed.data.note) value.note = parsed.data.note;
  return { ok: true, value };
}

/* -------------------------------------------------------------------------- */
/* Feature flag contributions.mode                                            */
/* -------------------------------------------------------------------------- */

export type ParseContributionsModeResult =
  | { ok: true; value: { mode: (typeof CONTRIBUTIONS_MODE_VALUES)[number] } }
  | {
      ok: false;
      message: string;
      fieldErrors?: Partial<Record<ContributionsModeField, string>>;
    };

const contributionsModeSchema = z
  .object({
    mode: z.enum(CONTRIBUTIONS_MODE_VALUES, {
      message: "Chế độ nhận cộng tác không hợp lệ.",
    }),
  })
  .strict();

export function parseContributionsModeInput(input: unknown): ParseContributionsModeResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, message: "Yêu cầu cập nhật chế độ chưa hợp lệ." };
  }
  const parsed = contributionsModeSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = collectFieldErrors(parsed.error.issues, ["mode"]);
    return {
      ok: false,
      message: "Chế độ nhận cộng tác không hợp lệ.",
      ...(fieldErrors ? { fieldErrors } : {}),
    };
  }
  return { ok: true, value: { mode: parsed.data.mode } };
}

/* -------------------------------------------------------------------------- */
/* Đổi vai trò thành viên                                                     */
/* -------------------------------------------------------------------------- */

export type ParseStudioMemberRoleResult =
  | { ok: true; value: StudioMemberRoleRequest }
  | {
      ok: false;
      message: string;
      fieldErrors?: Partial<Record<StudioMemberRoleField, string>>;
    };

const memberRoleSchema = z
  .object({
    userId: z
      .string()
      .trim()
      .regex(UUID_PATTERN, "Mã thành viên không hợp lệ."),
    role: z.enum(USER_ROLES, { message: "Vai trò không hợp lệ." }),
  })
  .strict();

export function parseStudioMemberRoleInput(input: unknown): ParseStudioMemberRoleResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, message: "Yêu cầu đổi vai trò chưa hợp lệ." };
  }
  const parsed = memberRoleSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = collectFieldErrors(parsed.error.issues, ["userId", "role"]);
    return {
      ok: false,
      message: fieldErrors
        ? "Thông tin đổi vai trò chưa hợp lệ. Bạn kiểm tra lại."
        : "Yêu cầu đổi vai trò chưa hợp lệ.",
      ...(fieldErrors ? { fieldErrors } : {}),
    };
  }
  return { ok: true, value: { userId: parsed.data.userId, role: parsed.data.role } };
}
