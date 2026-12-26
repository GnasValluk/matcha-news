#!/usr/bin/env node
/**
 * Bootstrap admin đầu tiên (P3-01, docs/03-ARCHITECTURE.md §7.1).
 *
 * Chạy tay có kiểm soát — KHÔNG có đường nào qua UI công khai:
 *   pnpm auth:bootstrap -- --email chu@vidu.vn --yes [--name "Tên hiển thị"] [--dry-run]
 *
 * - Đọc NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DATABASE_URL từ
 *   `.env.local` (pnpm nạp sẵn) hoặc biến môi trường của môi trường đích.
 * - Nếu email chưa có trong auth.users → tạo user đã xác nhận email qua
 *   Supabase Admin API (trigger `handle_new_user` tạo hồ sơ `reader`).
 * - Nâng `profiles.role = 'admin'` bằng SQL (idempotent) và ghi `audit_logs`
 *   khi thực sự thay đổi. Không bao giờ in service role key.
 * - Bắt buộc `--yes` nếu không phải `--dry-run`. Không tự chạy trong CI.
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import postgres from "postgres";

export const BOOTSTRAP_ADMIN_ROLE = "admin";
export const BOOTSTRAP_EMAIL_MAX_LENGTH = 254;
export const BOOTSTRAP_NAME_MAX_LENGTH = 80;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const USAGE = [
  "Cách dùng: pnpm auth:bootstrap -- --email <email> --yes [--name <tên hiển thị>] [--dry-run]",
  "",
  "  --email <email>   Email của chủ dự án / quản trị viên đầu tiên (bắt buộc)",
  "  --name <tên>      Tên hiển thị (tuỳ chọn; chỉ dùng khi tạo mới / cập nhật)",
  "  --yes             Xác nhận thực sự ghi thay đổi vào DB",
  "  --dry-run         Chỉ in kế hoạch, không gửi request / không ghi DB",
  "  --help            In hướng dẫn này",
].join("\n");

/** Chuẩn hoá email về chữ thường, kiểm định dạng; sai trả `null`. */
export function normalizeBootstrapEmail(input) {
  if (typeof input !== "string") return null;
  const normalized = input.trim().toLowerCase();
  if (!normalized || normalized.length > BOOTSTRAP_EMAIL_MAX_LENGTH) return null;
  return EMAIL_PATTERN.test(normalized) ? normalized : null;
}

/** Parse argv (bỏ `node script`, hỗ trợ cả `--email=x` lẫn `--email x`). */
export function parseBootstrapArgs(argv) {
  const args = Array.isArray(argv) ? argv : [];
  let rawEmail = null;
  let rawName = null;
  let confirmed = false;
  let dryRun = false;
  let help = false;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--yes") {
      confirmed = true;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--email" || arg === "--name") {
      const value = args[index + 1];
      if (typeof value !== "string" || value.startsWith("--")) {
        return { error: `Thiếu giá trị cho ${arg}.` };
      }
      if (arg === "--email") rawEmail = value;
      else rawName = value;
      index += 1;
    } else if (arg.startsWith("--email=")) {
      rawEmail = arg.slice("--email=".length);
    } else if (arg.startsWith("--name=")) {
      rawName = arg.slice("--name=".length);
    } else {
      return { error: `Tham số không hỗ trợ: ${arg}` };
    }
  }

  if (help) return { help: true, usage: USAGE };

  const email = normalizeBootstrapEmail(rawEmail);
  if (!email) return { error: "Thiếu hoặc sai định dạng --email (ví dụ: chu@vidu.vn).", usage: USAGE };

  let displayName = null;
  if (rawName !== null) {
    const trimmed = rawName.trim();
    if (!trimmed || trimmed.length > BOOTSTRAP_NAME_MAX_LENGTH) {
      return {
        error: `--name phải từ 1 đến ${BOOTSTRAP_NAME_MAX_LENGTH} ký tự.`,
        usage: USAGE,
      };
    }
    displayName = trimmed;
  }

  return { email, displayName, confirmed, dryRun };
}

/** Kiểm tra env cho script; thiếu/sai báo lỗi không kèm giá trị secret. */
export function parseBootstrapEnv(source) {
  const rawUrl = source.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = source.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const databaseUrl = source.DATABASE_URL?.trim();

  if (!rawUrl) throw new Error("Thiếu NEXT_PUBLIC_SUPABASE_URL.");
  let projectUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("protocol");
    projectUrl = parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL không phải URL http(s) hợp lệ.");
  }
  if (!serviceKey) throw new Error("Thiếu SUPABASE_SERVICE_ROLE_KEY (chỉ đặt ở server/máy chạy script).");
  if (!databaseUrl) throw new Error("Thiếu DATABASE_URL.");
  if (!/^postgres(?:ql)?:\/\//.test(databaseUrl)) {
    throw new Error("DATABASE_URL không phải chuỗi kết nối Postgres hợp lệ.");
  }
  return { projectUrl, serviceKey, databaseUrl };
}

function deterministicProfileDefaults(email, displayName) {
  const localPart = email.split("@")[0] || "quan-tri";
  return {
    displayName: displayName || localPart.slice(0, BOOTSTRAP_NAME_MAX_LENGTH),
  };
}

/**
 * Chạy bootstrap. Có thể tiêm env/fetch/log để test mà không chạm mạng/DB thật.
 */
