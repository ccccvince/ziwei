import { isAdminRequest } from "../../../../lib/server/admin-auth";
import { invalidateAdminStatusCache } from "../../../../lib/server/admin-status-cache";
import { clearAiCache, getAiCacheStats } from "../../../../lib/server/ai-cache";
import { isSameOriginRequest } from "../../../../lib/server/auth";

export const runtime = "edge";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  return Response.json(await getAiCacheStats(), { headers: { "cache-control": "no-store" } });
}

export async function DELETE(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  await clearAiCache();
  invalidateAdminStatusCache();
  return Response.json({ ok: true, stats: await getAiCacheStats() }, { headers: { "cache-control": "no-store" } });
}
