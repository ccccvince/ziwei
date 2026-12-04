import { getDatabase } from "./database";
import { maskEmail } from "./email-code";

export type FeedbackMessage = {
  id: string;
  threadId: string;
  sender: "user" | "admin";
  content: string;
  createdAt: number;
};

export type FeedbackThreadSummary = {
  id: string;
  userId: string;
  subject: string;
  status: "open" | "closed";
  createdAt: number;
  updatedAt: number;
  unread: number;
  messageCount: number;
  lastMessage: string;
  username?: string | null;
  email?: string | null;
  vip?: boolean;
};

const SUBJECTS = new Set(["功能建议", "使用问题", "内容反馈", "申请开通VIP", "其他"]);

function cleanContent(value: unknown) {
  if (typeof value !== "string") throw new Error("请填写反馈内容。");
  const content = value.trim();
  if (content.length < 2) throw new Error("反馈内容至少需要 2 个字。");
  if (Array.from(content).length > 500) throw new Error("每条反馈请控制在 500 字以内。");
  return Array.from(content).slice(0, 500).join("");
}

function cleanSubject(value: unknown) {
  const subject = typeof value === "string" ? value.trim() : "";
  return SUBJECTS.has(subject) ? subject : "其他";
}

export async function listUserFeedback(userId: string) {
  const db = await getDatabase();
  const threadsResult = await db.prepare(
    `SELECT t.id, t.user_id AS userId, t.subject, t.status, t.created_at AS createdAt,
      t.updated_at AS updatedAt,
      (SELECT COUNT(*) FROM feedback_messages m WHERE m.thread_id = t.id) AS messageCount,
      (SELECT COUNT(*) FROM feedback_messages m WHERE m.thread_id = t.id
        AND m.sender = 'admin' AND m.created_at > t.user_read_at) AS unread,
      COALESCE((SELECT content FROM feedback_messages m WHERE m.thread_id = t.id
        ORDER BY m.created_at DESC LIMIT 1), '') AS lastMessage
     FROM feedback_threads t WHERE t.user_id = ?
     ORDER BY t.updated_at DESC LIMIT 12`,
  ).bind(userId).all<FeedbackThreadSummary>();
  const threads = (threadsResult.results ?? []).map(normalizeThread);
  if (!threads.length) return { threads, messages: [] as FeedbackMessage[] };
  const placeholders = threads.map(() => "?").join(",");
  const messagesResult = await db.prepare(
    `SELECT id, thread_id AS threadId, sender, content, created_at AS createdAt
     FROM feedback_messages WHERE thread_id IN (${placeholders})
     ORDER BY created_at ASC`,
  ).bind(...threads.map((thread) => thread.id)).all<FeedbackMessage>();
  return {
    threads,
    messages: (messagesResult.results ?? []).map(normalizeMessage),
  };
}

export async function markUserFeedbackRead(userId: string) {
  const db = await getDatabase();
  await db.prepare(
    `UPDATE feedback_threads
     SET user_read_at = MAX(user_read_at, COALESCE((
       SELECT MAX(m.created_at) FROM feedback_messages m
       WHERE m.thread_id = feedback_threads.id AND m.sender = 'admin'
     ), user_read_at))
     WHERE user_id = ?`,
  ).bind(userId).run();
}

