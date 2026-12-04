import { clearAccountCookies, deleteAccountSession, isSameOriginRequest } from "../../../../lib/server/auth";

export const runtime = "edge";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确。" }, { status: 403 });
  await deleteAccountSession(request);
  const headers = new Headers({ "cache-control": "no-store" });
  for (const cookie of clearAccountCookies(request)) headers.append("set-cookie", cookie);
  return Response.json({ ok: true }, { headers });
}
