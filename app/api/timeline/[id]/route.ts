import { identifyVisitor } from "../../../../lib/server/analytics";
import { isSameOriginRequest } from "../../../../lib/server/auth";
import {
  isValidEventDate,
  normalizeCategory,
  normalizeMood,
  normalizeVerdict,
  type TimelineNote,
} from "../../../../lib/timeline";

export const runtime = "edge";

type TimelineRow = {
  id: string;
  eventDate: string;
  category: string;
  chartId: string | null;
  chartLabel: string | null;
  sourceMessageId: string | null;
  title: string;
  prediction: string;
  reality: string;
  verdict: string;
  mood: string;
  createdAt: number;
  updatedAt: number;
};

function responseHeaders(setCookie: string | null) {
  const headers = new Headers({ "cache-control": "no-store" });
  if (setCookie) headers.set("set-cookie", setCookie);
  return headers;
}

function present(row: TimelineRow): TimelineNote {
  return {
    id: row.id,
    eventDate: row.eventDate,
    category: normalizeCategory(row.category),
    chartId: row.chartId || null,
    chartLabel: row.chartLabel || null,
    sourceMessageId: row.sourceMessageId || null,
    title: row.title,
    prediction: row.prediction || "",
    reality: row.reality || "",
    verdict: normalizeVerdict(row.verdict),
    mood: normalizeMood(row.mood),
    createdAt: new Date(Number(row.createdAt) * 1000).toISOString(),
    updatedAt: new Date(Number(row.updatedAt) * 1000).toISOString(),
  };
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  }
  try {
    const { id } = await context.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return Response.json({ error: "手账编号无效。" }, { status: 400 });
    }
    const visitor = await identifyVisitor(request);
    const existing = await visitor.db.prepare(
      `SELECT id, event_date AS eventDate, category, chart_id AS chartId, chart_label AS chartLabel,
              source_message_id AS sourceMessageId, title, prediction, reality, verdict, mood,
              created_at AS createdAt, updated_at AS updatedAt
       FROM timeline_notes WHERE id = ? AND user_id = ?`,
    ).bind(id, visitor.id).first<TimelineRow>();
    if (!existing) {
      return Response.json({ error: "没有找到这条手账记录。" }, { status: 404, headers: responseHeaders(visitor.setCookie) });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const eventDate = typeof body.eventDate === "string" && body.eventDate.trim()
      ? body.eventDate.trim()
      : existing.eventDate;
    if (!isValidEventDate(eventDate)) {
      return Response.json({ error: "日期格式不正确，请使用 YYYY-MM-DD。" }, { status: 400, headers: responseHeaders(visitor.setCookie) });
    }

    const title = body.title !== undefined
      ? (typeof body.title === "string" ? body.title.trim().slice(0, 80) : "")
      : existing.title;
    if (Array.from(title).length < 1) {
      return Response.json({ error: "请填写手账标题。" }, { status: 400, headers: responseHeaders(visitor.setCookie) });
    }

    const category = body.category !== undefined ? normalizeCategory(body.category) : normalizeCategory(existing.category);
    const prediction = body.prediction !== undefined
      ? (typeof body.prediction === "string" ? body.prediction.trim().slice(0, 500) : "")
      : existing.prediction;
    const reality = body.reality !== undefined
      ? (typeof body.reality === "string" ? body.reality.trim().slice(0, 800) : "")
      : existing.reality;
    const verdict = body.verdict !== undefined ? normalizeVerdict(body.verdict) : normalizeVerdict(existing.verdict);
    const mood = body.mood !== undefined ? normalizeMood(body.mood) : normalizeMood(existing.mood);
    const chartId = body.chartId !== undefined
      ? (typeof body.chartId === "string" && /^[0-9a-f-]{36}$/i.test(body.chartId.trim()) ? body.chartId.trim() : null)
      : existing.chartId;
    const chartLabel = body.chartLabel !== undefined
      ? (typeof body.chartLabel === "string" && body.chartLabel.trim() ? body.chartLabel.trim().slice(0, 80) : null)
      : existing.chartLabel;

    const now = Math.floor(Date.now() / 1000);
    await visitor.db.prepare(
      `UPDATE timeline_notes
       SET event_date = ?, category = ?, chart_id = ?, chart_label = ?,
           title = ?, prediction = ?, reality = ?, verdict = ?, mood = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    ).bind(
      eventDate,
      category,
      chartId,
      chartLabel,
      title,
      prediction,
      reality,
      verdict,
      mood,
      now,
      id,
      visitor.id,
    ).run();

    return Response.json(
      {
        note: present({
          id,
          eventDate,
          category,
          chartId,
          chartLabel,
          sourceMessageId: existing.sourceMessageId,
          title,
          prediction,
          reality,
          verdict,
          mood,
          createdAt: existing.createdAt,
          updatedAt: now,
        }),
      },
      { headers: responseHeaders(visitor.setCookie) },
    );
  } catch {
    return Response.json({ error: "更新手账失败，请稍后重试。" }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  }
  try {
    const { id } = await context.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return Response.json({ error: "手账编号无效。" }, { status: 400 });
    }
    const visitor = await identifyVisitor(request);
    await visitor.db.prepare(
      "DELETE FROM timeline_notes WHERE id = ? AND user_id = ?",
    ).bind(id, visitor.id).run();
    return Response.json({ deleted: true }, { headers: responseHeaders(visitor.setCookie) });
  } catch {
    return Response.json({ error: "删除手账失败，请稍后重试。" }, { status: 500 });
  }
}
