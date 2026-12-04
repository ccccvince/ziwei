import { checkAuthRateLimit } from "../../../../lib/server/auth-rate-limit";
import { hashPassword, isSameOriginRequest, validatePassword } from "../../../../lib/server/auth";
import { checkEmailCode, claimEmailCode, validateEmail, validateEmailCode } from "../../../../lib/server/email-verification";
import { getDatabase } from "../../../../lib/server/database";

export const runtime = "edge";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  const rate = await checkAuthRateLimit(request, "register");
  if (!rate.allowed) return Response.json({ error: "尝试次数较多，请稍后再试。" }, { status: 429, headers: { "retry-after": String(rate.retryAfter) } });

  let email = "";
  let code = "";
  let password = "";
  try {
    const body = await request.json() as Record<string, unknown>;
    email = validateEmail(body.email);
    code = validateEmailCode(body.emailCode);
    password = validatePassword(body.password);
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message : "重置信息不完整。" }, { status: 400 });
  }

  const checked = await checkEmailCode(email, code, "password-reset");
  if (!checked.valid || !checked.id) return Response.json({ error: "验证码不正确或已过期。" }, { status: 400 });
  const claimed = await claimEmailCode(checked.id);
  if (!claimed) return Response.json({ error: "验证码已使用，请重新获取。" }, { status: 400 });

  const db = await getDatabase();
  const user = await db.prepare("SELECT id FROM users WHERE email_normalized = ? AND status = 'active'").bind(email).first<{ id: string }>();
  if (!user) return Response.json({ error: "验证码不正确或已过期。" }, { status: 400 });
  const credentials = await hashPassword(password);
  await db.batch([
    db.prepare("UPDATE users SET password_hash = ?, password_salt = ?, password_iterations = ? WHERE id = ?")
      .bind(credentials.hash, credentials.salt, credentials.iterations, user.id),
    db.prepare("DELETE FROM user_sessions WHERE user_id = ?").bind(user.id),
  ]);
  return Response.json({ message: "密码已重置，请使用新密码登录。" }, { headers: { "cache-control": "no-store" } });
}
