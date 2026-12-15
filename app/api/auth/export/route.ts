import { getAccountUser } from "../../../../lib/server/auth";
import { getDatabase } from "../../../../lib/server/database";

export const runtime = "edge";

export async function GET(request: Request) {
  const user = await getAccountUser(request, false);
  if (!user) return Response.json({ error: "请先登录。" }, { status: 401 });
  const db = await getDatabase();
  const charts = await db.prepare(
    `SELECT id, label, gender, calendar, payload, created_at AS createdAt, updated_at AS updatedAt
     FROM saved_charts WHERE user_id = ? ORDER BY updated_at DESC`,
  ).bind(user.id).all<{ id: string; label: string; gender: string; calendar: string; payload: string; createdAt: number; updatedAt: number }>();
  const feedbackThreads = await db.prepare(
    `SELECT id, subject, status, created_at AS createdAt, updated_at AS updatedAt
     FROM feedback_threads WHERE user_id = ? ORDER BY updated_at DESC`,
  ).bind(user.id).all<{ id: string; subject: string; status: string; createdAt: number; updatedAt: number }>();
  const feedbackMessages = await db.prepare(
    `SELECT m.id, m.thread_id AS threadId, m.sender, m.content, m.created_at AS createdAt
     FROM feedback_messages m JOIN feedback_threads t ON t.id = m.thread_id
     WHERE t.user_id = ? ORDER BY m.created_at ASC`,
  ).bind(user.id).all<{ id: string; threadId: string; sender: string; content: string; createdAt: number }>();
  const chatThreads = await db.prepare(
    `SELECT id, chart_type AS chartType, title, message_count AS messageCount, created_at AS createdAt, updated_at AS updatedAt
     FROM chat_threads WHERE user_id = ? ORDER BY updated_at DESC`,
  ).bind(user.id).all<{ id: string; chartType: string; title: string; messageCount: number; createdAt: number; updatedAt: number }>();
  const chatMessages = await db.prepare(
    `SELECT m.id, m.thread_id AS threadId, m.role, m.content, m.mode, m.cache_hit AS cacheHit, m.sequence, m.created_at AS createdAt
     FROM chat_messages m JOIN chat_threads t ON t.id = m.thread_id
     WHERE t.user_id = ? ORDER BY m.thread_id, m.sequence ASC`,
  ).bind(user.id).all<{ id: string; threadId: string; role: string; content: string; mode: string | null; cacheHit: number; sequence: number; createdAt: number }>();
  const timelineNotes = await db.prepare(
    `SELECT id, event_date AS eventDate, category, chart_id AS chartId, chart_label AS chartLabel, title, prediction, reality, verdict, mood, created_at AS createdAt, updated_at AS updatedAt
     FROM timeline_notes WHERE user_id = ? ORDER BY event_date DESC, created_at DESC`,
  ).bind(user.id).all();
  return Response.json({
    exportedAt: new Date().toISOString(),
    account: { username: user.username, email: user.email },
    charts: (charts.results ?? []).map((chart) => {
      let payload: unknown = chart.payload;
      try { payload = JSON.parse(chart.payload); } catch { /* keep the stored value readable */ }
      return { ...chart, payload };
    }),
    feedback: {
      threads: feedbackThreads.results ?? [],
      messages: feedbackMessages.results ?? [],
    },
    chatHistory: {
      threads: chatThreads.results ?? [],
      messages: chatMessages.results ?? [],
    },
    timelineNotes: timelineNotes.results ?? [],
  }, {
    headers: {
      "cache-control": "no-store",
      "content-disposition": `attachment; filename="zhiwei-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
