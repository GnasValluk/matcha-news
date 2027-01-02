/**
 * Gửi email thông báo cho cổng cộng tác viên (P3-08) qua Resend REST API.
 *
 * - Không thêm dependency: gọi `fetch` tới `https://api.resend.com/emails`.
 * - Thiếu `RESEND_API_KEY` / `NEWSLETTER_FROM_EMAIL` hoặc lỗi mạng → bỏ qua an
 *   toàn (`skipped`/`failed`), không làm hỏng thao tác đã ghi DB.
 * - Chỉ log tên lỗi/mã HTTP, không bao giờ log API key, nội dung đơn hay email.
 * - Email ứng viên được tra qua Supabase Admin API bằng service-role key (chỉ
 *   server), không đọc từ client.
 */
import { getSupabaseServiceEnv } from "@/lib/env";

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const EMAIL_TIMEOUT_MS = 8_000;
const USER_LOOKUP_TIMEOUT_MS = 5_000;

export type EmailDeliveryStatus = "sent" | "skipped" | "failed";

interface ContributorEmailConfig {
  apiKey: string;
  from: string;
  inbox: string | null;
}

function isEmailLike(value: string): boolean {
  if (!value || value.length > 254 || /\s/.test(value)) return false;
  const at = value.indexOf("@");
  return at > 0 && at === value.lastIndexOf("@") && at < value.length - 1;
}

function readContributorEmailConfig(): ContributorEmailConfig | null {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const from = process.env.NEWSLETTER_FROM_EMAIL?.trim() ?? "";
  const rawInbox = process.env.CONTACT_INBOX_EMAIL?.trim() ?? "";
  if (!apiKey || !isEmailLike(from)) return null;
  return {
    apiKey,
    from,
    inbox: isEmailLike(rawInbox) ? rawInbox : null,
  };
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function postResendEmail(
  config: ContributorEmailConfig,
  payload: { to: string; subject: string; text: string },
): Promise<EmailDeliveryStatus> {
  try {
    const response = await fetchWithTimeout(
      RESEND_ENDPOINT,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: config.from,
          to: [payload.to],
          subject: payload.subject,
          text: payload.text,
        }),
      },
      EMAIL_TIMEOUT_MS,
    );
    if (!response.ok) {
      console.error(`[contributors] email delivery failed (status ${response.status})`);
      return "failed";
    }
    return "sent";
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[contributors] email delivery failed (${name})`);
    return "failed";
  }
}

function siteUrlForEmail(): string | null {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return raw.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/** Đã cấu hình Resend chưa — tránh tra Admin API khi chắc chắn không gửi được email. */
export function isContributorEmailConfigured(): boolean {
  return readContributorEmailConfig() !== null;
}

export interface ReceivedApplicationEmailInput {
  applicantName: string;
  applicantEmail: string | null;
  message: string;
  sampleUrls: readonly string[];
}

/** Báo cho hộp thư biên tập khi có đơn mới (nếu đã cấu hình hộp thư nhận). */
export async function sendContributorApplicationReceivedEmail(
  input: ReceivedApplicationEmailInput,
): Promise<EmailDeliveryStatus> {
  try {
    const config = readContributorEmailConfig();
    if (!config?.inbox) return "skipped";
    const lines = [
      `${input.applicantName} vừa gửi đơn xin cộng tác trên Matcha @ News.`,
      "",
      `Tên hiển thị: ${input.applicantName}`,
      `Email tài khoản: ${input.applicantEmail ?? "(không có trong phiên)"}`,
      "",
      "Nội dung giới thiệu:",
      input.message,
    ];
    if (input.sampleUrls.length > 0) {
      lines.push("", "Bài mẫu / liên kết tham khảo:");
      for (const url of input.sampleUrls) lines.push(`- ${url}`);
    }
    const site = siteUrlForEmail();
    if (site) lines.push("", `Duyệt đơn trong Studio: ${site}/studio/don-cong-tac`);
    return await postResendEmail(config, {
      to: config.inbox,
      subject: `[Matcha @ News] Đơn cộng tác mới từ ${input.applicantName}`,
      text: lines.join("\n"),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[contributors] received email skipped (${name})`);
    return "failed";
  }
}

export interface DecisionEmailInput {
  to: string | null;
  applicantName: string;
  status: "approved" | "rejected";
  reviewNote?: string | null;
}

/** Gửi email kết quả duyệt đơn cho ứng viên (nếu biết email + đã cấu hình Resend). */
export async function sendContributorApplicationDecisionEmail(
  input: DecisionEmailInput,
): Promise<EmailDeliveryStatus> {
  try {
    const config = readContributorEmailConfig();
    if (!config) return "skipped";
    const to = input.to?.trim() ?? "";
    if (!isEmailLike(to)) return "skipped";

    const site = siteUrlForEmail();
    const note = input.reviewNote?.trim();
    const lines: string[] =
      input.status === "approved"
        ? [
            `Chào ${input.applicantName},`,
            "",
            "Đơn xin cộng tác của bạn đã được Matcha @ News duyệt. Tài khoản của bạn đã được nâng lên vai trò Cộng tác viên.",
            "Bạn có thể vào Studio để tạo bản nháp và gửi bài cho biên tập duyệt; mọi bài đăng đều qua biên tập trước khi xuất bản.",
          ]
        : [
            `Chào ${input.applicantName},`,
            "",
            "Cảm ơn bạn đã gửi đơn xin cộng tác cho Matcha @ News. Lần này tòa soạn chưa thể duyệt đơn của bạn.",
          ];
    if (note) {
      lines.push("", input.status === "approved" ? "Lời nhắn từ biên tập:" : "Phản hồi từ biên tập:", note);
    }
    if (site) {
      lines.push(
        "",
        input.status === "approved" ? `Vào Studio: ${site}/studio` : `Xem lại tiêu chí cộng tác: ${site}/cong-tac`,
      );
    }
    lines.push("", "— Matcha @ News");
    return await postResendEmail(config, {
      to,
      subject:
        input.status === "approved"
          ? "Đơn xin cộng tác của bạn đã được duyệt — Matcha @ News"
          : "Phản hồi về đơn xin cộng tác — Matcha @ News",
      text: lines.join("\n"),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[contributors] decision email skipped (${name})`);
    return "failed";
  }
}

/**
 * Tra email tài khoản ứng viên qua Supabase Admin API (service-role).
 * Chỉ dùng ở server; thiếu env/quyền/lỗi mạng trả `null` để luồng duyệt vẫn xong.
 */
export async function lookupAuthUserEmail(userId: string): Promise<string | null> {
  if (typeof userId !== "string" || userId.trim() === "") return null;
  const env = getSupabaseServiceEnv();
  if (!env) return null;
  try {
    const response = await fetchWithTimeout(
      `${env.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`,
      {
        method: "GET",
        headers: {
          apikey: env.serviceRoleKey,
          Authorization: `Bearer ${env.serviceRoleKey}`,
          Accept: "application/json",
        },
      },
      USER_LOOKUP_TIMEOUT_MS,
    );
    if (!response.ok) {
      console.error(`[contributors] user lookup failed (status ${response.status})`);
      return null;
    }
    const payload = (await response.json()) as unknown;
    if (!payload || typeof payload !== "object") return null;
    const email = (payload as { email?: unknown }).email;
    return typeof email === "string" && isEmailLike(email.trim()) ? email.trim() : null;
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[contributors] user lookup failed (${name})`);
    return null;
  }
}
