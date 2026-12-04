import { identifyVisitor, recordUsageEvent } from "../../../../lib/server/analytics";

export const runtime = "edge";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "命盘编号无效。" }, { status: 400 });
    const visitor = await identifyVisitor(request);
    const result = await visitor.db.prepare(
      "DELETE FROM saved_charts WHERE id = ? AND user_id = ? RETURNING id",
    ).bind(id, visitor.id).first<{ id: string }>();
    if (!result) return Response.json({ error: "没有找到这张命盘。" }, { status: 404 });
    await recordUsageEvent(visitor, "chart_delete");
    const headers = new Headers({ "cache-control": "no-store" });
    if (visitor.setCookie) headers.set("set-cookie", visitor.setCookie);
    return Response.json({ ok: true }, { headers });
  } catch {
    return Response.json({ error: "暂时无法删除命盘。" }, { status: 503 });
  }
}
