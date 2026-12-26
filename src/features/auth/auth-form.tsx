"use client";

import NextLink from "next/link";
import { useActionState, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { startGoogleOAuth, submitEmailAuth } from "./actions";
import { authQueryErrorMessage } from "./messages";
import {
  buildAuthPageHref,
  LOGIN_PATH,
  safeNextPath,
  SIGNUP_PATH,
  STUDIO_HOME_PATH,
} from "./paths";
import { AUTH_ACTION_INITIAL_STATE, type AuthPageKind } from "./types";

const ALERT_CLASS =
  "rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-sunk px-4 py-3 font-sans text-caption font-medium text-ink";

// Query string chỉ có ở trình duyệt; server snapshot là chuỗi rỗng để hydrate
// khớp HTML tĩnh (ISR), sau đó React tự cập nhật theo URL thật.
const subscribeNoop = () => () => {};
const getQuerySnapshot = () => window.location.search;
const getServerQuerySnapshot = () => "";

export interface AuthFormProps {
  mode: AuthPageKind;
}

/**
 * Form đăng nhập/đăng ký (P3-01): Google OAuth + mã email 6 số (magic link/OTP).
 * `next`/`loi` đọc từ query ở client bằng `useSyncExternalStore`; server luôn
 * kiểm lại `next` bằng `safeNextPath`. Không có state/role nào được tin từ form.
 */
export function AuthForm({ mode }: AuthFormProps) {
  const [emailState, emailAction, emailPending] = useActionState(
    submitEmailAuth,
    AUTH_ACTION_INITIAL_STATE,
  );
  const [googleState, googleAction, googlePending] = useActionState(
    startGoogleOAuth,
    AUTH_ACTION_INITIAL_STATE,
  );
  const search = useSyncExternalStore(
    subscribeNoop,
    getQuerySnapshot,
    getServerQuerySnapshot,
  );
  const query = new URLSearchParams(search);
  const nextPath = safeNextPath(query.get("next"));
  const initialMessage = authQueryErrorMessage(query.get("loi"));

  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [lastIntent, setLastIntent] = useState<"send" | "verify" | null>(null);
  // "Dùng email khác" mở lại form email dù action state trước đó ở bước OTP.
  const [askingEmail, setAskingEmail] = useState(false);

  const actionStage = emailState.stage === "otp" ? "otp" : "email";
  const stage = askingEmail ? "email" : actionStage;
  const codeSentTo = stage === "otp" ? (emailState.email ?? null) : null;
  const pending = emailPending || googlePending;

  const initialBanner =
    emailState.status === "idle" && googleState.status === "idle" ? initialMessage : null;
  const googleError = googleState.status === "error" ? googleState.message : undefined;
  const emailFormError =
    emailState.status === "error" && emailState.field === "form" ? emailState.message : undefined;
  const emailFieldError =
    stage === "email" && emailState.status === "error" && emailState.field === "email"
      ? emailState.message
      : undefined;
  const tokenFieldError =
    stage === "otp" && emailState.status === "error" && emailState.field === "token"
      ? emailState.message
      : undefined;
  const otpAlert =
    stage === "otp" &&
    emailState.status === "error" &&
    emailState.field !== "token"
      ? emailState.message
      : undefined;
  const infoMessage = emailState.status === "sent" ? emailState.message : undefined;
  const otherPath = mode === "login" ? SIGNUP_PATH : LOGIN_PATH;
  const otherHref = buildAuthPageHref(
    otherPath,
    nextPath === STUDIO_HOME_PATH ? undefined : nextPath,
  );

  const resetToEmail = () => {
    setAskingEmail(true);
    setToken("");
    setLastIntent(null);
  };

  return (
    <div className="space-y-6">
      {initialBanner ? (
        <p role="alert" className={ALERT_CLASS}>
          {initialBanner}
        </p>
      ) : null}
      {googleError ? (
        <p role="alert" className={ALERT_CLASS}>
          {googleError}
        </p>
      ) : null}
      {emailFormError ? (
        <p role="alert" className={ALERT_CLASS}>
          {emailFormError}
        </p>
      ) : null}
      {otpAlert ? (
        <p role="alert" className={ALERT_CLASS}>
          {otpAlert}
        </p>
      ) : null}

      <form action={googleAction}>
        <input type="hidden" name="next" value={nextPath} />
        <Button
          type="submit"
          variant="secondary"
          size="lg"
          className="w-full"
          loading={googlePending}
          loadingLabel="Đang mở Google…"
          disabled={pending}
        >
          Tiếp tục với Google
        </Button>
      </form>

      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        <span className="font-sans text-caption text-muted">hoặc dùng email</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      {stage === "otp" && codeSentTo ? (
        <form action={emailAction} className="space-y-4" noValidate aria-busy={emailPending}>
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="stage" value="otp" />
          <input type="hidden" name="next" value={nextPath} />
          <input type="hidden" name="email" value={codeSentTo} />
          <p
            role="status"
            aria-live="polite"
            className="rounded-[var(--radius-sm)] bg-matcha-soft px-4 py-3 font-sans text-caption text-ink"
          >
            {infoMessage ?? `Mã xác nhận 6 số đã gửi tới ${codeSentTo}.`}
          </p>
          <Input
            id="auth-token"
            name="token"
            label="Mã xác nhận"
            value={token}
            onChange={(event) =>
              setToken(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            required
            hint={`Nhập 6 chữ số trong email gửi tới ${codeSentTo}.`}
            error={tokenFieldError}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="submit"
              name="intent"
              value="verify"
              size="lg"
              className="flex-1"
              loading={emailPending && lastIntent === "verify"}
              loadingLabel="Đang xác nhận…"
              disabled={pending}
              onClick={() => setLastIntent("verify")}
            >
              Xác nhận và vào Studio
            </Button>
            <Button
              type="submit"
              name="intent"
              value="send"
              variant="ghost"
              size="lg"
              loading={emailPending && lastIntent === "send"}
              loadingLabel="Đang gửi lại…"
              disabled={pending}
              onClick={() => {
                setLastIntent("send");
                setToken("");
              }}
            >
              Gửi lại mã
            </Button>
          </div>
          <button
            type="button"
            onClick={resetToEmail}
            className="inline-flex min-h-10 items-center rounded-[var(--radius-xs)] font-sans text-ui font-medium text-muted underline decoration-[1.5px] underline-offset-4 hover:text-ink"
          >
            Dùng email khác
          </button>
        </form>
      ) : (
        <form action={emailAction} className="space-y-4" noValidate aria-busy={emailPending}>
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="stage" value="email" />
          <input type="hidden" name="next" value={nextPath} />
          <Input
            id="auth-email"
            name="email"
            type="email"
            label="Email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            inputMode="email"
            maxLength={254}
            required
            placeholder="ban@vidu.vn"
            hint="Tụi mình gửi mã 6 số và liên kết đăng nhập — không bao giờ gửi mật khẩu."
            error={emailFieldError}
          />
          <Button
            type="submit"
            name="intent"
            value="send"
            size="lg"
            className="w-full"
            loading={emailPending && lastIntent === "send"}
            loadingLabel="Đang gửi mã…"
            disabled={pending}
            onClick={() => {
              setAskingEmail(false);
              setLastIntent("send");
            }}
          >
            {mode === "signup" ? "Tạo tài khoản và nhận mã" : "Nhận mã đăng nhập"}
          </Button>
        </form>
      )}

      <p className="border-t border-line pt-4 font-sans text-ui text-muted">
        {mode === "login" ? "Chưa có tài khoản? " : "Đã có tài khoản? "}
        <NextLink
          href={otherHref}
          className="inline-flex min-h-10 items-center rounded-[var(--radius-xs)] font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
        >
          {mode === "login" ? "Đăng ký" : "Đăng nhập"}
        </NextLink>
      </p>
    </div>
  );
}
