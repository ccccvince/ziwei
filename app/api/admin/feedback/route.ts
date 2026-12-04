import { isAdminRequest } from "../../../../lib/server/admin-auth";
import { invalidateAdminStatusCache } from "../../../../lib/server/admin-status-cache";
import { isSameOriginRequest } from "../../../../lib/server/request-origin";
import {
  getAdminFeedbackThread,
  listAdminFeedback,
  markAdminFeedbackRead,
  replyToFeedback,
  setFeedbackStatus,
} from "../../../../lib/server/feedback";

export const runtime = "edge";

function unauthorized() {
  return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
}

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  try {
    const threadId = new URL(request.url).searchParams.get("id");
    return Response.json(
      threadId ? await getAdminFeedbackThread(threadId) : { threads: await listAdminFeedback() },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message : "反馈无法读取。" }, { status: 404 });
  }
}

export async function POST(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const threadId = typeof body.threadId === "string" ? body.threadId : "";
    if (!threadId) throw new Error("反馈会话不存在。");
    await replyToFeedback(threadId, body.content);
    invalidateAdminStatusCache();
    return Response.json(await getAdminFeedbackThread(threadId), { status: 201, headers: { "cache-control": "no-store" } });
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message : "回复无法发送。" }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const threadId = typeof body.threadId === "string" ? body.threadId : "";
    if (!threadId) throw new Error("反馈会话不存在。");
    if (body.action === "mark-read") await markAdminFeedbackRead(threadId);
    if (body.action === "status") await setFeedbackStatus(threadId, body.status === "closed" ? "closed" : "open");
    invalidateAdminStatusCache();
    return Response.json(await getAdminFeedbackThread(threadId), { headers: { "cache-control": "no-store" } });
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message : "反馈状态无法更新。" }, { status: 400 });
  }
}
