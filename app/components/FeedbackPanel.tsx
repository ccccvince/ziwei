"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

type FeedbackThread = {
  id: string;
  subject: string;
  status: "open" | "closed";
  createdAt: number;
  updatedAt: number;
  unread: number;
  messageCount: number;
  lastMessage: string;
};

type FeedbackMessage = {
  id: string;
  threadId: string;
  sender: "user" | "admin";
  content: string;
  createdAt: number;
};

type FeedbackPayload = {
  threads: FeedbackThread[];
  messages: FeedbackMessage[];
  authenticated?: boolean;
  username?: string | null;
  error?: string;
};

const SUBJECTS = ["功能建议", "使用问题", "内容反馈", "其他"];

export default function FeedbackPanel() {
  const [open, setOpen] = useState(false);
  const [threads, setThreads] = useState<FeedbackThread[]>([]);
  const [messages, setMessages] = useState<FeedbackMessage[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [mode, setMode] = useState<"new" | "history">("new");
  const [activeThreadId, setActiveThreadId] = useState("");
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [content, setContent] = useState("");
  const [reply, setReply] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const unread = threads.reduce((sum, thread) => sum + thread.unread, 0);
  const activeThread = threads.find((thread) => thread.id === activeThreadId) ?? threads[0] ?? null;
  const activeMessages = useMemo(
    () => messages.filter((message) => message.threadId === activeThread?.id),
    [messages, activeThread?.id],
  );

  useEffect(() => {
    let active = true;
    void fetch("/api/feedback", { cache: "no-store" })
      .then((response) => response.json() as Promise<FeedbackPayload>)
      .then((payload) => {
        if (!active || payload.error) return;
        setThreads(payload.threads ?? []);
        setMessages(payload.messages ?? []);
        setAuthenticated(Boolean(payload.authenticated));
        if (payload.threads?.[0]) setActiveThreadId(payload.threads[0].id);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onOpenFeedback = () => {
      setOpen(true);
      setNotice("");
      setMode(threads.length ? "history" : "new");
      void loadFeedback(true);
    };
    window.addEventListener("zhiwei:open-feedback", onOpenFeedback);
    return () => window.removeEventListener("zhiwei:open-feedback", onOpenFeedback);
  }, [threads.length]);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  function applyPayload(payload: FeedbackPayload) {
    setThreads(payload.threads ?? []);
    setMessages(payload.messages ?? []);
    if (typeof payload.authenticated === "boolean") setAuthenticated(payload.authenticated);
    if (!activeThreadId && payload.threads?.[0]) setActiveThreadId(payload.threads[0].id);
  }

  async function loadFeedback(markRead = false) {
    setLoading(true);
    try {
      const response = await fetch(`/api/feedback${markRead ? "?markRead=1" : ""}`, { cache: "no-store" });
      const payload = await response.json() as FeedbackPayload;
      if (!response.ok) throw new Error(payload.error || "反馈信箱暂时不可用。");
      applyPayload(payload);
      if (markRead && (payload.threads ?? []).length) {
        setThreads((current) => current.map((thread) => ({ ...thread, unread: 0 })));
      }
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "反馈信箱暂时不可用。");
    } finally {
      setLoading(false);
    }
  }

  function showFeedback() {
    setOpen(true);
    setNotice("");
    setMode(threads.length ? "history" : "new");
    void loadFeedback(true);
  }

  async function sendFeedback(event: React.FormEvent, threadId?: string) {
    event.preventDefault();
    const text = threadId ? reply : content;
    if (Array.from(text.trim()).length < 2) {
      setNotice("请至少填写 2 个字。");
      return;
    }
    setLoading(true);
    setNotice("");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ threadId, subject, content: text }),
      });
      const payload = await response.json() as FeedbackPayload & { threadId?: string };
      if (!response.ok) throw new Error(payload.error || "反馈无法提交。");
      applyPayload(payload);
      if (payload.threadId) setActiveThreadId(payload.threadId);
      setContent("");
      setReply("");
      setMode("history");
      setNotice(threadId ? "补充内容已发送。" : "反馈已发送，管理员回复后会在这里提示。");
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "反馈无法提交。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="feedback-shell">
      <button className="feedback-trigger" type="button" onClick={showFeedback} aria-label={unread ? `反馈有 ${unread} 条新回复` : "打开反馈"} aria-haspopup="dialog">
        <span aria-hidden="true">信</span>
        {unread > 0 && <i aria-hidden="true" />}
      </button>
      {open && createPortal(
        <div className="feedback-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setOpen(false); }}>
          <section className="feedback-dialog" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
            <button className="feedback-close" type="button" onClick={() => setOpen(false)} aria-label="关闭反馈信箱">×</button>
            <span className="section-kicker">仅你与管理员可见</span>
            <h2 id="feedback-title">反馈</h2>
            <p className="feedback-intro">{authenticated ? "你可以提交建议或问题，管理员会在这里回复。" : "匿名反馈会保留在当前设备；注册或登录后可以跨设备查看回复。"}</p>
            <div className="feedback-tabs" role="tablist" aria-label="反馈操作">
              <button type="button" role="tab" aria-selected={mode === "new"} className={mode === "new" ? "active" : ""} onClick={() => { setMode("new"); setNotice(""); }}>新反馈</button>
              <button type="button" role="tab" aria-selected={mode === "history"} className={mode === "history" ? "active" : ""} onClick={() => { setMode("history"); setNotice(""); }} disabled={!threads.length}>往来记录{unread ? ` · ${unread}` : ""}</button>
            </div>

            {mode === "new" ? (
              <form className="feedback-form" onSubmit={(event) => void sendFeedback(event)}>
                <label><span>反馈类型</span><select value={subject} onChange={(event) => setSubject(event.target.value)}>{SUBJECTS.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label><span>反馈内容</span><textarea value={content} onChange={(event) => setContent(Array.from(event.target.value).slice(0, 500).join(""))} rows={6} maxLength={500} placeholder="请说明遇到的问题或你的建议。" required /><small>{Array.from(content).length} / 500</small></label>
                <button type="submit" disabled={loading || content.trim().length < 2}>{loading ? "发送中…" : "发送给管理员"}</button>
              </form>
            ) : (
              <div className="feedback-history">
                <div className="feedback-thread-tabs">
                  {threads.map((thread) => <button type="button" key={thread.id} className={activeThread?.id === thread.id ? "active" : ""} onClick={() => { setActiveThreadId(thread.id); setNotice(""); }}><strong>{thread.subject}</strong><small>{thread.status === "closed" ? "已结束" : "沟通中"} · {new Date(thread.updatedAt * 1000).toLocaleDateString("zh-CN")}</small></button>)}
                </div>
                {activeThread ? (
                  <div className="feedback-conversation">
                    <div className="feedback-messages">
                      {activeMessages.map((message) => <article className={message.sender} key={message.id}><span>{message.sender === "admin" ? "管理员" : "我"}</span><p>{message.content}</p><time>{new Date(message.createdAt * 1000).toLocaleString("zh-CN")}</time></article>)}
                    </div>
                    <form className="feedback-reply" onSubmit={(event) => void sendFeedback(event, activeThread.id)}>
                      <textarea value={reply} onChange={(event) => setReply(Array.from(event.target.value).slice(0, 500).join(""))} rows={3} maxLength={500} placeholder={activeThread.status === "closed" ? "继续留言会重新打开这条反馈。" : "补充说明或回复管理员。"} />
                      <button type="submit" disabled={loading || reply.trim().length < 2}>{loading ? "发送中…" : "继续留言"}</button>
                    </form>
                  </div>
                ) : <p className="feedback-empty">还没有反馈记录。</p>}
              </div>
            )}
            {notice && <p className="feedback-notice" role="status">{notice}</p>}
          </section>
        </div>,
        document.body,
      )}
    </div>
  );
}
