import { isAdminRequest } from "../../../../lib/server/admin-auth";
import { invalidateAdminStatusCache } from "../../../../lib/server/admin-status-cache";
import { isSameOriginRequest } from "../../../../lib/server/request-origin";
import { getDatabase } from "../../../../lib/server/database";

export const runtime = "edge";

export async function POST(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const days = Math.floor(Number(body.days ?? 180));
    if (!Number.isFinite(days) || days < 30 || days > 3650) throw new Error("保留天数需在 30–3650 天之间。");
    const cutoff = Math.floor(Date.now() / 1000) - days * 24 * 60 * 60;
    const db = await getDatabase();
    const removed = await db.prepare("DELETE FROM usage_events WHERE created_at < ? RETURNING id").bind(cutoff).all<{ id: string }>();
    invalidateAdminStatusCache();
    return Response.json({ ok: true, deleted: removed.results?.length ?? 0 }, { headers: { "cache-control": "no-store" } });
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message : "清理失败。" }, { status: 400 });
  }
}