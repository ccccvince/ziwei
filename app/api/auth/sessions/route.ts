import { deleteOtherAccountSessions, getAccountUser, isSameOriginRequest } from "../../../../lib/server/auth";

export const runtime = "edge";

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  const user = await getAccountUser(request, false);
  if (!user) return Response.json({ error: "请先登录。" }, { status: 401 });
  const removed = await deleteOtherAccountSessions(request, user.id);
  return Response.json({ message: removed ? `已退出其他 ${removed} 个设备。` : "没有其他已登录设备。" }, { headers: { "cache-control": "no-store" } });
}
