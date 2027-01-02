"use server";

/**
 * Server Actions cho cổng cộng tác viên + Studio duyệt đơn / thành viên (P3-08).
 *
 * - Mọi action tự xác thực lại phiên + quyền ở server (`requireStudioUser` hoặc
 *   `getAuthenticatedUser`), validate Zod `.strict()` rồi mới gọi mutation.
 * - Form công khai có honeypot + rate limit theo băm `userId + IP`.
 * - Trả thông báo tiếng Việt thân thiện; không lộ stack/DB/secret.
 */
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { clientIpFromHeaders } from "@/features/auth/rate-limit";
import {
  getAuthenticatedUser,
  requireStudioUser,
  toAuthActor,
} from "@/features/auth/session";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import {
  changeStudioMemberRole,
  reviewContributorApplication,
  submitContributorApplication,
  updateContributionsMode,
  withdrawContributorApplication,
} from "./mutations";
import { checkContributorRateLimit } from "./rate-limit";
import {
  parseContributionsModeInput,
  parseContributorApplicationInput,
  parseStudioApplicationReviewInput,
  parseStudioMemberRoleInput,
} from "./schemas";
import {
  APPLICATION_MESSAGE_MAX,
  APPLICATION_SAMPLE_URLS_INPUT_MAX,
  CONTRIBUTOR_PUBLIC_PATH,
  STUDIO_APPLICATIONS_PATH,
  STUDIO_MEMBERS_PATH,
  type ContributorApplicationFormState,
  type ContributorError,
  type ContributorWithdrawResult,
  type ContributionsModeUpdateResult,
  type StudioApplicationReviewResult,
  type StudioMemberRoleResult,
} from "./types";

const contributorRateLimiter = new SlidingWindowRateLimiter();

const CONTRIBUTOR_ERROR_MESSAGES: Readonly<Record<ContributorError, string>> = {
  invalid_input: "Thông tin gửi lên chưa hợp lệ. Bạn kiểm tra lại các ô được đánh dấu.",
  forbidden: "Bạn không đủ quyền thực hiện thao tác này.",
  not_found: "Không tìm thấy dữ liệu cần xử lý hoặc đã bị xoá.",
  already_pending: "Bạn đã có một đơn cộng tác đang chờ duyệt. Vui lòng chờ tòa soạn phản hồi.",
  mode_closed: "Cổng nhận đơn cộng tác đang tạm đóng. Bạn quay lại sau nhé.",
  already_reviewed: "Đơn cộng tác này đã được xử lý trước đó.",
  role_forbidden: "Bạn không thể tự đổi vai trò của chính mình.",
  no_change: "Vai trò của thành viên không thay đổi.",
  last_admin: "Không thể hạ quản trị viên cuối cùng của tòa soạn.",
  db_error: "Chưa thực hiện được thao tác lên máy chủ. Bạn thử lại sau ít phút nhé.",
};

const SUBMIT_ERROR_MESSAGES: Partial<Record<ContributorError, string>> = {
  forbidden:
    "Chỉ tài khoản Độc giả mới gửi được đơn xin cộng tác. Tài khoản của bạn đã ở vai trò khác.",
  mode_closed:
    "Cổng nhận đơn cộng tác đang tạm đóng. Bạn quay lại sau hoặc theo dõi thông báo của tòa soạn nhé.",
  already_pending:
    "Bạn đã có một đơn cộng tác đang chờ duyệt. Bạn chờ tòa soạn phản hồi qua email nhé.",
};

function readField(formData: FormData, name: string, maxLength: number): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

async function resolveClientIp(): Promise<string> {
  try {
    return clientIpFromHeaders(await headers());
  } catch (error) {
    console.error(
      `[contributors] headers unavailable (${error instanceof Error ? error.name : "unknown"})`,
    );
    return "unknown";
  }
}

/* -------------------------------------------------------------------------- */
/* Cổng công khai `/cong-tac`                                                 */
/* -------------------------------------------------------------------------- */

export async function submitContributorApplicationAction(
  _previousState: ContributorApplicationFormState,
  formData: FormData,
): Promise<ContributorApplicationFormState> {
  // Honeypot: bot điền ô ẩn thì trả "thành công" giả, không ghi gì vào DB.
  if (readField(formData, "website", 200) !== "") {
    return {
      status: "success",
      message: "Đã gửi đơn xin cộng tác. Tòa soạn sẽ phản hồi qua email của bạn.",
    };
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      status: "error",
      message: "Bạn cần đăng nhập bằng tài khoản Độc giả trước khi gửi đơn cộng tác.",
    };
  }

  const ip = await resolveClientIp();
  if (!checkContributorRateLimit(contributorRateLimiter, "apply", user.id, ip).allowed) {
    return {
      status: "error",
      message: "Bạn gửi đơn hơi nhanh. Vui lòng thử lại sau ít phút.",
    };
  }

  const parsed = parseContributorApplicationInput({
    message: readField(formData, "message", APPLICATION_MESSAGE_MAX + 50),
    sampleUrls: readField(formData, "sampleUrls", APPLICATION_SAMPLE_URLS_INPUT_MAX + 50),
  });
  if (!parsed.ok) {
    return {
      status: "error",
      message: parsed.message,
      ...(parsed.fieldErrors ? { fieldErrors: parsed.fieldErrors } : {}),
    };
  }

  try {
    const result = await submitContributorApplication(toAuthActor(user), {
      message: parsed.value.message,
      sampleUrls: parsed.value.sampleUrls,
      applicantName: user.profile.displayName,
      applicantEmail: user.email,
    });
    if (!result.ok) {
      return {
        status: "error",
        message: SUBMIT_ERROR_MESSAGES[result.error] ?? CONTRIBUTOR_ERROR_MESSAGES[result.error],
      };
    }
    revalidatePath(CONTRIBUTOR_PUBLIC_PATH);
    return {
      status: "success",
      message: "Đã gửi đơn xin cộng tác. Tòa soạn sẽ phản hồi qua email của bạn.",
    };
  } catch (error) {
    console.error(
      `[contributors] submit action failed (${error instanceof Error ? error.name : "unknown"})`,
    );
    return { status: "error", message: CONTRIBUTOR_ERROR_MESSAGES.db_error };
  }
}

