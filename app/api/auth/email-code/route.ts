import { checkAuthRateLimit } from "../../../../lib/server/auth-rate-limit";
import { isSameOriginRequest } from "../../../../lib/server/auth";
import { createEmailCode, invalidateEmailCode, sendEmailCode, validateEmail } from "../../../../lib/server/email-verification";
import { getDatabase } from "../../../../lib/server/database";
import { getRegistrationSettings } from "../../../../lib/server/registration";

export const runtime = "edge";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  const rate = await checkAuthRateLimit(request, "email-code");
  if (!rate.allowed) {
    return Response.json({ error: "验证码请求较多，请稍后再试。" }, { status: 429, headers: { "retry-after": String(rate.retryAfter) } });
  }

  const settings = await getRegistrationSettings();
  if (!settings.emailVerificationEnabled || !settings.resendConfigured) {
    return Response.json({ error: "邮箱注册当前未开启。" }, { status: 503 });
  }

  let email = "";
  try {
    const body = await request.json() as Record<string, unknown>;
    email = validateEmail(body.email);
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message : "请输入有效的邮箱地址。" }, { status: 400 });
  }

  const db = await getDatabase();
  const existing = await db.prepare("SELECT id FROM users WHERE email_normalized = ?").bind(email).first<{ id: string }>();
  if (existing) {
    return Response.json(
      { message: "如果该邮箱可以注册，验证码会发送到邮箱。", retryAfter: 60 },
      { status: 202, headers: { "cache-control": "no-store" } },
    );
  }

  const created = await createEmailCode(email);
  if (!created.allowed) {
    return Response.json(
      { error: `请在 ${created.retryAfter} 秒后重新发送。`, retryAfter: created.retryAfter },
      { status: 429, headers: { "retry-after": String(created.retryAfter) } },
    );
  }
  try {
    await sendEmailCode(email, created.code, created.id);
    return Response.json(
      { message: "验证码已发送，请检查邮箱。", retryAfter: created.retryAfter },
      { status: 202, headers: { "cache-control": "no-store" } },
    );
  } catch (cause) {
    await invalidateEmailCode(created.id);
    return Response.json({ error: cause instanceof Error ? cause.message : "验证码邮件暂时无法发送。" }, { status: 502 });
  }
}
