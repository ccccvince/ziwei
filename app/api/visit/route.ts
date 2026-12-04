import { identifyVisitor } from "../../../lib/server/analytics";

export const runtime = "edge";

export async function POST(request: Request) {
  try {
    const visitor = await identifyVisitor(request, true);
    const headers = new Headers({ "cache-control": "no-store" });
    if (visitor.setCookie) headers.set("set-cookie", visitor.setCookie);
    return Response.json({ ok: true }, { headers });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