export async function addUserFeedback(userId: string, input: { threadId?: unknown; subject?: unknown; content?: unknown }) {
  const db = await getDatabase();
  const epochNow = Math.floor(Date.now() / 1000);
  const recent = await db.prepare(
    `SELECT COUNT(*) AS count FROM feedback_messages m
     JOIN feedback_threads t ON t.id = m.thread_id
     WHERE t.user_id = ? AND m.sender = 'user' AND m.created_at >= ?`,
  ).bind(userId, epochNow - 60 * 60).first<{ count: number }>();
  if (Number(recent?.count ?? 0) >= 8) throw new Error("提交次数较多，请稍后再试。");

  const content = cleanContent(input.content);
  const requestedThreadId = typeof input.threadId === "string" ? input.threadId : "";
  if (requestedThreadId) {
    const thread = await db.prepare(
      "SELECT id, admin_read_at AS adminReadAt, updated_at AS updatedAt FROM feedback_threads WHERE id = ? AND user_id = ?",
    ).bind(requestedThreadId, userId).first<{ id: string; adminReadAt: number; updatedAt: number }>();
    if (!thread) throw new Error("这条反馈不存在或已失效。");
    const now = Math.max(epochNow, Number(thread.adminReadAt) + 1, Number(thread.updatedAt) + 1);
    await db.batch([
      db.prepare(
        "INSERT INTO feedback_messages (id, thread_id, sender, content, created_at) VALUES (?, ?, 'user', ?, ?)",
      ).bind(crypto.randomUUID(), thread.id, content, now),
      db.prepare(
        "UPDATE feedback_threads SET status = 'open', user_read_at = ?, updated_at = ? WHERE id = ?",
      ).bind(now, now, thread.id),
    ]);
    return thread.id;
  }

  const total = await db.prepare(
    "SELECT COUNT(*) AS count FROM feedback_threads WHERE user_id = ?",
  ).bind(userId).first<{ count: number }>();
  if (Number(total?.count ?? 0) >= 20) throw new Error("反馈会话数量已达上限，请在已有反馈中继续留言。");
  const threadId = crypto.randomUUID();
  const now = epochNow;
  await db.batch([
    db.prepare(
      `INSERT INTO feedback_threads
        (id, user_id, subject, status, user_read_at, admin_read_at, created_at, updated_at)
       VALUES (?, ?, ?, 'open', ?, 0, ?, ?)`,
    ).bind(threadId, userId, cleanSubject(input.subject), now, now, now),
    db.prepare(
      "INSERT INTO feedback_messages (id, thread_id, sender, content, created_at) VALUES (?, ?, 'user', ?, ?)",
    ).bind(crypto.randomUUID(), threadId, content, now),
  ]);
  return threadId;
}

export async function getFeedbackAdminSummary() {
  const db = await getDatabase();
  const row = await db.prepare(
    `SELECT COUNT(*) AS total,
      SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open,
      SUM(CASE WHEN EXISTS (
        SELECT 1 FROM feedback_messages m WHERE m.thread_id = feedback_threads.id
          AND m.sender = 'user' AND m.created_at > feedback_threads.admin_read_at
      ) THEN 1 ELSE 0 END) AS unread
     FROM feedback_threads`,
  ).first<{ total: number; open: number; unread: number }>();
  return {
    total: Number(row?.total ?? 0),
    open: Number(row?.open ?? 0),
    unread: Number(row?.unread ?? 0),
  };
}

export async function listAdminFeedback() {
  const db = await getDatabase();
  const result = await db.prepare(
    `SELECT t.id, t.user_id AS userId, t.subject, t.status, t.created_at AS createdAt,
      t.updated_at AS updatedAt, u.username, u.email, COALESCE(u.vip, 0) AS vip,
      (SELECT COUNT(*) FROM feedback_messages m WHERE m.thread_id = t.id) AS messageCount,
      (SELECT COUNT(*) FROM feedback_messages m WHERE m.thread_id = t.id
        AND m.sender = 'user' AND m.created_at > t.admin_read_at) AS unread,
      COALESCE((SELECT content FROM feedback_messages m WHERE m.thread_id = t.id
        ORDER BY m.created_at DESC LIMIT 1), '') AS lastMessage
     FROM feedback_threads t LEFT JOIN users u ON u.id = t.user_id
     ORDER BY t.updated_at DESC LIMIT 80`,
  ).all<FeedbackThreadSummary>();
  return (result.results ?? []).map(normalizeThread);
}

