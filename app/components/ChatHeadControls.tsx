"use client";

import { useEffect, useRef, useState } from "react";
import ChatHistoryPanel from "./ChatHistoryPanel";
import AiModelPicker, { type AiProfileSelection } from "./AiModelPicker";
import type { ChatHistoryChartType, ChatHistoryMessage, ChatHistoryThread } from "../../lib/client/chat-history";

type Props = {
  chartType: ChatHistoryChartType;
  activeThreadId: string | null;
  disabled?: boolean;
  analysisMode: "standard" | "deep";
  onChangeAnalysisMode: (mode: "standard" | "deep") => void;
  aiProfile: AiProfileSelection;
  onChangeAiProfile: (profile: AiProfileSelection) => void;
  onLoadHistory: (thread: ChatHistoryThread, messages: ChatHistoryMessage[]) => void;
  onNewChat: () => void;
};

export default function ChatHeadControls({
  chartType,
  activeThreadId,
  disabled = false,
  analysisMode,
  onChangeAnalysisMode,
  aiProfile,
  onChangeAiProfile,
  onLoadHistory,
  onNewChat,
}: Props) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSettingsOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setSettingsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [settingsOpen]);

  return (
    <div className={`chat-head-actions${settingsOpen ? " is-settings-open" : ""}`} ref={rootRef}>
      <div className="chat-head-primary-tools">
        <ChatHistoryPanel
          chartType={chartType}
          activeThreadId={activeThreadId}
          disabled={disabled}
          onLoad={onLoadHistory}
          onNew={onNewChat}
        />
        <button
          type="button"
          className={`chat-settings-trigger${settingsOpen ? " active" : ""}`}
          onClick={() => setSettingsOpen((current) => !current)}
          aria-expanded={settingsOpen}
          aria-label="展开或收起解读深度与模型设置"
        >
          <span>设置</span>
          <em>{analysisMode === "deep" ? "深度" : "普通"}</em>
        </button>
      </div>

      <div className={`chat-settings-tray${settingsOpen ? " is-open" : ""}`}>
        <div className="answer-mode-switch" aria-label="解读深度">
          <button
            type="button"
            className={analysisMode === "standard" ? "active" : ""}
            onClick={() => {
              onChangeAnalysisMode("standard");
              setSettingsOpen(false);
            }}
            disabled={disabled}
          >
            普通解读
          </button>
          <button
            type="button"
            className={analysisMode === "deep" ? "active" : ""}
            onClick={() => {
              onChangeAnalysisMode("deep");
              setSettingsOpen(false);
            }}
            disabled={disabled}
            title="深度解读为 VIP 专属功能"
          >
            深度解读<i className="vip-hint">VIP</i>
          </button>
        </div>
        <AiModelPicker value={aiProfile} onChange={onChangeAiProfile} disabled={disabled} />
        <span className="ai-status"><i /> AI 已接入</span>
      </div>
    </div>
  );
}
