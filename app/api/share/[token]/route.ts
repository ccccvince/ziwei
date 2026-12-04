import { getDatabase } from "../../../../lib/server/database";

export const runtime = "edge";

type ShareRow = {
  token: string;
  chartType: string;
  label: string;
  payload: string;
  createdAt: number;
  expiresAt: number;
  creatorVip?: number | null;
  creatorVipExpiresAt?: number | null;
  creatorReferralCode?: string | null;
};

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const headers = new Headers({ "cache-control": "no-store" });
  try {
    const { token } = await context.params;
    if (!/^[0-9a-f]{32}$/i.test(token)) return Response.json({ error: "分享链接无效。" }, { status: 400, headers });

    const db = await getDatabase();
    const row = await db.prepare(
      `SELECT s.token, s.chart_type AS chartType, s.label, s.payload, s.created_at AS createdAt, s.expires_at AS expiresAt,
              u.vip AS creatorVip, u.vip_expires_at AS creatorVipExpiresAt, u.referral_code AS creatorReferralCode
       FROM chart_shares s
       LEFT JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`,
    ).bind(token).first<ShareRow>();
    if (!row) return Response.json({ error: "这条分享不存在或已被撤销。" }, { status: 404, headers });

    const now = Math.floor(Date.now() / 1000);
    if (Number(row.expiresAt) < now) {
      return Response.json({ error: "这条分享链接已过期。" }, { status: 410, headers });
    }

    await db.prepare("UPDATE chart_shares SET view_count = view_count + 1 WHERE token = ?").bind(token).run();

    let form: unknown = null;
    try {
      form = JSON.parse(row.payload);
    } catch {
      return Response.json({ error: "这份分享的命盘资料无法读取。" }, { status: 500, headers });
    }

    const creatorIsVip = Boolean(
      row.creatorVip && Number(row.creatorVip) > 0 && (!row.creatorVipExpiresAt || Number(row.creatorVipExpiresAt) > now),
    );

    return Response.json({
      ok: true,
      chartType: row.chartType,
      label: row.label,
      form,
      creatorIsVip,
      creatorReferralCode: row.creatorReferralCode ?? null,
      createdAt: new Date(Number(row.createdAt) * 1000).toISOString(),
      expiresAt: new Date(Number(row.expiresAt) * 1000).toISOString(),
    }, { headers });
  } catch {
    return Response.json({ error: "分享内容暂时无法读取。" }, { status: 503, headers });
  }
}
