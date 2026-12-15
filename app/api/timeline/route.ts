import { identifyVisitor } from "../../../lib/server/analytics";
import { isSameOriginRequest } from "../../../lib/server/auth";
import {
  isValidEventDate,
  normalizeCategory,
  normalizeMood,
  normalizeVerdict,
  todayIsoDate,
  type TimelineNote,
} from "../../../lib/timeline";

export const runtime = "edge";

type TimelineRow = {
  id: string;
  eventDate: string;
  category: string;
  chartId: string | null;
  chartLabel: string | null;
  title: string;
  prediction: string;
  reality: string;
  verdict: string;
  mood: string;
  createdAt: number;
  updatedAt: number;
};

const MAX_TIMELINE_NOTES = 200;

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
    title: row.title,
    prediction: row.prediction || "",
    reality: row.reality || "",
    verdict: normalizeVerdict(row.verdict),
    mood: normalizeMood(row.mood),
    createdAt: new Date(Number(row.createdAt) * 1000).toISOString(),
    updatedAt: new Date(Number(row.updatedAt) * 1000).toISOString(),
  };
}

function parseNoteInput(body: Record<string, unknown>) {
  const rawDate = typeof body.eventDate === "string" && body.eventDate.trim() ? body.eventDate.trim() : todayIsoDate();
  if (!isValidEventDate(rawDate)) throw new Error("日期格式不正确，请使用 YYYY-MM-DD。");

  const title = typeof body.title === "string" ? body.title.trim().slice(0, 80) : "";
  if (Array.from(title).length < 1) throw new Error("请填写手账标题。");

  const prediction = typeof body.prediction === "string" ? body.prediction.trim().slice(0, 500) : "";
  const reality = typeof body.reality === "string" ? body.reality.trim().slice(0, 800) : "";
  const category = normalizeCategory(body.category);
  const verdict = normalizeVerdict(body.verdict);
  const mood = normalizeMood(body.mood);
  const chartId = typeof body.chartId === "string" && /^[0-9a-f-]{36}$/i.test(body.chartId.trim()) ? body.chartId.trim() : null;
  const chartLabel = typeof body.chartLabel === "string" && body.chartLabel.trim() ? body.chartLabel.trim().slice(0, 80) : null;

  return {
    eventDate: rawDate,
    category,
    chartId,
    chartLabel: chartId ? chartLabel : chartLabel,
    title,
    prediction,
    reality,
    verdict,
    mood,
  };
}

export async function GET(request: Request) {
  try {
    const visitor = await identifyVisitor(request, true);
    const result = await visitor.db.prepare(
      `SELECT id, event_date AS eventDate, category, chart_id AS chartId, chart_label AS chartLabel,
              title, prediction, reality, verdict, mood, created_at AS createdAt, updated_at AS updatedAt
       FROM timeline_notes
       WHERE user_id = ?
       ORDER BY event_date DESC, created_at DESC
       LIMIT ?`,
    ).bind(visitor.id, MAX_TIMELINE_NOTES).all<TimelineRow>();
    return Response.json(
      { notes: (result.results ?? []).map(present) },
      { headers: responseHeaders(visitor.setCookie) },
    );
  } catch {
    return Response.json({ error: "暂时无法读取人生时间轴手账。" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  }
  try {
    const visitor = await identifyVisitor(request);
    const body = (await request.json()) as Record<string, unknown>;
    const parsed = parseNoteInput(body);

    const countRow = await visitor.db.prepare(
      "SELECT COUNT(*) AS count FROM timeline_notes WHERE user_id = ?",
    ).bind(visitor.id).first<{ count: number }>();
    if (Number(countRow?.count ?? 0) >= MAX_TIMELINE_NOTES) {
      return Response.json(
        { error: `人生时间轴最多支持保存 ${MAX_TIMELINE_NOTES} 条手账记录。` },
        { status: 400, headers: responseHeaders(visitor.setCookie) },
      );
    }

    const id = crypto.randomUUID();
    const now = Math.floor(Date.now() / 1000);
    await visitor.db.prepare(
      `INSERT INTO timeline_notes
         (id, user_id, event_date, category, chart_id, chart_label, title, prediction, reality, verdict, mood, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      id,
      visitor.id,
      parsed.eventDate,
      parsed.category,
      parsed.chartId,
      parsed.chartLabel,
      parsed.title,
      parsed.prediction,
      parsed.reality,
      parsed.verdict,
      parsed.mood,
      now,
      now,
    ).run();

    const created: TimelineNote = {
      id,
      eventDate: parsed.eventDate,
      category: parsed.category,
      chartId: parsed.chartId,
      chartLabel: parsed.chartLabel,
      title: parsed.title,
      prediction: parsed.prediction,
      reality: parsed.reality,
      verdict: parsed.verdict,
      mood: parsed.mood,
      createdAt: new Date(now * 1000).toISOString(),
      updatedAt: new Date(now * 1000).toISOString(),
    };
    return Response.json({ note: created }, { status: 201, headers: responseHeaders(visitor.setCookie) });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "保存手账失败，请重试。";
    const isClientError = /格式|标题|日期|JSON|Unexpected/.test(message);
    return Response.json({ error: message }, { status: isClientError ? 400 : 500 });
  }
}
