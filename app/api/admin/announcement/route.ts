import { isAdminRequest } from "../../../../lib/server/admin-auth";
import { invalidateAdminStatusCache } from "../../../../lib/server/admin-status-cache";
import { isSameOriginRequest } from "../../../../lib/server/request-origin";
import { getAnnouncement, saveAnnouncement } from "../../../../lib/server/announcement";

export const runtime = "edge";

function unauthorized() {
  return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
}

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  return Response.json(
    { announcement: await getAnnouncement(true) },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function PUT(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const announcement = await saveAnnouncement({
      title: typeof body.title === "string" ? body.title : "网站公告",
      content: typeof body.content === "string" ? body.content : "",
      enabled: Boolean(body.enabled),
    });
    invalidateAdminStatusCache();
    return Response.json({ announcement }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "公告设置无法保存。" }, { status: 400 });
  }
}