export async function runBootstrapAdmin({
  email,
  displayName = null,
  confirmed = false,
  dryRun = false,
  env = process.env,
  fetchImpl = fetch,
  log = console.log,
}) {
  const normalizedEmail = normalizeBootstrapEmail(email);
  if (!normalizedEmail) throw new Error("Email không hợp lệ.");
  if (!dryRun && !confirmed) {
    throw new Error("Cần thêm --yes để xác nhận ghi thay đổi (hoặc --dry-run để xem trước).");
  }

  const { projectUrl, serviceKey, databaseUrl } = parseBootstrapEnv(env);
  const sql = postgres(databaseUrl, {
    prepare: false,
    max: 1,
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
  });

  try {
    const existingUsers = await sql`
      SELECT id::text AS id, email
      FROM auth.users
      WHERE lower(email) = ${normalizedEmail}
      LIMIT 1
    `;
    const existingUser = existingUsers[0] ?? null;
    let userId = existingUser?.id ?? null;
    let createdAuthUser = false;

    if (!userId) {
      if (dryRun) {
        log(`[dry-run] Sẽ tạo user Supabase Auth cho ${normalizedEmail} rồi nâng lên admin.`);
        return { action: "would-create", email: normalizedEmail, userId: null, changed: true };
      }
      const response = await fetchImpl(`${projectUrl}/auth/v1/admin/users`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify({
          email: normalizedEmail,
          email_confirm: true,
          user_metadata: displayName ? { full_name: displayName } : {},
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const code = payload?.error_code || payload?.code || "unknown_error";
        throw new Error(`Supabase Admin API từ chối tạo user (HTTP ${response.status}, ${code}).`);
      }
      userId = payload?.id ?? payload?.user?.id ?? null;
      if (typeof userId !== "string" || !userId) {
        throw new Error("Supabase Admin API không trả về user id.");
      }
      createdAuthUser = true;
    }

    const existingProfiles = await sql`
      SELECT id::text AS id, role, username, slug, display_name
      FROM public.profiles
      WHERE id = ${userId}::uuid
      LIMIT 1
    `;
    let profile = existingProfiles[0] ?? null;

    if (!profile) {
      if (dryRun) {
        log(`[dry-run] User đã có nhưng thiếu hồ sơ — sẽ tạo profiles admin cho ${normalizedEmail}.`);
        return { action: "would-repair-profile", email: normalizedEmail, userId, changed: true };
      }
      const defaults = deterministicProfileDefaults(normalizedEmail, displayName);
      const compactId = userId.replace(/-/g, "");
      const inserted = await sql`
        INSERT INTO public.profiles (id, username, display_name, slug, role)
        VALUES (
          ${userId}::uuid,
          ${`user_${compactId.slice(0, 12)}`},
          ${defaults.displayName},
          ${`ban-doc-${compactId.slice(0, 8)}`},
          'reader'
        )
        ON CONFLICT (id) DO NOTHING
        RETURNING id::text AS id, role, username, slug, display_name
      `;
      profile =
        inserted[0] ??
        (
          await sql`
            SELECT id::text AS id, role, username, slug, display_name
            FROM public.profiles
            WHERE id = ${userId}::uuid
            LIMIT 1
          `
        )[0] ??
        null;
      if (!profile) throw new Error("Không tạo được hồ sơ profiles cho user.");
    }

    const previousRole = profile.role;
    const roleChanged = previousRole !== BOOTSTRAP_ADMIN_ROLE;
    const nameChanged = Boolean(displayName) && profile.display_name !== displayName;
    const changed = roleChanged || nameChanged || createdAuthUser;

    if (dryRun) {
      log(
        `[dry-run] ${createdAuthUser ? "Đã có user mới" : "User đã tồn tại"}; ` +
          `profiles.role: ${previousRole} → ${BOOTSTRAP_ADMIN_ROLE}` +
          `${displayName ? `; display_name → "${displayName}"` : ""}.`,
      );
      return { action: "would-update", email: normalizedEmail, userId, changed };
    }

    if (changed) {
      await sql.begin(async (tx) => {
        const updated = await tx`
          UPDATE public.profiles
          SET role = ${BOOTSTRAP_ADMIN_ROLE},
              display_name = ${displayName ?? profile.display_name},
              updated_at = now()
          WHERE id = ${userId}::uuid
          RETURNING id::text AS id, role, username, slug, display_name
        `;
        profile = updated[0];
        if (roleChanged) {
          await tx`
            INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, meta)
            VALUES (
              ${userId}::uuid,
              'auth.bootstrap_admin',
              'profile',
              ${userId},
              ${JSON.stringify({
                source: "scripts/bootstrap-admin.mjs",
                previousRole,
                newRole: BOOTSTRAP_ADMIN_ROLE,
              })}::jsonb
            )
          `;
        }
      });
    }

    log(
      changed
        ? `Đã bootstrap admin cho ${normalizedEmail} (role=${BOOTSTRAP_ADMIN_ROLE}, username=${profile.username}).`
        : `${normalizedEmail} đã là admin từ trước — không thay đổi gì.`,
    );
    return {
      action: createdAuthUser ? "created" : changed ? "updated" : "unchanged",
      email: normalizedEmail,
      userId,
      changed,
      profile,
    };
  } finally {
    await sql.end({ timeout: 5 }).catch(() => {});
  }
}

async function main() {
  const parsed = parseBootstrapArgs(process.argv.slice(2));
  if (parsed.help) {
    console.log(parsed.usage);
    return;
  }
  if (parsed.error) {
    console.error(parsed.error);
    if (parsed.usage) console.error(`\n${parsed.usage}`);
    process.exitCode = 1;
    return;
  }
  try {
    await runBootstrapAdmin(parsed);
  } catch (error) {
    console.error(`Bootstrap admin thất bại: ${error instanceof Error ? error.message : "unknown"}`);
    process.exitCode = 1;
  }
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : "";
if (import.meta.url === invokedPath) {
  await main();
}
