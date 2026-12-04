import { identifyVisitor } from "../../../../lib/server/analytics";
import { isSameOriginRequest } from "../../../../lib/server/request-origin";

export const runtime = "edge";

const SHARE_LIMIT = 20;
const SHARE_TTL_DAYS = 180;

type ShareRow = {
  token: string;
  chartType: string;
  label: string;
  viewCount: number;
  createdAt: number;
  expiresAt: number;
};

function responseHeaders(setCookie: string | null) {
  const headers = new Headers({ "cache-control": "no-store" });
  if (setCookie) headers.set("set-cookie", setCookie);
  return headers;
}

function present(row: ShareRow) {
  return {
    token: row.token,
    chartType: row.chartType,
    label: row.label,
    viewCount: Number(row.viewCount),
    sharePath: `/share/${row.token}`,
    createdAt: new Date(Number(row.createdAt) * 1000).toISOString(),
    expiresAt: new Date(Number(row.expiresAt) * 1000).toISOString(),
  };
}

export async function GET(request: Request) {
  try {
    const visitor = await identifyVisitor(request);
    const result = await visitor.db.prepare(
      `SELECT token, chart_type AS chartType, label, view_count AS viewCount, created_at AS createdAt, expires_at AS expiresAt
       FROM chart_shares WHERE user_id = ? ORDER BY created_at DESC LIMIT ${SHARE_LIMIT}`,
    ).bind(visitor.id).all<ShareRow>();
    return Response.json({ shares: (result.results ?? []).map(present) }, { headers: responseHeaders(visitor.setCookie) });
  } catch {
    return Response.json({ error: "分享记录暂时无法读取。" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
    const visitor = await identifyVisitor(request);
    const body = await request.json() as Record<string, unknown>;
    const chartId = typeof body.chartId === "string" && /^[0-9a-f-]{36}$/i.test(body.chartId) ? body.chartId : "";
    if (!chartId) return Response.json({ error: "请先保存命盘再分享。" }, { status: 400, headers: responseHeaders(visitor.setCookie) });

    const existing = await visitor.db.prepare(
      "SELECT payload, label FROM saved_charts WHERE id = ? AND user_id = ?",
    ).bind(chartId, visitor.id).first<{ payload: string; label: string }>();
    if (!existing) return Response.json({ error: "没有找到这张命盘。" }, { status: 404, headers: responseHeaders(visitor.setCookie) });

    const now = Math.floor(Date.now() / 1000);
    const token = crypto.randomUUID().replaceAll("-", "");
    const count = await visitor.db.prepare("SELECT COUNT(*) AS count FROM chart_shares WHERE user_id = ?").bind(visitor.id).first<{ count: number }>();
    if (Number(count?.count ?? 0) >= SHARE_LIMIT) {
      const oldest = await visitor.db.prepare(
        "SELECT token FROM chart_shares WHERE user_id = ? ORDER BY created_at ASC LIMIT 1",
      ).bind(visitor.id).first<{ token: string }>();
      if (oldest) await visitor.db.prepare("DELETE FROM chart_shares WHERE token = ? AND user_id = ?").bind(oldest.token, visitor.id).run();
    }

    await visitor.db.prepare(
      `INSERT INTO chart_shares (token, user_id, chart_type, label, payload, view_count, created_at, expires_at)
       VALUES (?, ?, 'ziwei', ?, ?, 0, ?, ?)`,
    ).bind(token, visitor.id, existing.label, existing.payload, now, now + SHARE_TTL_DAYS * 24 * 60 * 60).run();

    const share = present({ token, chartType: "ziwei", label: existing.label, viewCount: 0, createdAt: now, expiresAt: now + SHARE_TTL_DAYS * 24 * 60 * 60 });
    return Response.json({ share }, { status: 201, headers: responseHeaders(visitor.setCookie) });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "命盘分享无法创建。";
    return Response.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
    const visitor = await identifyVisitor(request);
    const token = new URL(request.url).searchParams.get("token") ?? "";
    if (!/^[0-9a-f]{32}$/i.test(token)) return Response.json({ error: "分享链接无效。" }, { status: 400, headers: responseHeaders(visitor.setCookie) });
    const removed = await visitor.db.prepare(
      "DELETE FROM chart_shares WHERE token = ? AND user_id = ? RETURNING token",
    ).bind(token, visitor.id).first<{ token: string }>();
    if (!removed) return Response.json({ error: "没有找到这条分享。" }, { status: 404, headers: responseHeaders(visitor.setCookie) });
    return Response.json({ ok: true }, { headers: responseHeaders(visitor.setCookie) });
  } catch {
    return Response.json({ error: "暂时无法撤销分享。" }, { status: 503 });
  }
}
