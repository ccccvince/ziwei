"use client";

import type { FormEvent } from "react";
import { memo, useRef, useState } from "react";
import ChatHeadControls from "./ChatHeadControls";
import FormattedAiAnswer from "./FormattedAiAnswer";
import AiAnswerDisclaimer from "./AiAnswerDisclaimer";
import CopyButton from "./CopyButton";
import SaveToTimelineButton from "./SaveToTimelineButton";
import type { AiProfileSelection } from "./AiModelPicker";
import { checkChatSafety } from "../../lib/chat-safety";
import { createTextPacer, extractClientTextDelta, resizeChatComposer, scrollChatToBottom } from "../../lib/client/stream-text";
import { persistChatHistory, type ChatHistoryMessage } from "../../lib/client/chat-history";
import {
  serializeAstroForChat,
  type AstroSynastryResult,
  type NatalChart,
  type TransitResult,
} from "../../lib/astrology/engine";

const ASTRO_PRESETS = [
  { label: "整体画像", mark: "盘", question: "请结合太阳、月亮、上升、命主星飞宫和最紧相位，直接总结这张本命星盘的核心性格底色、外在给人的印象与内在驱动力。" },
  { label: "事业与天顶", mark: "业", question: "请依据中天 MC、第十宫宫主星飞宫、土星与太阳位置，说明适合的职业赛道、工作方式以及长期积累的突破点。" },
  { label: "关系与金火", mark: "合", question: "请结合金星、火星、下降点与第七宫配置，分析在亲密关系与深度合作中的吸引点、相处习惯与沟通建议。" },
  { label: "当前行运", mark: "运", question: "请结合当前行运与本命的紧密交叉相位，说明未来一到三个月最容易有感的议题与务实的应对节奏。" },
  { label: "古典庙旺", mark: "古", question: "请从古典占星视角（昼夜得时、入庙入旺与落陷、互容与宫主星飞宫）梳理盘面的强弱结构与借力点。" },
  { label: "群星与格局", mark: "格", question: "请解读盘面中的群星落点或主要相位格局（如大三角/T三角），说明它们在日常生活中的具体表现。" },
];

