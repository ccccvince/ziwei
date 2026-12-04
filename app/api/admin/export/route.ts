import { getPersistentAdminStats } from "../../../../lib/server/analytics";
import { isAdminRequest } from "../../../../lib/server/admin-auth";
import { getAiCacheStats } from "../../../../lib/server/ai-cache";
import { getDatabase } from "../../../../lib/server/database";
import { maskEmail } from "../../../../lib/server/email-code";
import { listInviteCodes, listInviteRedemptions } from "../../../../lib/server/invites";

export const runtime = "edge";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  const db = await getDatabase();
  const users = await db.prepare(
    `SELECT u.id, u.username, u.email, u.status, u.vip, u.created_at AS createdAt, u.last_login_at AS lastLoginAt, u.last_seen_at AS lastSeenAt, u.login_count AS loginCount,
       COALESCE((SELECT a.masked_ip FROM anonymous_users a WHERE a.account_id = u.id ORDER BY a.last_seen_at DESC LIMIT 1), '未记录') AS maskedIp,
       COALESCE((SELECT a.device_label FROM anonymous_users a WHERE a.account_id = u.id ORDER BY a.last_seen_at DESC LIMIT 1), '尚未识别设备') AS deviceLabel,
       (SELECT COUNT(*) FROM anonymous_users a WHERE a.account_id = u.id) AS deviceCount
     FROM users u ORDER BY u.created_at DESC LIMIT 5000`,
  ).all<{ id: string; username: string; email: string | null; status: string; vip: number; createdAt: number; lastLoginAt: number | null; lastSeenAt: number; loginCount: number; maskedIp: string; deviceLabel: string; deviceCount: number }>();
  const [persistent, cache, invites, redemptions] = await Promise.all([
    getPersistentAdminStats(), getAiCacheStats(), listInviteCodes(), listInviteRedemptions(),
  ]);
  const payload = {
    exportedAt: new Date().toISOString(),
    scope: "运营与账号汇总；包含脱敏 IP 与设备摘要，不含完整 IP、完整 User-Agent、密码、会话、生辰资料、命盘内容、问题原文或 AI 回答。",
    summary: persistent,
    aiCache: cache,
    users: (users.results ?? []).map((user) => ({
      id: user.id,
      username: user.username,
      email: user.email ? maskEmail(user.email) : null,
      status: user.status,
      vip: Number(user.vip) === 1,
      createdAt: Number(user.createdAt),
      lastLoginAt: user.lastLoginAt == null ? null : Number(user.lastLoginAt),
      lastSeenAt: Number(user.lastSeenAt),
      loginCount: Number(user.loginCount),
      maskedIp: user.maskedIp,
      deviceLabel: user.deviceLabel,
      deviceCount: Number(user.deviceCount),
    })),
    invitations: { codes: invites, redemptions },
  };
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="zhiwei-admin-export-${date}.json"`,
      "cache-control": "no-store",
    },
  });
}
