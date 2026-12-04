import { getDatabase } from "./database";
import { sha256Hex } from "./auth";

function clientAddress(request: Request) {
  return request.headers.get("cf-connecting-ip")
    || request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "local-preview";
}

export async function checkAuthRateLimit(request: Request, action: "login" | "register" | "email-code") {
  const now = Math.floor(Date.now() / 1000);
  const windowSeconds = action === "login" ? 15 * 60 : 60 * 60;
  const limit = action === "login" ? 15 : action === "email-code" ? 10 : 8;
  const resetAt = Math.floor(now / windowSeconds) * windowSeconds + windowSeconds;
  const salt = process.env.RATE_LIMIT_SALT || "zhiwei-auth-rate-limit-v1";
  const identity = await sha256Hex(`${salt}:${clientAddress(request)}`);
  const bucket = `auth:${action}:${Math.floor(now / windowSeconds)}:${identity}`;
  const db = await getDatabase();
  const result = await db.prepare(
    `INSERT INTO ai_rate_limits (bucket, count, reset_at) VALUES (?, 1, ?)
     ON CONFLICT(bucket) DO UPDATE SET count = count + 1 RETURNING count`,
  ).bind(bucket, resetAt).first<{ count: number }>();
  const count = Number(result?.count ?? 1);
  return { allowed: count <= limit, retryAfter: Math.max(1, resetAt - now) };
}