function cleanAiAnswer(value: string) {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/```(?:[a-zA-Z0-9_-]+)?\n?/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([\s\S]*?)\*\*/g, "$1")
    .replace(/__([\s\S]*?)__/g, "$1")
    .replace(/(^|\n)\s*[-*+]\s+/g, "$1　")
    .replace(/(^|\n)\s*#{1,6}\s+/g, "$1")
    .replace(/^\s*>\s?/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const AstroAiChat = memo(function AstroAiChat({
  natal,
  chartLabel,
  mode,
  transitResult,
  synastryResult,
}: {
  natal: NatalChart;
  chartLabel: string;
  mode: "natal" | "transit" | "synastry";
  transitResult: TransitResult | null;
  synastryResult: AstroSynastryResult | null;
}) {
  const [messages, setMessages] = useState<ChatHistoryMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [chatNotice, setChatNotice] = useState("");
  const [analysisMode, setAnalysisMode] = useState<"standard" | "deep">("standard");
  const [aiProfile, setAiProfile] = useState<AiProfileSelection>("auto");
  const [chatThreadId, setChatThreadId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  const askAi = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;
    const safety = checkChatSafety(trimmed);
    if (!safety.allowed) {
      setChatNotice(safety.message);
      return;
    }

    setChatNotice("");
    const userMsg: ChatHistoryMessage = { role: "user", content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, { role: "assistant", content: "", mode: "ai" }]);
    setQuestion("");
    if (composerRef.current) resizeChatComposer(composerRef.current);
    setLoading(true);
    scrollChatToBottom(chatEndRef.current, true);

    const payload = serializeAstroForChat(natal, { mode, transit: transitResult, synastry: synastryResult });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chartType: "astrology",
          chart: payload,
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          analysisMode,
          aiProfile,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        const fallback = errData.error || "AI 服务暂时不可用，请点击上方「复制 AI 提示词」或稍后再试。";
        setMessages([...nextHistory, { role: "assistant", content: fallback, mode: "local" }]);
        setChatNotice(fallback);
        setLoading(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullText = "";

      const pacer = createTextPacer((visible) => {
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: cleanAiAnswer(visible), mode: "ai" };
          return copy;
        });
        scrollChatToBottom(chatEndRef.current, true);
      });

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n");
        buffer = chunks.pop() ?? "";
        for (const rawLine of chunks) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === "[DONE]") continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const delta = extractClientTextDelta(parsed);
            if (delta) {
              fullText += delta;
              pacer.push(delta);
            }
          } catch {
            // Ignore partial/keep-alive frames
          }
        }
      }
      await pacer.finish();

      const cleaned = cleanAiAnswer(fullText);
      const finalMessages: ChatHistoryMessage[] = [
        ...nextHistory,
        { role: "assistant", content: cleaned || "本次未收到有效回复，请重试。", mode: "ai" },
      ];
      setMessages(finalMessages);

      if (cleaned) {
        try {
          const saved = await persistChatHistory({
            threadId: chatThreadId,
            chartType: "astrology",
            title: `${chartLabel} · ${trimmed.slice(0, 24)}`,
            messages: finalMessages,
          });
          if (saved.thread?.id) setChatThreadId(saved.thread.id);
        } catch {
          // Non-logged-in users still keep in-page chat
        }
      }
    } catch {
      const msg = "网络连接中断，请稍后重试。";
      setMessages([...nextHistory, { role: "assistant", content: msg, mode: "local" }]);
      setChatNotice(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    void askAi(question);
  };

  return (
    <section id="astro-ai-chat" className="astro-ai-section" aria-label="星盘 AI 问盘">
      <div className="astro-ai-head">
        <div>
          <span className="section-kicker">知微星盘 AI 问盘 · 直接读取当前星盘坐标与相位</span>
          <h2>针对这张星盘直接提问</h2>
        </div>
        <ChatHeadControls
          chartType="astrology"
          activeThreadId={chatThreadId}
          disabled={loading}
          analysisMode={analysisMode}
          onChangeAnalysisMode={setAnalysisMode}
          aiProfile={aiProfile}
          onChangeAiProfile={setAiProfile}
          onLoadHistory={(thread, loadedMessages) => {
            setChatThreadId(thread.id);
            setMessages(loadedMessages);
          }}
          onNewChat={() => {
            setMessages([]);
            setChatThreadId(null);
          }}
        />
      </div>

      <div className="astro-preset-row">
        {ASTRO_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="astro-preset-btn"
            disabled={loading}
            onClick={() => void askAi(preset.question)}
          >
            <i>{preset.mark}</i>
            <span>{preset.label}</span>
          </button>
        ))}
      </div>

      {messages.length > 0 && (
        <div className="astro-chat-messages chat-messages">
          {messages.map((msg, idx) => (
            <div key={idx} className={`chat-bubble ${msg.role === "user" ? "user" : "assistant"}`}>
              {msg.role === "user" ? (
                <p>{msg.content}</p>
              ) : (
                <>
                  <FormattedAiAnswer
                    value={msg.content || (loading && idx === messages.length - 1 ? "正在读取星盘结构与相位……" : "")}
                    streaming={loading && idx === messages.length - 1}
                  />
                  {msg.content && (
                    <div className="astro-answer-actions">
                      <CopyButton text={msg.content} label="复制回答" />
                      <SaveToTimelineButton
                        category="life"
                        chartLabel={chartLabel}
                        question={messages[idx - 1]?.content || `${chartLabel} 星盘问盘`}
                        answer={msg.content}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>
      )}

      {chatNotice && <p className="timeline-form-error" role="alert">{chatNotice}</p>}

      <form className="astro-chat-form" onSubmit={handleChatSubmit}>
        <textarea
          ref={composerRef}
          rows={2}
          maxLength={500}
          value={question}
          onChange={(e) => {
            setQuestion(e.target.value);
            resizeChatComposer(e.currentTarget);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void askAi(question);
            }
          }}
          placeholder="例如：结合我的太阳、月亮和土星落宫，分析近两年在职业转型上最需要注意什么？"
        />
        <button type="submit" className="astro-primary-btn" disabled={loading || !question.trim()}>
          {loading ? "解读中…" : "发送提问 →"}
        </button>
      </form>

      <AiAnswerDisclaimer />
    </section>
  );
});

export default AstroAiChat;
