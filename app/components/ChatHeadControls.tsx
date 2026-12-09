"use client";

import ChatHistoryPanel from "./ChatHistoryPanel";
import type { AiProfileSelection } from "./AiModelPicker";
import type { ChatHistoryChartType, ChatHistoryMessage, ChatHistoryThread } from "../../lib/client/chat-history";

type Props = {
  chartType: ChatHistoryChartType;
  activeThreadId: string | null;
  disabled?: boolean;
  isVip?: boolean;
  analysisMode: "standard" | "deep";
  onChangeAnalysisMode: (mode: "standard" | "deep") => void;
  aiProfile?: AiProfileSelection;
  onChangeAiProfile?: (profile: AiProfileSelection) => void;
  onLoadHistory: (thread: ChatHistoryThread, messages: ChatHistoryMessage[]) => void;
  onNewChat: () => void;
};

export default function ChatHeadControls({
  chartType,
  activeThreadId,
  disabled = false,
  isVip = false,
  analysisMode,
  onChangeAnalysisMode,
  onLoadHistory,
  onNewChat,
}: Props) {
  return (
    <div className="chat-head-actions">
      <ChatHistoryPanel
        chartType={chartType}
        activeThreadId={activeThreadId}
        disabled={disabled}
        onLoad={onLoadHistory}
        onNew={onNewChat}
      />
      <div className="answer-mode-switch" role="group" aria-label="解读深度">
        <button
          type="button"
          className={analysisMode === "standard" ? "active" : ""}
          aria-pressed={analysisMode === "standard"}
          onClick={() => onChangeAnalysisMode("standard")}
          disabled={disabled}
        >
          普通<span className="mode-label-suffix">解读</span>
        </button>
        <button
          type="button"
          className={analysisMode === "deep" ? "active" : ""}
          aria-pressed={analysisMode === "deep"}
          onClick={() => onChangeAnalysisMode("deep")}
          disabled={disabled}
          title="深度解读为 VIP 专属功能"
        >
          深度<span className="mode-label-suffix">解读</span>
          {!isVip && <i className="vip-hint">VIP</i>}
        </button>
      </div>
      <span className="ai-status"><i /> AI 已接入</span>
    </div>
  );
}
