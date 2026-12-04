"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  fetchChatHistory,
  fetchChatHistoryDetail,
  type ChatHistoryChartType,
  type ChatHistoryMessage,
  type ChatHistoryThread,
} from "../../lib/client/chat-history";

type Props = {
  chartType: ChatHistoryChartType;
  activeThreadId: string | null;
  disabled?: boolean;
  onLoad: (thread: ChatHistoryThread, messages: ChatHistoryMessage[]) => void;
  onNew: () => void;
};

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
  } catch {
    return "";
  }
}

export default function ChatHistoryPanel({ chartType, activeThreadId, disabled = false, onLoad, onNew }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [threads, setThreads] = useState<ChatHistoryThread[]>([]);
  const [notice, setNotice] = useState("");
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>({});
  const triggerRef = useRef<HTMLButtonElement>(null);

  const positionPopover = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const mobile = window.innerWidth <= 520;
    const width = Math.min(mobile ? 330 : 360, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const estimatedHeight = Math.min(520, window.innerHeight - 24);
    const preferredTop = rect.bottom + 10;
    const top = Math.max(12, Math.min(preferredTop, window.innerHeight - estimatedHeight - 12));
    setPopoverStyle({ left, top, width });
  }, []);

  useEffect(() => {
    if (!open) return;
    positionPopover();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const reposition = () => positionPopover();
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open, positionPopover]);

  async function openHistory() {
    setOpen((current) => !current);
    setNotice("");
    if (open) return;
    setLoading(true);
    try {
      const payload = await fetchChatHistory(chartType);
      setAuthenticated(payload.authenticated);
      setThreads(payload.threads);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "历史对话暂时无法读取。");
    } finally {
      setLoading(false);
    }
  }

  async function selectThread(thread: ChatHistoryThread) {
    setLoading(true);
    setNotice("");
    try {
      const payload = await fetchChatHistoryDetail(thread.id);
      onLoad(payload.thread, payload.messages);
      setOpen(false);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "这条历史对话暂时无法读取。");
    } finally {
      setLoading(false);
    }
  }

  function startNew() {
    onNew();
    setOpen(false);
    setNotice("");
  }

  return (
    <div className="chat-history-shell">
      <button
        ref={triggerRef}
        type="button"
        className="chat-history-trigger"
        onClick={() => void openHistory()}
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        历史对话
      </button>
      {open && createPortal(
        <div className="chat-history-popover" role="dialog" aria-label="历史对话" style={popoverStyle}>
          <div className="chat-history-head">
            <div><strong>历史对话</strong><small>登录后自动保存，最多保留 50 条</small></div>
            <button type="button" onClick={() => setOpen(false)} aria-label="关闭历史对话">×</button>
          </div>
          {loading && <p className="chat-history-notice">正在读取…</p>}
          {!loading && authenticated === false && <p className="chat-history-notice">登录后才能保存和查看历史对话。</p>}
          {!loading && authenticated && threads.length === 0 && <p className="chat-history-notice">还没有历史对话。完成一次 AI 解读后会自动保存。</p>}
          {!loading && threads.length > 0 && (
            <div className="chat-history-list">
              {threads.map((thread) => (
                <button type="button" key={thread.id} className={thread.id === activeThreadId ? "active" : ""} onClick={() => void selectThread(thread)}>
                  <span>{thread.title}</span>
                  <small>{thread.messageCount} 条消息 · {formatDate(thread.updatedAt)}</small>
                </button>
              ))}
            </div>
          )}
          {notice && <p className="chat-history-notice error">{notice}</p>}
          <button type="button" className="chat-history-new" onClick={startNew}>＋ 开始新对话</button>
        </div>,
        document.body,
      )}
    </div>
  );
}
