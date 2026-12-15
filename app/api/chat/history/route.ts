import { getAccountUser } from "../../../../lib/server/auth";
import { isSameOriginRequest } from "../../../../lib/server/request-origin";
import { getDatabase } from "../../../../lib/server/database";

export const runtime = "edge";

type ChartType = "ziwei" | "bazi" | "zhouyi" | "astrology";
type HistoryMessage = {
  role: "user" | "assistant";
  content: string;
  mode?: "ai" | "local";
  cacheHit?: boolean;
};

type ThreadRow = {
  id: string;
  chartType: ChartType;
  title: string;
  messageCount: number;
  createdAt: number;
  updatedAt: number;
};

type MessageRow = {
  id: string;
  threadId: string;
  role: "user" | "assistant";
  content: string;
  mode: "ai" | "local" | null;
  cacheHit: number;
  sequence: number;
  createdAt: number;
};

function headers() {
  return { "cache-control": "no-store" };
}

function isChartType(value: unknown): value is ChartType {
  return value === "ziwei" || value === "bazi" || value === "zhouyi" || value === "astrology";
}

function isId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value);
}

function presentThread(row: ThreadRow) {
  return {
    id: row.id,
    chartType: row.chartType,
    title: row.title,
    messageCount: Number(row.messageCount),
    createdAt: new Date(Number(row.createdAt) * 1000).toISOString(),
    updatedAt: new Date(Number(row.updatedAt) * 1000).toISOString(),
  };
}

function presentMessage(row: MessageRow) {
  return {
    id: row.id,
    threadId: row.threadId,
    role: row.role,
    content: row.content,
    ...(row.mode ? { mode: row.mode } : {}),
    cacheHit: Boolean(row.cacheHit),
    createdAt: new Date(Number(row.createdAt) * 1000).toISOString(),
  };
}

function normalizeMessages(value: unknown): HistoryMessage[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .filter((item) => (item.role === "user" || item.role === "assistant") && typeof item.content === "string")
    .slice(-24)
    .map((item) => ({
      role: item.role as HistoryMessage["role"],
      content: Array.from(item.content as string).slice(0, item.role === "user" ? 500 : 16000).join(""),
      ...(item.mode === "local" || item.mode === "ai" ? { mode: item.mode } : {}),
      cacheHit: item.cacheHit === true,
    }))
    .filter((item) => item.content.trim());
}