export async function withdrawContributorApplicationAction(): Promise<ContributorWithdrawResult> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      ok: false,
      error: "forbidden",
      message: "Bạn cần đăng nhập để rút đơn cộng tác.",
    };
  }

  const ip = await resolveClientIp();
  if (!checkContributorRateLimit(contributorRateLimiter, "withdraw", user.id, ip).allowed) {
    return {
      ok: false,
      error: "invalid_input",
      message: "Bạn thao tác hơi nhanh. Vui lòng thử lại sau ít phút.",
    };
  }

  try {
    const result = await withdrawContributorApplication(toAuthActor(user));
    if (result.ok) revalidatePath(CONTRIBUTOR_PUBLIC_PATH);
    return result;
  } catch (error) {
    console.error(
      `[contributors] withdraw action failed (${error instanceof Error ? error.name : "unknown"})`,
    );
    return { ok: false, error: "db_error", message: CONTRIBUTOR_ERROR_MESSAGES.db_error };
  }
}

/* -------------------------------------------------------------------------- */
/* Studio — duyệt đơn                                                         */
/* -------------------------------------------------------------------------- */

export async function reviewContributorApplicationAction(
  input: unknown,
): Promise<StudioApplicationReviewResult> {
  const user = await requireStudioUser();
  const actor = toAuthActor(user);

  const parsed = parseStudioApplicationReviewInput(input);
  if (!parsed.ok) {
    return {
      ok: false,
      error: "invalid_input",
      message: parsed.message,
      ...(parsed.fieldErrors ? { fieldErrors: parsed.fieldErrors } : {}),
    };
  }

  try {
    const result = await reviewContributorApplication(actor, parsed.value);
    if (!result.ok) {
      return {
        ...result,
        message: result.message ?? CONTRIBUTOR_ERROR_MESSAGES[result.error],
      };
    }
    revalidatePath(STUDIO_APPLICATIONS_PATH);
    revalidatePath(CONTRIBUTOR_PUBLIC_PATH);
    revalidatePath("/studio");
    if (result.newRole) revalidatePath(STUDIO_MEMBERS_PATH);
    return result;
  } catch (error) {
    console.error(
      `[contributors] review action failed (${error instanceof Error ? error.name : "unknown"})`,
    );
    return { ok: false, error: "db_error", message: CONTRIBUTOR_ERROR_MESSAGES.db_error };
  }
}

/* -------------------------------------------------------------------------- */
/* Studio — cờ contributions.mode                                             */
/* -------------------------------------------------------------------------- */

export async function updateContributionsModeAction(
  input: unknown,
): Promise<ContributionsModeUpdateResult> {
  const user = await requireStudioUser();
  const actor = toAuthActor(user);

  const parsed = parseContributionsModeInput(input);
  if (!parsed.ok) {
    return {
      ok: false,
      error: "invalid_input",
      message: parsed.message,
      ...(parsed.fieldErrors ? { fieldErrors: parsed.fieldErrors } : {}),
    };
  }

  try {
    const result = await updateContributionsMode(actor, parsed.value.mode);
    if (!result.ok) {
      return {
        ...result,
        message: result.message ?? CONTRIBUTOR_ERROR_MESSAGES[result.error],
      };
    }
    revalidatePath(CONTRIBUTOR_PUBLIC_PATH);
    revalidatePath(STUDIO_APPLICATIONS_PATH);
    revalidatePath("/studio");
    return result;
  } catch (error) {
    console.error(
      `[contributors] mode action failed (${error instanceof Error ? error.name : "unknown"})`,
    );
    return { ok: false, error: "db_error", message: CONTRIBUTOR_ERROR_MESSAGES.db_error };
  }
}

/* -------------------------------------------------------------------------- */
/* Studio — đổi vai trò thành viên                                            */
/* -------------------------------------------------------------------------- */

export async function changeStudioMemberRoleAction(
  input: unknown,
): Promise<StudioMemberRoleResult> {
  const user = await requireStudioUser();
  const actor = toAuthActor(user);

  const parsed = parseStudioMemberRoleInput(input);
  if (!parsed.ok) {
    return {
      ok: false,
      error: "invalid_input",
      message: parsed.message,
      ...(parsed.fieldErrors ? { fieldErrors: parsed.fieldErrors } : {}),
    };
  }

  try {
    const result = await changeStudioMemberRole(actor, parsed.value);
    if (!result.ok) {
      return {
        ...result,
        message: result.message ?? CONTRIBUTOR_ERROR_MESSAGES[result.error],
      };
    }
    revalidatePath(STUDIO_MEMBERS_PATH);
    revalidatePath("/studio");
    revalidatePath(STUDIO_APPLICATIONS_PATH);
    return result;
  } catch (error) {
    console.error(
      `[contributors] member role action failed (${error instanceof Error ? error.name : "unknown"})`,
    );
    return { ok: false, error: "db_error", message: CONTRIBUTOR_ERROR_MESSAGES.db_error };
  }
}
