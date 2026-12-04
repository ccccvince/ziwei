import { isAdminRequest } from "../../../../lib/server/admin-auth";
import { invalidateAdminStatusCache } from "../../../../lib/server/admin-status-cache";
import { isSameOriginRequest } from "../../../../lib/server/auth";
import { getDatabase } from "../../../../lib/server/database";
import { maskEmail } from "../../../../lib/server/email-code";

export const runtime = "edge";

function unauthorized() {
  return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
}

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  try {
    const url = new URL(request.url);
    const query = url.searchParams.get("query")?.trim() ?? "";
    const type = url.searchParams.get("type") || "all";
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10) || 20));
    const offset = (page - 1) * limit;

    const db = await getDatabase();

    const registeredSub = `
      SELECT
        u.id,
        u.username,
        u.email,
        u.status,
        COALESCE(u.vip, 0) AS vip,
        COALESCE(u.vip_expires_at, 0) AS vipExpiresAt,
        1 AS registered,
        u.created_at AS firstSeenAt,
        u.last_seen_at AS lastSeenAt,
        u.login_count AS visitCount,
        (SELECT COUNT(*) FROM usage_events e WHERE e.user_id = u.id AND e.event_type = 'ai_question') AS aiQuestions,
        (SELECT COUNT(*) FROM saved_charts c WHERE c.user_id = u.id) AS savedCharts,
        COALESCE((SELECT a.masked_ip FROM anonymous_users a WHERE a.account_id = u.id ORDER BY a.last_seen_at DESC LIMIT 1), '未记录') AS maskedIp,
        COALESCE((SELECT a.device_label FROM anonymous_users a WHERE a.account_id = u.id ORDER BY a.last_seen_at DESC LIMIT 1), '尚未识别设备') AS deviceLabel,
        (SELECT COUNT(DISTINCT a.id) FROM anonymous_users a WHERE a.account_id = u.id) AS deviceCount
      FROM users u
      WHERE 1=1
    `;

    const anonSub = `
      SELECT
        a.id,
        NULL AS username,
        NULL AS email,
        'anonymous' AS status,
        0 AS vip,
        0 AS vipExpiresAt,
        0 AS registered,
        a.first_seen_at AS firstSeenAt,
        a.last_seen_at AS lastSeenAt,
        a.visit_count AS visitCount,
        a.ai_question_count AS aiQuestions,
        (SELECT COUNT(*) FROM saved_charts c WHERE c.user_id = a.id) AS savedCharts,
        COALESCE(a.masked_ip, '未记录') AS maskedIp,
        COALESCE(a.device_label, '尚未识别设备') AS deviceLabel,
        1 AS deviceCount
      FROM anonymous_users a
      WHERE a.account_id IS NULL
    `;

    const params: unknown[] = [];
    let filteredSql = "";

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (type === "anonymous") {
      filteredSql = anonSub;
      if (query) {
        filteredSql += ` AND (a.id LIKE ? OR a.masked_ip LIKE ?)`;
        params.push(`%${query}%`, `%${query}%`);
      }
    } else if (type === "vip") {
      filteredSql = `${registeredSub} AND u.vip > 0 AND (u.vip_expires_at IS NULL OR u.vip_expires_at = 0 OR u.vip_expires_at > ${nowSeconds})`;
      if (query) {
        filteredSql += ` AND (u.username LIKE ? OR u.email LIKE ? OR u.id LIKE ?)`;
        params.push(`%${query}%`, `%${query}%`, `%${query}%`);
      }
    } else if (type === "frozen") {
      filteredSql = `${registeredSub} AND u.status = 'frozen'`;
      if (query) {
        filteredSql += ` AND (u.username LIKE ? OR u.email LIKE ? OR u.id LIKE ?)`;
        params.push(`%${query}%`, `%${query}%`, `%${query}%`);
      }
    } else if (type === "registered") {
      filteredSql = registeredSub;
      if (query) {
        filteredSql += ` AND (u.username LIKE ? OR u.email LIKE ? OR u.id LIKE ?)`;
        params.push(`%${query}%`, `%${query}%`, `%${query}%`);
      }
    } else {
      if (query) {
        filteredSql = `
          SELECT * FROM (
            ${registeredSub} AND (u.username LIKE ? OR u.email LIKE ? OR u.id LIKE ?)
            UNION ALL
            ${anonSub} AND (a.id LIKE ? OR a.masked_ip LIKE ?)
          )
        `;
        params.push(`%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`);
      } else {
        filteredSql = `
          SELECT * FROM (
            ${registeredSub}
            UNION ALL
            ${anonSub}
          )
        `;
      }
    }

    const countSql = `SELECT COUNT(*) AS total FROM (${filteredSql})`;
    const countRow = await db.prepare(countSql).bind(...params).first<{ total: number }>();
    const total = Number(countRow?.total ?? 0);

    const dataSql = `${filteredSql} ORDER BY lastSeenAt DESC LIMIT ? OFFSET ?`;
    const dataParams = [...params, limit, offset];
    const dataResult = await db.prepare(dataSql).bind(...dataParams).all<{
      id: string;
      username: string | null;
      email: string | null;
      status: string;
      vip: number;
      vipExpiresAt: number;
      registered: number;
      firstSeenAt: number;
      lastSeenAt: number;
      visitCount: number;
      aiQuestions: number;
      savedCharts: number;
      maskedIp: string;
      deviceLabel: string;
      deviceCount: number;
    }>();

    const users = (dataResult.results ?? []).map((row) => {
      const expiresAt = Number(row.vipExpiresAt) || 0;
      const vipActive = Number(row.vip) > 0 && (expiresAt === 0 || expiresAt > nowSeconds);
      return {
        id: row.id,
        username: row.username,
        maskedId: `${row.id.slice(0, 8)}…`,
        email: row.email,
        maskedEmail: row.email ? maskEmail(row.email) : null,
        status: row.status,
        vip: vipActive,
        vipLevel: Number(row.vip) || 0,
        vipExpiresAt: expiresAt || null,
        registered: Boolean(row.registered),
        firstSeenAt: Number(row.firstSeenAt),
        lastSeenAt: Number(row.lastSeenAt),
        visitCount: Number(row.visitCount),
        aiQuestions: Number(row.aiQuestions),
        savedCharts: Number(row.savedCharts),
        maskedIp: row.maskedIp,
        deviceLabel: row.deviceLabel,
        deviceCount: Number(row.deviceCount),
      };
    });

    return Response.json({
      users,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    }, { headers: { "cache-control": "no-store" } });
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message : "读取用户列表失败。" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id : "";
    const status = body.status === "active" || body.status === "frozen" ? body.status : "";
    const vip = typeof body.vip === "boolean"
      ? (body.vip ? 1 : 0)
      : typeof body.vipLevel === "number"
        ? Math.max(0, Math.floor(body.vipLevel))
        : null;
    const durationDays = typeof body.durationDays === "number" && Number.isFinite(body.durationDays)
      ? Math.max(0, Math.floor(body.durationDays))
      : typeof body.durationDays === "string" && body.durationDays.trim() !== ""
        ? Math.max(0, parseInt(body.durationDays, 10) || 0)
        : null;
    const note = typeof body.note === "string" ? body.note.slice(0, 100) : "管理员后台操作";

    if (!id || (!status && vip === null)) throw new Error("用户信息不完整。 ");
    const db = await getDatabase();
    const exists = await db.prepare("SELECT id FROM users WHERE id = ?").bind(id).first<{ id: string }>();
    if (!exists) throw new Error("只可管理已注册账号。 ");

    const now = Math.floor(Date.now() / 1000);
    const batchStatements = [];

    if (status) {
      batchStatements.push(db.prepare("UPDATE users SET status = ? WHERE id = ?").bind(status, id));
    }

    let calculatedExpiresAt: number | null = null;
    if (vip !== null) {
      if (vip > 0) {
        const days = durationDays !== null ? durationDays : 30;
        calculatedExpiresAt = days > 0 ? now + days * 86400 : 0;
        batchStatements.push(
          db.prepare("UPDATE users SET vip = ?, vip_expires_at = ? WHERE id = ?").bind(vip, calculatedExpiresAt, id),
          db.prepare("INSERT INTO vip_orders (id, user_id, order_type, vip_level, duration_days, price_cents, note, created_at) VALUES (?, ?, 'admin_grant', ?, ?, 0, ?, ?)").bind(crypto.randomUUID(), id, vip, days, note, now),
        );
      } else {
        calculatedExpiresAt = 0;
        batchStatements.push(
          db.prepare("UPDATE users SET vip = 0, vip_expires_at = 0 WHERE id = ?").bind(id),
          db.prepare("INSERT INTO vip_orders (id, user_id, order_type, vip_level, duration_days, price_cents, note, created_at) VALUES (?, ?, 'admin_revoke', 0, 0, 0, ?, ?)").bind(crypto.randomUUID(), id, note, now),
        );
      }
    }

    if (status === "frozen") {
      batchStatements.push(db.prepare("DELETE FROM user_sessions WHERE user_id = ?").bind(id));
    }

    await db.batch(batchStatements);
    invalidateAdminStatusCache();
    return Response.json({
      ok: true,
      status: status || undefined,
      vip: vip === null ? undefined : vip > 0,
      vipExpiresAt: calculatedExpiresAt,
    }, { headers: { "cache-control": "no-store" } });
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message.trim() : "用户信息无法更新。" }, { status: 400 });
  }
}
