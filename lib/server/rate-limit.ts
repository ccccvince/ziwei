const LIMIT = 20;
const WINDOW_SECONDS = 60 * 60;
const memory = new Map<string, { count: number; resetAt: number }>();

function clientAddress(request: Request) {
  return request.headers.get("cf-connecting-ip")
    || request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "local-preview";
}

async function digest(value: string) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function memoryLimit(bucket: string, resetAt: number) {
  if (memory.size >= 1024) {
    const now = Math.floor(Date.now() / 1000);
    for (const [key, entry] of memory) {
      if (entry.resetAt <= now) memory.delete(key);
    }
  }
  const current = memory.get(bucket);
  if (!current || current.resetAt <= Math.floor(Date.now() / 1000)) {
    memory.set(bucket, { count: 1, resetAt });
    return { allowed: true, remaining: LIMIT - 1, resetAt };
  }
  current.count += 1;
  return { allowed: current.count <= LIMIT, remaining: Math.max(0, LIMIT - current.count), resetAt: current.resetAt };
}

export async function checkAiRateLimit(request: Request) {
  const now = Math.floor(Date.now() / 1000);
  const resetAt = Math.floor(now / WINDOW_SECONDS) * WINDOW_SECONDS + WINDOW_SECONDS;
  const salt = process.env.RATE_LIMIT_SALT || "xuanshu-public-rate-limit-v1";
  const identity = await digest(`${salt}:${clientAddress(request)}`);
  const bucket = `${Math.floor(now / WINDOW_SECONDS)}:${identity}`;

  try {
    const { env } = await import("cloudflare:workers");
    const db = env.DB;
    if (!db) return memoryLimit(bucket, resetAt);
    const result = await db.prepare(
      "INSERT INTO ai_rate_limits (bucket, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET count = count + 1 RETURNING count",
    ).bind(bucket, resetAt).first<{ count: number }>();
    const count = Number(result?.count ?? 1);
    return { allowed: count <= LIMIT, remaining: Math.max(0, LIMIT - count), resetAt };
  } catch {
    return memoryLimit(bucket, resetAt);
  }
}
