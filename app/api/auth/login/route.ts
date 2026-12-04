import { checkAuthRateLimit } from "../../../../lib/server/auth-rate-limit";
import {
  createAccountSession,
  isSameOriginRequest,
  mergeVisitorIntoAccount,
  normalizeUsername,
  validatePassword,
  verifyPassword,
} from "../../../../lib/server/auth";
import { getDatabase } from "../../../../lib/server/database";

export const runtime = "edge";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  const rate = await checkAuthRateLimit(request, "login");
  if (!rate.allowed) {
    return Response.json({ error: "尝试次数较多，请稍后再试。" }, { status: 429, headers: { "retry-after": String(rate.retryAfter) } });
  }

  let username = "";
  let password = "";
  try {
    const body = await request.json() as Record<string, unknown>;
    username = typeof body.username === "string" ? normalizeUsername(body.username) : "";
    password = validatePassword(body.password);
  } catch {
    return Response.json({ error: "用户名或密码不正确。" }, { status: 401 });
  }

  const db = await getDatabase();
  const user = await db.prepare(
    `SELECT id, username, password_hash AS passwordHash, password_salt AS passwordSalt,
      password_iterations AS passwordIterations, status
     FROM users WHERE username_normalized = ?`,
  ).bind(username).first<{
    id: string;
    username: string;
    passwordHash: string;
    passwordSalt: string;
    passwordIterations: number;
    status: string;
  }>();
  const valid = user && user.status === "active"
    ? await verifyPassword(password, user.passwordHash, user.passwordSalt, Number(user.passwordIterations))
    : false;
  if (!user || !valid) return Response.json({ error: "用户名或密码不正确。" }, { status: 401 });

  const now = Math.floor(Date.now() / 1000);
  await db.prepare(
    "UPDATE users SET last_login_at = ?, last_seen_at = ?, login_count = login_count + 1 WHERE id = ?",
  ).bind(now, now, user.id).run();
  await mergeVisitorIntoAccount(request, user.id);
  const sessionCookie = await createAccountSession(request, user.id);
  return Response.json(
    { user: { id: user.id, username: user.username }, message: "登录成功，命盘已同步。" },
    { headers: { "cache-control": "no-store", "set-cookie": sessionCookie } },
  );
}