export async function GET(request: Request) {
  try {
    const user = await getAccountUser(request, false);
    if (!user) return Response.json({ authenticated: false, threads: [] }, { headers: headers() });

    const db = await getDatabase();
    const url = new URL(request.url);
    const requestedId = url.searchParams.get("id");
    if (requestedId) {
      if (!isId(requestedId)) return Response.json({ error: "历史对话编号不正确。" }, { status: 400, headers: headers() });
      const thread = await db.prepare(
        `SELECT id, chart_type AS chartType, title, message_count AS messageCount, created_at AS createdAt, updated_at AS updatedAt
         FROM chat_threads WHERE id = ? AND user_id = ?`,
      ).bind(requestedId, user.id).first<ThreadRow>();
      if (!thread) return Response.json({ error: "没有找到这条历史对话。" }, { status: 404, headers: headers() });
      const messages = await db.prepare(
        `SELECT id, thread_id AS threadId, role, content, mode, cache_hit AS cacheHit, sequence, created_at AS createdAt
         FROM chat_messages WHERE thread_id = ? ORDER BY sequence ASC`,
      ).bind(requestedId).all<MessageRow>();
      return Response.json({ authenticated: true, thread: presentThread(thread), messages: (messages.results ?? []).map(presentMessage) }, { headers: headers() });
    }

    const type = url.searchParams.get("type");
    const result = isChartType(type)
      ? await db.prepare(
        `SELECT id, chart_type AS chartType, title, message_count AS messageCount, created_at AS createdAt, updated_at AS updatedAt
         FROM chat_threads WHERE user_id = ? AND chart_type = ? ORDER BY updated_at DESC LIMIT 50`,
      ).bind(user.id, type).all<ThreadRow>()
      : await db.prepare(
        `SELECT id, chart_type AS chartType, title, message_count AS messageCount, created_at AS createdAt, updated_at AS updatedAt
         FROM chat_threads WHERE user_id = ? ORDER BY updated_at DESC LIMIT 50`,
      ).bind(user.id).all<ThreadRow>();
    return Response.json({ authenticated: true, threads: (result.results ?? []).map(presentThread) }, { headers: headers() });
  } catch {
    return Response.json({ error: "历史对话暂时无法读取。" }, { status: 503, headers: headers() });
  }
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403, headers: headers() });
    const user = await getAccountUser(request, false);
    if (!user) return Response.json({ error: "登录后才能保存历史对话。", code: "ACCOUNT_REQUIRED" }, { status: 401, headers: headers() });

    const body = await request.json() as Record<string, unknown>;
    if (!isChartType(body.chartType)) return Response.json({ error: "命理类型不正确。" }, { status: 400, headers: headers() });
    const messages = normalizeMessages(body.messages);
    if (!messages.length || !messages.some((message) => message.role === "user")) {
      return Response.json({ error: "没有可保存的对话内容。" }, { status: 400, headers: headers() });
    }
    const requestedId = body.id;
    if (requestedId && !isId(requestedId)) return Response.json({ error: "历史对话编号不正确。" }, { status: 400, headers: headers() });

    const db = await getDatabase();
    const now = Math.floor(Date.now() / 1000);
    let id = isId(requestedId) ? requestedId : crypto.randomUUID();
    let title = typeof body.title === "string" ? Array.from(body.title.trim()).slice(0, 60).join("") : "";
    let createdAt = now;

    if (isId(requestedId)) {
      const existing = await db.prepare(
        "SELECT id, title, created_at AS createdAt FROM chat_threads WHERE id = ? AND user_id = ?",
      ).bind(requestedId, user.id).first<{ id: string; title: string; createdAt: number }>();
      if (!existing) return Response.json({ error: "没有找到这条历史对话。" }, { status: 404, headers: headers() });
      id = existing.id;
      title = existing.title;
      createdAt = Number(existing.createdAt);
    } else {
      if (!title) title = messages.find((message) => message.role === "user")?.content.slice(0, 60) || "未命名对话";
      const count = await db.prepare("SELECT COUNT(*) AS count FROM chat_threads WHERE user_id = ?").bind(user.id).first<{ count: number }>();
      if (Number(count?.count ?? 0) >= 50) {
        const oldest = await db.prepare(
          "SELECT id FROM chat_threads WHERE user_id = ? ORDER BY updated_at ASC LIMIT 1",
        ).bind(user.id).first<{ id: string }>();
        if (oldest) {
          await db.batch([
            db.prepare("DELETE FROM chat_messages WHERE thread_id = ?").bind(oldest.id),
            db.prepare("DELETE FROM chat_threads WHERE id = ? AND user_id = ?").bind(oldest.id, user.id),
          ]);
        }
      }
    }

    const statements = [
      db.prepare("DELETE FROM chat_messages WHERE thread_id = ?").bind(id),
      isId(requestedId)
        ? db.prepare("UPDATE chat_threads SET message_count = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(messages.length, now, id, user.id)
        : db.prepare("INSERT INTO chat_threads (id, user_id, chart_type, title, message_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, user.id, body.chartType, title, messages.length, createdAt, now),
      ...messages.map((message, sequence) => db.prepare(
        "INSERT INTO chat_messages (id, thread_id, role, content, mode, cache_hit, sequence, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(crypto.randomUUID(), id, message.role, message.content, message.mode ?? null, message.cacheHit ? 1 : 0, sequence, now)),
    ];
    await db.batch(statements);
    const thread = await db.prepare(
      `SELECT id, chart_type AS chartType, title, message_count AS messageCount, created_at AS createdAt, updated_at AS updatedAt
       FROM chat_threads WHERE id = ? AND user_id = ?`,
    ).bind(id, user.id).first<ThreadRow>();
    return Response.json({ authenticated: true, thread: thread ? presentThread(thread) : null }, { headers: headers() });
  } catch {
    return Response.json({ error: "历史对话保存失败，请稍后重试。" }, { status: 503, headers: headers() });
  }
}
