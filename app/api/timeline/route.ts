import { identifyVisitor } from "../../../lib/server/analytics";
import { getAccountUser, isSameOriginRequest } from "../../../lib/server/auth";
import {
  isValidEventDate,
  normalizeCategory,
  normalizeMood,
  normalizeVerdict,
  shanghaiIsoDateFromUnix,
  todayIsoDate,
  type TimelineChatEntry,
  type TimelineNote,
} from "../../../lib/timeline";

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

type ChatMessageJoinRow = {
  messageId: string;
  threadId: string;
  chartType: string;
  threadTitle: string;
  role: "user" | "assistant";
  content: string;
  sequence: number;
  messageCreatedAt: number;
  threadUpdatedAt: number;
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

function normalizeChatType(value: string): "ziwei" | "bazi" | "zhouyi" {
  return value === "bazi" || value === "zhouyi" ? value : "ziwei";
}

function pairChatMessages(rows: ChatMessageJoinRow[], promotedSourceIds: Set<string>): TimelineChatEntry[] {
  const byThread = new Map<string, ChatMessageJoinRow[]>();
  for (const row of rows) {
    const list = byThread.get(row.threadId) ?? [];
    list.push(row);
    byThread.set(row.threadId, list);
  }

  const entries: TimelineChatEntry[] = [];
  for (const threadRows of byThread.values()) {
    threadRows.sort((a, b) => Number(a.sequence) - Number(b.sequence) || Number(a.messageCreatedAt) - Number(b.messageCreatedAt));
    let pendingQuestion = "";
    for (const msg of threadRows) {
      if (msg.role === "user") {
        pendingQuestion = msg.content.trim();
      } else if (msg.role === "assistant" && msg.content.trim()) {
        if (promotedSourceIds.has(msg.messageId)) {
          pendingQuestion = "";
          continue;
        }
        const ts = Number(msg.messageCreatedAt || msg.threadUpdatedAt || 0);
        const question = pendingQuestion || msg.threadTitle || "AI 问盘解读";
        entries.push({
          id: `chat-${msg.messageId}`,
          sourceMessageId: msg.messageId,
          threadId: msg.threadId,
          threadTitle: msg.threadTitle || question.slice(0, 40),
          eventDate: ts > 0 ? shanghaiIsoDateFromUnix(ts) : todayIsoDate(),
          category: normalizeChatType(msg.chartType),
          question,
          answer: msg.content.trim(),
          createdAt: new Date((ts > 0 ? ts : Math.floor(Date.now() / 1000)) * 1000).toISOString(),
        });
        pendingQuestion = "";
      }
    }
  }

  entries.sort((a, b) => b.eventDate.localeCompare(a.eventDate) || b.createdAt.localeCompare(a.createdAt));
  return entries.slice(0, 120);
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
  const sourceMessageId = typeof body.sourceMessageId === "string" && body.sourceMessageId.trim()
    ? body.sourceMessageId.trim().slice(0, 80)
    : null;

  return {
    eventDate: rawDate,
    category,
    chartId,
    chartLabel,
    sourceMessageId,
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
              source_message_id AS sourceMessageId, title, prediction, reality, verdict, mood,
              created_at AS createdAt, updated_at AS updatedAt
       FROM timeline_notes
       WHERE user_id = ?
       ORDER BY event_date DESC, created_at DESC
       LIMIT ?`,
    ).bind(visitor.id, MAX_TIMELINE_NOTES).all<TimelineRow>();
    const notes = (result.results ?? []).map(present);

    let chatEntries: TimelineChatEntry[] = [];
    const accountUser = await getAccountUser(request, false);
    if (accountUser) {
      const promotedIds = new Set(
        notes.map((n) => n.sourceMessageId).filter((v): v is string => Boolean(v)),
      );
      const chatRows = await visitor.db.prepare(
        `SELECT m.id AS messageId, m.thread_id AS threadId, t.chart_type AS chartType,
                t.title AS threadTitle, m.role, m.content, m.sequence,
                m.created_at AS messageCreatedAt, t.updated_at AS threadUpdatedAt
         FROM chat_messages m
         JOIN chat_threads t ON t.id = m.thread_id
         WHERE t.user_id = ?
         ORDER BY t.updated_at DESC, m.sequence ASC
         LIMIT 400`,
      ).bind(accountUser.id).all<ChatMessageJoinRow>();
      chatEntries = pairChatMessages(chatRows.results ?? [], promotedIds);
    }

    return Response.json(
      { notes, chatEntries, authenticated: Boolean(accountUser) },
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
    const now = Math.floor(Date.now() / 1000);

    // Deduplicate when promoting the same AI Q&A message more than once
    if (parsed.sourceMessageId) {
      const existing = await visitor.db.prepare(
        `SELECT id, created_at AS createdAt FROM timeline_notes
         WHERE user_id = ? AND source_message_id = ?`,
      ).bind(visitor.id, parsed.sourceMessageId).first<{ id: string; createdAt: number }>();
      if (existing) {
        await visitor.db.prepare(
          `UPDATE timeline_notes
           SET event_date = ?, category = ?, chart_id = ?, chart_label = ?,
               title = ?, prediction = ?, reality = ?, verdict = ?, mood = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`,
        ).bind(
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
          existing.id,
          visitor.id,
        ).run();
        const updated: TimelineNote = {
          id: existing.id,
          eventDate: parsed.eventDate,
          category: parsed.category,
          chartId: parsed.chartId,
          chartLabel: parsed.chartLabel,
          sourceMessageId: parsed.sourceMessageId,
          title: parsed.title,
          prediction: parsed.prediction,
          reality: parsed.reality,
          verdict: parsed.verdict,
          mood: parsed.mood,
          createdAt: new Date(Number(existing.createdAt) * 1000).toISOString(),
          updatedAt: new Date(now * 1000).toISOString(),
        };
        return Response.json({ note: updated, deduplicated: true }, { status: 200, headers: responseHeaders(visitor.setCookie) });
      }
    }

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
    await visitor.db.prepare(
      `INSERT INTO timeline_notes
         (id, user_id, event_date, category, chart_id, chart_label, source_message_id, title, prediction, reality, verdict, mood, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      id,
      visitor.id,
      parsed.eventDate,
      parsed.category,
      parsed.chartId,
      parsed.chartLabel,
      parsed.sourceMessageId,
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
      sourceMessageId: parsed.sourceMessageId,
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
