import { createAuthCallbackHandler } from "@/features/auth/callback";

/** Callback OAuth/magic link (P3-01) — luôn động, không cache. */
export const dynamic = "force-dynamic";

const handleAuthCallback = createAuthCallbackHandler();

export function GET(request: Request): Promise<Response> {
  return handleAuthCallback(request);
}
