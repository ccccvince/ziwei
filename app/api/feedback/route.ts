import { identifyVisitor } from "../../../lib/server/analytics";
import { addUserFeedback, listUserFeedback, markUserFeedbackRead } from "../../../lib/server/feedback";
import { isSameOriginRequest } from "../../../lib/server/auth";

export const runtime = "edge";

export async function GET(request: Request) {
  try {
    const visitor = await identifyVisitor(request);
    const markRead = new URL(request.url).searchParams.get("markRead") === "1";
    if (markRead) await markUserFeedbackRead(visitor.id);
    const feedback = await listUserFeedback(visitor.id);
    const headers = new Headers({ "cache-control": "no-store" });
    if (visitor.setCookie) headers.set("set-cookie", visitor.setCookie);
    return Response.json({
      ...feedback,
      authenticated: Boolean(visitor.account),
      username: visitor.account?.username ?? null,
    }, { headers });
  } catch {
    return Response.json({ error: "反馈信箱暂时不可用。" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  }
  try {
    const visitor = await identifyVisitor(request);
    const body = await request.json() as Record<string, unknown>;
    const threadId = await addUserFeedback(visitor.id, body);
    const feedback = await listUserFeedback(visitor.id);
    const headers = new Headers({ "cache-control": "no-store" });
    if (visitor.setCookie) headers.set("set-cookie", visitor.setCookie);
    return Response.json({ ...feedback, threadId }, { status: 201, headers });
  } catch (cause) {
    return Response.json(
      { error: cause instanceof Error ? cause.message : "反馈无法提交。" },
      { status: 400 },
    );
  }
}
