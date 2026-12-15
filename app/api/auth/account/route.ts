import {
  clearAccountCookies,
  getAccountUser,
  isSameOriginRequest,
  validatePassword,
  verifyPassword,
} from "../../../../lib/server/auth";
import { getDatabase } from "../../../../lib/server/database";

export const runtime = "edge";

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  const user = await getAccountUser(request, false);
  if (!user) return Response.json({ error: "请先登录。" }, { status: 401 });

  let password = "";
  try {
    const body = await request.json() as Record<string, unknown>;
    password = validatePassword(body.password);
  } catch {
    return Response.json({ error: "请输入当前密码。" }, { status: 400 });
  }

  const db = await getDatabase();
  const credentials = await db.prepare(
    "SELECT password_hash AS passwordHash, password_salt AS passwordSalt, password_iterations AS passwordIterations FROM users WHERE id = ?",
  ).bind(user.id).first<{ passwordHash: string; passwordSalt: string; passwordIterations: number }>();
  const valid = credentials
    ? await verifyPassword(password, credentials.passwordHash, credentials.passwordSalt, Number(credentials.passwordIterations))
    : false;
  if (!valid) return Response.json({ error: "当前密码不正确。" }, { status: 401 });

  const statements = [
    db.prepare("DELETE FROM saved_charts WHERE user_id = ?").bind(user.id),
    db.prepare("DELETE FROM timeline_notes WHERE user_id = ?").bind(user.id),
    db.prepare("DELETE FROM chart_shares WHERE user_id = ?").bind(user.id),
    db.prepare("DELETE FROM chat_messages WHERE thread_id IN (SELECT id FROM chat_threads WHERE user_id = ?)").bind(user.id),
    db.prepare("DELETE FROM chat_threads WHERE user_id = ?").bind(user.id),
    db.prepare("DELETE FROM usage_events WHERE user_id = ?").bind(user.id),
    db.prepare("DELETE FROM feedback_messages WHERE thread_id IN (SELECT id FROM feedback_threads WHERE user_id = ?)").bind(user.id),
    db.prepare("DELETE FROM feedback_threads WHERE user_id = ?").bind(user.id),
    db.prepare("DELETE FROM user_sessions WHERE user_id = ?").bind(user.id),
    db.prepare("DELETE FROM invite_redemptions WHERE user_id = ?").bind(user.id),
    db.prepare("UPDATE anonymous_users SET account_id = NULL WHERE account_id = ?").bind(user.id),
  ];
  if (user.email) statements.push(db.prepare("DELETE FROM email_verification_codes WHERE email = ?").bind(user.email));
  statements.push(db.prepare("DELETE FROM users WHERE id = ?").bind(user.id));
  await db.batch(statements);

  const headers = new Headers({ "cache-control": "no-store" });
  for (const cookie of clearAccountCookies(request)) headers.append("set-cookie", cookie);
  return Response.json({ message: "账号及已保存命盘已删除。" }, { headers });
}