export async function getAdminFeedbackThread(threadId: string) {
  const db = await getDatabase();
  const thread = await db.prepare(
    `SELECT t.id, t.user_id AS userId, t.subject, t.status, t.created_at AS createdAt,
      t.updated_at AS updatedAt, u.username, u.email, COALESCE(u.vip, 0) AS vip,
      (SELECT COUNT(*) FROM feedback_messages m WHERE m.thread_id = t.id) AS messageCount,
      (SELECT COUNT(*) FROM feedback_messages m WHERE m.thread_id = t.id
        AND m.sender = 'user' AND m.created_at > t.admin_read_at) AS unread,
      COALESCE((SELECT content FROM feedback_messages m WHERE m.thread_id = t.id
        ORDER BY m.created_at DESC LIMIT 1), '') AS lastMessage
     FROM feedback_threads t LEFT JOIN users u ON u.id = t.user_id
     WHERE t.id = ?`,
  ).bind(threadId).first<FeedbackThreadSummary>();
  if (!thread) throw new Error("反馈会话不存在。");
  const messages = await db.prepare(
    `SELECT id, thread_id AS threadId, sender, content, created_at AS createdAt
     FROM feedback_messages WHERE thread_id = ? ORDER BY created_at ASC`,
  ).bind(threadId).all<FeedbackMessage>();
  return {
    thread: normalizeThread(thread),
    messages: (messages.results ?? []).map(normalizeMessage),
  };
}

export async function markAdminFeedbackRead(threadId: string) {
  const db = await getDatabase();
  await db.prepare(
    `UPDATE feedback_threads
     SET admin_read_at = MAX(admin_read_at, COALESCE((
       SELECT MAX(m.created_at) FROM feedback_messages m
       WHERE m.thread_id = feedback_threads.id AND m.sender = 'user'
     ), admin_read_at))
     WHERE id = ?`,
  ).bind(threadId).run();
}

export async function replyToFeedback(threadId: string, contentValue: unknown) {
  const content = cleanContent(contentValue);
  const db = await getDatabase();
  const epochNow = Math.floor(Date.now() / 1000);
  const thread = await db.prepare(
    "SELECT id, user_read_at AS userReadAt, updated_at AS updatedAt FROM feedback_threads WHERE id = ?",
  ).bind(threadId).first<{ id: string; userReadAt: number; updatedAt: number }>();
  if (!thread) throw new Error("反馈会话不存在。");
  const now = Math.max(epochNow, Number(thread.userReadAt) + 1, Number(thread.updatedAt) + 1);
  await db.batch([
    db.prepare(
      "INSERT INTO feedback_messages (id, thread_id, sender, content, created_at) VALUES (?, ?, 'admin', ?, ?)",
    ).bind(crypto.randomUUID(), threadId, content, now),
    db.prepare(
      "UPDATE feedback_threads SET status = 'open', admin_read_at = ?, updated_at = ? WHERE id = ?",
    ).bind(now, now, threadId),
  ]);
}

export async function setFeedbackStatus(threadId: string, status: "open" | "closed") {
  const db = await getDatabase();
  await db.prepare("UPDATE feedback_threads SET status = ?, updated_at = ? WHERE id = ?")
    .bind(status, Math.floor(Date.now() / 1000), threadId).run();
}

function normalizeThread(row: FeedbackThreadSummary): FeedbackThreadSummary {
  return {
    ...row,
    email: row.email ? maskEmail(row.email) : null,
    status: row.status === "closed" ? "closed" : "open",
    vip: Number(row.vip ?? 0) === 1,
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
    unread: Number(row.unread ?? 0),
    messageCount: Number(row.messageCount ?? 0),
    lastMessage: row.lastMessage ?? "",
  };
}

function normalizeMessage(row: FeedbackMessage): FeedbackMessage {
  return {
    ...row,
    sender: row.sender === "admin" ? "admin" : "user",
    createdAt: Number(row.createdAt),
  };
}
