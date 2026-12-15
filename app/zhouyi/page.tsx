"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createTextPacer, extractClientTextDelta, resizeChatComposer, scrollChatToBottom } from "../../lib/client/stream-text";
import { persistChatHistory, type ChatHistoryMessage } from "../../lib/client/chat-history";
import { clearChatDraft, loadChatDraft, saveChatDraft } from "../../lib/client/chat-memory";
import { checkChatSafety } from "../../lib/chat-safety";
import AccountPanel from "../components/AccountPanel";
import AnnouncementPanel from "../components/AnnouncementPanel";
import FeedbackPanel from "../components/FeedbackPanel";
import AiAnswerDisclaimer from "../components/AiAnswerDisclaimer";
import VipFeatureStrip from "../components/VipFeatureStrip";
import ChatHeadControls from "../components/ChatHeadControls";
import type { AiProfileSelection } from "../components/AiModelPicker";
import ThemeToggle from "../components/ThemeToggle";
import FormattedAiAnswer from "../components/FormattedAiAnswer";
import CopyButton from "../components/CopyButton";
import SaveToTimelineButton from "../components/SaveToTimelineButton";
import MobileAiFloatButton from "../components/MobileAiFloatButton";
import AiCompanionPet from "../components/AiCompanionPet";
import PanelCollapseBar from "../components/PanelCollapseBar";
import {
  castZhouyi,
  lineValueFromCoins,
  serializeZhouyiForChat,
  type CoinSide,
  type ZhouyiLineValue,
  type ZhouyiResult,
} from "../../lib/zhouyi/calculate";

type ChatMessage = ChatHistoryMessage & { isGateError?: boolean };
type CastMode = "coins" | "manual";

type SavedZhouyiCast = {
  id: string;
  label: string;
  form: {
    chartType: "zhouyi";
    name: string;
    question: string;
    method: "铜钱起卦" | "手动录入";
    values: ZhouyiLineValue[];
    primaryNumber: number;
    primaryName: string;
    changedNumber?: number | null;
    changedName?: string | null;
    movingLines: number[];
    readingRule?: string;
    tosses?: CoinSide[][];
  };
  createdAt: string;
  updatedAt: string;
};

const LINE_LABELS: Record<ZhouyiLineValue, string> = {
  6: "老阴 · 变",
  7: "少阳",
  8: "少阴",
  9: "老阳 · 变",
};

const POSITION_LABELS = ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"];
const CHAT_PRESETS = [
  { label: "当下关键条件", mark: "势", question: "这件事目前最需要看清的条件是什么？" },
  { label: "动爻变化应对", mark: "变", question: "动爻说明了什么变化，应该怎样应对？" },
  { label: "行动推进顺序", mark: "行", question: "从本卦到变卦，行动顺序应该怎样安排？" },
  { label: "风险与留意点", mark: "慎", question: "这件事有哪些风险不能忽略？" },
];

function randomCoins(): CoinSide[] {
  const values = new Uint32Array(3);
  crypto.getRandomValues(values);
  return [...values].map((value) => value % 2 === 0 ? "正" : "背");
}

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

function localSummary(result: ZhouyiResult) {
  const moving = result.movingLines.length ? `动爻在第${result.movingLines.join("、")}爻，变为${result.changed?.fullName}。` : "本次没有动爻，以本卦整体为主。";
  return `【起卦结果】\n本卦为第${result.primary.number}卦${result.primary.fullName}。${moving}\n\n【卦象依据】\n上卦${result.primary.upper}，下卦${result.primary.lower}。\n卦辞：${result.primary.judgment}\n${result.primary.lesson ? `卦图提示：${result.primary.lesson}。` : ""}\n\n【动爻与变化】\n${result.readingRule}\n\n【不确定性】\n起卦提供的是针对当前问题的观察框架，仍需结合实际信息与可验证的条件。`;
}

function zhouyiDraftFingerprint(result: ZhouyiResult) {
  return JSON.stringify({
    kind: "zhouyi",
    method: result.method,
    question: result.question,
    lines: result.lines.map((line) => line.value),
    primary: result.primary.number,
    changed: result.changed?.number ?? null,
  });
}

function isValidRestoredResult(value: unknown): value is ZhouyiResult {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ZhouyiResult>;
  if (candidate.mode !== "周易起卦") return false;
  if (!candidate.primary || typeof candidate.primary !== "object") return false;
  if (!Array.isArray(candidate.lines) || candidate.lines.length !== 6) return false;
  if (!Array.isArray(candidate.movingLines)) return false;
  if (typeof candidate.readingRule !== "string") return false;
  return true;
}

function HexagramFigure({ result, changed = false }: { result: ZhouyiResult; changed?: boolean }) {
  const lines = [...result.lines].reverse();
  return <div className="zhouyi-lines" aria-label={changed ? "变卦六爻" : "本卦六爻"}>{lines.map((line) => {
    const yinYang = changed && line.changing ? (line.yinYang === "阳" ? "阴" : "阳") : line.yinYang;
    return <div className={`zhouyi-line ${yinYang === "阳" ? "yang" : "yin"} ${!changed && line.changing ? "changing" : ""}`} key={line.position} title={`${POSITION_LABELS[line.position - 1]} · ${changed ? yinYang : line.name}`}><i /><i />{!changed && line.changing && <b>{line.value}</b>}</div>;
  })}</div>;
}

export default function ZhouyiPage() {
  const [mode, setMode] = useState<CastMode>("coins");
  const [question, setQuestion] = useState("");
  const [tosses, setTosses] = useState<CoinSide[][]>([]);
  const [manualValues, setManualValues] = useState<ZhouyiLineValue[]>([7, 8, 7, 8, 7, 8]);
  const [result, setResult] = useState<ZhouyiResult | null>(null);
  const [error, setError] = useState("");
  const [savedCasts, setSavedCasts] = useState<SavedZhouyiCast[]>([]);
  const [activeSavedId, setActiveSavedId] = useState("");
  const [chartsLoading, setChartsLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");
  const [isTossing, setIsTossing] = useState(false);
  const [currentCoins, setCurrentCoins] = useState<CoinSide[]>(["正", "背", "正"]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [activeChatThreadId, setActiveChatThreadId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatNotice, setChatNotice] = useState("");
  const [analysisMode, setAnalysisMode] = useState<"standard" | "deep">("standard");
  const [aiProfile, setAiProfile] = useState<AiProfileSelection>("auto");
  const [isVip, setIsVip] = useState(false);
  const [chatChartPeekOpen, setChatChartPeekOpen] = useState(false);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [askedCastFingerprints, setAskedCastFingerprints] = useState<string[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isComposingRef = useRef(false);

  useEffect(() => {
    try {
      const draft = window.sessionStorage.getItem("zhouyi_chat_input_draft");
      if (draft && !chatInput) {
        setChatInput(draft);
      }
    } catch {}
  }, []);

  const validAiAnswerCount = chatMessages.filter(
    (message) =>
      message.role === "assistant" &&
      message.mode === "ai" &&
      message.content.trim().length > 0 &&
      !message.isGateError &&
      message.content !== "已停止生成。",
  ).length;
  const currentCastFingerprint = result ? zhouyiDraftFingerprint(result) : "";
  const hasAskedCurrentCast = Boolean(currentCastFingerprint && askedCastFingerprints.includes(currentCastFingerprint));
  const isFollowUpLocked = !isVip && (validAiAnswerCount >= 1 || hasAskedCurrentCast);

  function stopGenerating() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setChatLoading(false);
      setChatNotice("已停止生成。");
    }
  }

  useEffect(() => {
    let active = true;
    function checkAuth() {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { authenticated?: boolean; user?: { vip?: boolean } } | null) => {
          if (active && data) {
            setIsVip(Boolean(data.authenticated && data.user?.vip));
          }
        })
        .catch(() => undefined);
    }
    checkAuth();
    window.addEventListener("zhiwei:auth-changed", checkAuth);
    window.addEventListener("zhiwei:auth-refresh", checkAuth);
    return () => {
      active = false;
      window.removeEventListener("zhiwei:auth-changed", checkAuth);
      window.removeEventListener("zhiwei:auth-refresh", checkAuth);
    };
  }, []);

  useEffect(() => {
    void fetch("/api/visit", { method: "POST" }).catch(() => undefined);
  }, []);

  useEffect(() => {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    if (params?.get("new") === "1") {
      setPanelCollapsed(false);
      return;
    }
    const draft = loadChatDraft("zhouyi");
    if (!draft || !draft.messages.length) return;
    const restored = draft.extra?.result;
    if (!isValidRestoredResult(restored)) return;
    if (draft.fingerprint !== zhouyiDraftFingerprint(restored)) return;
    setResult(restored);
    if (typeof draft.extra?.question === "string") setQuestion(draft.extra.question);
    const values = restored.lines.map((line) => line.value) as ZhouyiLineValue[];
    setManualValues(values);
    if (restored.method === "铜钱起卦") {
      const restoredTosses = restored.lines
        .map((line) => line.coins)
        .filter((coins): coins is CoinSide[] => Array.isArray(coins) && coins.length === 3);
      if (restoredTosses.length === 6) setTosses(restoredTosses);
      setMode("coins");
    } else {
      setMode("manual");
    }
    if (!params?.get("chart")) {
      setPanelCollapsed(true);
    }
    setActiveChatThreadId(draft.threadId);
    setChatMessages(draft.messages);
    setChatNotice("已恢复本机保存的起卦与对话。");
  }, []);

  useEffect(() => {
    scrollChatToBottom(chatEndRef.current, chatLoading, chatMessages.length > 0);
  }, [chatMessages, chatLoading]);

  useEffect(() => {
    resizeChatComposer(chatInputRef.current, undefined, { composing: isComposingRef.current });
  }, [chatInput]);

  useEffect(() => {
    const onResize = () => resizeChatComposer(chatInputRef.current, undefined, { composing: isComposingRef.current });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!chatMessages.length) setActiveChatThreadId(null);
  }, [chatMessages.length]);

  function finishCast(values: ZhouyiLineValue[], method: "铜钱起卦" | "手动录入", coinTosses?: CoinSide[][]) {
    if (Array.from(question.trim()).length < 2) {
      setError("请先写下要问的事项，至少输入 2 个字。");
      return;
    }
    const safety = checkChatSafety(question);
    if (!safety.allowed) {
      setError(safety.notice);
      return;
    }
    try {
      const next = castZhouyi(values, question, method, coinTosses);
      setResult(next);
      setError("");
      setPanelCollapsed(true);
      setActiveSavedId("");
      setSaveStatus("");
      setActiveChatThreadId(null);
      setChatMessages([]);
      setChatNotice("");
      clearChatDraft("zhouyi");
      window.setTimeout(() => document.getElementById("zhouyi-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "起卦失败，请重新操作");
    }
  }

  function tossNextLine() {
    if (isTossing) return;
    if (tosses.length >= 6) {
      finishCast(tosses.map(lineValueFromCoins), "铜钱起卦", tosses);
      return;
    }
    const newCoins = randomCoins();
    setIsTossing(true);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try { navigator.vibrate([15, 30, 20]); } catch {}
    }
    window.setTimeout(() => {
      setCurrentCoins(newCoins);
      setIsTossing(false);
      const next = [...tosses, newCoins];
      setTosses(next);
      if (next.length === 6) finishCast(next.map(lineValueFromCoins), "铜钱起卦", next);
    }, 420);
  }

  function tossAllLines() {
    if (isTossing) return;
    setIsTossing(true);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try { navigator.vibrate([20, 40, 30, 40, 20]); } catch {}
    }
    window.setTimeout(() => {
      setIsTossing(false);
      const next = Array.from({ length: 6 }, randomCoins);
      setCurrentCoins(next[5]);
      setTosses(next);
      finishCast(next.map(lineValueFromCoins), "铜钱起卦", next);
    }, 420);
  }

  function resetCast() {
    setTosses([]);
    setResult(null);
    setError("");
    setActiveSavedId("");
    setSaveStatus("");
    setActiveChatThreadId(null);
    setChatMessages([]);
    setChatNotice("");
    setIsTossing(false);
    clearChatDraft("zhouyi");
    try { window.sessionStorage.removeItem("zhouyi_chat_input_draft"); } catch {}
  }

  function openSavedCast(item: SavedZhouyiCast) {
    try {
      const nextResult = castZhouyi(item.form.values, item.form.question, item.form.method, item.form.tosses);
      setResult(nextResult);
      setQuestion(item.form.question);
      setManualValues(item.form.values);
      if (item.form.method === "铜钱起卦" && item.form.tosses && item.form.tosses.length === 6) {
        setTosses(item.form.tosses);
        setMode("coins");
      } else {
        setMode("manual");
      }
      setActiveSavedId(item.id);
      setPanelCollapsed(true);
      setSaveStatus("已打开保存的卦象");
      setError("");
      setActiveChatThreadId(null);
      setChatMessages([]);
      setChatNotice("");
      document.getElementById("zhouyi-result")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "无法恢复此卦象");
    }
  }

  async function loadSavedCasts(autoOpenChartId?: string) {
    setChartsLoading(true);
    try {
      const response = await fetch("/api/charts?type=zhouyi", { cache: "no-store" });
      if (!response.ok) throw new Error("load failed");
      const payload = await response.json() as { charts?: SavedZhouyiCast[] };
      const list = payload.charts ?? [];
      setSavedCasts(list);
      const targetId = autoOpenChartId || (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("chart") : null);
      if (targetId) {
        const found = list.find((item) => item.id === targetId);
        if (found) {
          openSavedCast(found);
        }
      }
    } catch {
      setSaveStatus("云端卦象库暂时不可用");
    } finally {
      setChartsLoading(false);
    }
  }

  useEffect(() => {
    const initialize = window.setTimeout(() => { void loadSavedCasts(); }, 0);
    return () => window.clearTimeout(initialize);
  }, []);

  async function saveCast() {
    if (!result) {
      setError("请先完成起卦后再保存。");
      return;
    }
    setChartsLoading(true);
    setSaveStatus("");
    try {
      const defaultLabel = `第 ${result.primary.number} 卦 · ${result.primary.fullName}${result.changed ? `之${result.changed.fullName}` : ""}`;
      const formPayload = {
        chartType: "zhouyi" as const,
        name: defaultLabel,
        question: result.question,
        method: result.method,
        values: result.lines.map((l) => l.value) as ZhouyiLineValue[],
        primaryNumber: result.primary.number,
        primaryName: result.primary.fullName,
        changedNumber: result.changed?.number ?? null,
        changedName: result.changed?.fullName ?? null,
        movingLines: result.movingLines,
        readingRule: result.readingRule,
        tosses: result.method === "铜钱起卦" && tosses.length === 6 ? tosses : undefined,
      };
      const response = await fetch("/api/charts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: activeSavedId || undefined,
          label: defaultLabel,
          form: formPayload,
        }),
      });
      const payload = await response.json() as { chart?: SavedZhouyiCast; error?: string };
      if (!response.ok || !payload.chart) throw new Error(payload.error || "保存失败");
      setActiveSavedId(payload.chart.id);
      setSavedCasts((current) => [payload.chart!, ...current.filter((item) => item.id !== payload.chart!.id)]);
      setSaveStatus("已保存");
    } catch (cause) {
      setSaveStatus(cause instanceof Error ? cause.message : "保存失败");
    } finally {
      setChartsLoading(false);
    }
  }

  async function deleteSavedCast(item: SavedZhouyiCast) {
    if (!window.confirm(`确定删除「${item.label}」吗？删除后无法恢复。`)) return;
    setChartsLoading(true);
    try {
      const response = await fetch(`/api/charts/${item.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("delete failed");
      setSavedCasts((current) => current.filter((entry) => entry.id !== item.id));
      if (activeSavedId === item.id) setActiveSavedId("");
      setSaveStatus("已删除卦象");
    } catch {
      setSaveStatus("暂时无法删除");
    } finally {
      setChartsLoading(false);
    }
  }

  async function clearSavedCasts() {
    if (!savedCasts.length || !window.confirm("确定清空已保存的全部卦象吗？此操作无法恢复。")) return;
    setChartsLoading(true);
    try {
      const response = await fetch("/api/charts?type=zhouyi", { method: "DELETE" });
      if (!response.ok) throw new Error("clear failed");
      setSavedCasts([]);
      setActiveSavedId("");
      setSaveStatus("已清空卦象库");
    } catch {
      setSaveStatus("暂时无法清空");
    } finally {
      setChartsLoading(false);
    }
  }

  function startNewCast() {
    setTosses([]);
    setResult(null);
    setQuestion("");
    setError("");
    setPanelCollapsed(false);
    setActiveSavedId("");
    setSaveStatus("");
    setActiveChatThreadId(null);
    setChatMessages([]);
    setChatNotice("");
    clearChatDraft("zhouyi");
    try { window.sessionStorage.removeItem("zhouyi_chat_input_draft"); } catch {}
  }

  async function persistConversation(messages: ChatMessage[], title: string) {
    const threadId = activeChatThreadId;
    if (result) {
      saveChatDraft({
        scope: "zhouyi",
        fingerprint: zhouyiDraftFingerprint(result),
        threadId,
        messages,
        extra: { result, question: question.trim() },
      });
    }
    try {
      const payload = await persistChatHistory({ chartType: "zhouyi", threadId, title, messages });
      if (payload.thread?.id) {
        setActiveChatThreadId(payload.thread.id);
        if (result) {
          saveChatDraft({
            scope: "zhouyi",
            fingerprint: zhouyiDraftFingerprint(result),
            threadId: payload.thread.id,
            messages,
            extra: { result, question: question.trim() },
          });
        }
      }
    } catch {
      setChatNotice((current) => current ? `${current}；历史记录保存失败` : "历史记录保存失败，请稍后重试。");
    }
  }

  function loadConversation(threadId: string, messages: ChatMessage[]) {
    setActiveChatThreadId(threadId);
    setChatMessages(messages);
    if (result) {
      saveChatDraft({
        scope: "zhouyi",
        fingerprint: zhouyiDraftFingerprint(result),
        threadId,
        messages,
        extra: { result, question: question.trim() },
      });
    }
    setChatNotice("已载入历史对话；继续提问将使用当前卦象。");
  }

  async function sendChat(rawQuestion: string) {
    const prompt = rawQuestion.trim();
    if (!prompt || !result || chatLoading) return;
    const promptSafety = checkChatSafety(prompt);
    const safety = promptSafety.allowed && question.trim() ? checkChatSafety(question) : promptSafety;
    if (!safety.allowed) {
      setChatInput("");
      try { window.sessionStorage.removeItem("zhouyi_chat_input_draft"); } catch {}
      setChatMessages((current) => [
        ...current,
        { role: "user", content: prompt, mode: "guard" },
        { role: "assistant", content: safety.message, mode: "guard", isGateError: true },
      ]);
      setChatNotice(safety.notice);
      return;
    }
    if (isFollowUpLocked) {
      setChatNotice("普通用户每卦限提问 1 次。开通 VIP 会员解锁无限次追问动爻与应期。");
      window.dispatchEvent(new CustomEvent("zhiwei:open-vip"));
      return;
    }
    const userMessage: ChatMessage = { role: "user", content: prompt };
    const history = [...chatMessages, userMessage].filter((message) => message.content.trim() && message.mode !== "guard").map(({ role, content }) => ({ role, content }));
    setChatInput("");
    try { window.sessionStorage.removeItem("zhouyi_chat_input_draft"); } catch {}
    setChatNotice(analysisMode === "deep" ? "正在进行深度核对，回答会比普通解读稍慢…" : "正在整理卦象依据并连接 AI，请稍候…");
    setChatLoading(true);
    setChatMessages((current) => [...current, userMessage, { role: "assistant", content: "", mode: "ai" }]);
    const pacer = createTextPacer((visibleText) => {
      setChatMessages((current) => {
        const updated = [...current];
        updated[updated.length - 1] = { role: "assistant", content: visibleText, mode: "ai" };
        return updated;
      });
    });

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const slowTimer = window.setTimeout(() => setChatNotice(analysisMode === "deep" ? "正在交叉核对卦辞、动爻与现实条件，请继续等待。" : "模型响应较慢，仍在等待，请不要重复提交。"), analysisMode === "deep" ? 14000 : 9000);
    const clientTimeoutSeconds = analysisMode === "deep" ? 130 : 80;
    const timeoutTimer = window.setTimeout(() => controller.abort(), clientTimeoutSeconds * 1000);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: history,
          chart: serializeZhouyiForChat({ ...result, question: question.trim() }),
          chartType: "zhouyi",
          analysisMode,
          aiProfile: aiProfile === "auto" ? undefined : aiProfile,
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({})) as { error?: string; code?: string; notice?: string };
        const issue = new Error(payload.error || "AI unavailable") as Error & { notice?: string };
        if (payload.code === "ACCOUNT_REQUIRED") issue.name = "AccountRequired";
        if (payload.code === "VIP_REQUIRED") issue.name = "VipRequired";
        if (payload.code === "QUOTA_EXCEEDED") issue.name = "QuotaExceeded";
        if (payload.code === "RESTRICTED_TOPIC") {
          issue.name = "RestrictedTopic";
          issue.notice = payload.notice;
        }
        throw issue;
      }
      if (!response.body) throw new Error("AI unavailable");
      const cacheHit = response.headers.get("x-ai-cache") === "HIT";
      const depthSource = response.headers.get("x-ai-depth-source");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";
      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const text = extractClientTextDelta(JSON.parse(payload));
            if (text) {
              answer += text;
              pacer.push(text);
            }
          } catch {
            // Ignore streaming keepalive lines.
          }
        }
        if (done) break;
      }
      if (!answer.trim()) throw new Error("Empty answer");
      await pacer.finish();
      const currentFp = zhouyiDraftFingerprint(result);
      setAskedCastFingerprints((prev) => (prev.includes(currentFp) ? prev : [...prev, currentFp]));
      setChatMessages((current) => current.map((message, index) => index === current.length - 1 ? { ...message, cacheHit } : message));
      setChatNotice(cacheHit ? `已复用相同卦象与问题的已有${analysisMode === "deep" ? "深度" : ""}解读，本次未调用模型` : analysisMode === "deep" ? `深度解读已完成（${depthSource === "dedicated" ? "专用深度模型" : "当前稳定模型"}）` : "本次由当前 AI 配置结合卦爻辞与卦图提示生成");
      await persistConversation([
        ...chatMessages.filter((message) => message.content.trim()),
        userMessage,
        { role: "assistant", content: answer, mode: "ai", cacheHit },
      ], prompt);
    } catch (cause) {
      pacer.cancel();
      const failedByTimeout = cause instanceof DOMException && cause.name === "AbortError";
      if (controller.signal.aborted && !failedByTimeout) {
        setChatMessages((current) => {
          const updated = [...current];
          const last = updated[updated.length - 1];
          if (last && last.role === "assistant" && !last.content) {
            updated[updated.length - 1] = { ...last, content: "已停止生成。" };
          }
          return updated;
        });
        setChatNotice("已停止生成。");
        return;
      }
      if (cause instanceof Error && cause.name === "AccountRequired") {
        setChatMessages((current) => {
          const updated = [...current];
          updated[updated.length - 1] = { role: "assistant", content: cause.message, mode: "ai", isGateError: true };
          return updated;
        });
        setChatNotice("登录后可继续问答");
        return;
      }
      if (cause instanceof Error && cause.name === "VipRequired") {
        setChatMessages((current) => {
          const updated = [...current];
          updated[updated.length - 1] = { role: "assistant", content: cause.message, mode: "ai", isGateError: true };
          return updated;
        });
        setChatNotice(cause.message.includes("每卦") ? "普通用户每卦限提问 1 次，开通 VIP 可无限追问" : "深度解读为 VIP 专属功能");
        window.dispatchEvent(new CustomEvent("zhiwei:open-vip"));
        return;
      }
      if (cause instanceof Error && cause.name === "RestrictedTopic") {
        setChatMessages((current) => {
          const updated = [...current];
          updated[updated.length - 1] = { role: "assistant", content: cause.message, mode: "guard", isGateError: true };
          return updated;
        });
        setChatNotice((cause as Error & { notice?: string }).notice || "涉及寿命、生死预测的问题不支持解答，本次未消耗额度。");
        return;
      }
      if (cause instanceof Error && cause.name === "QuotaExceeded") {
        setChatMessages((current) => {
          const updated = [...current];
          updated[updated.length - 1] = { role: "assistant", content: cause.message, mode: "ai", isGateError: true };
          return updated;
        });
        setChatNotice("今日解读次数已用完，明天恢复");
        return;
      }
      const fallback = localSummary(result);
      setChatMessages((current) => {
        const updated = [...current];
        updated[updated.length - 1] = { role: "assistant", content: fallback, mode: "local" };
        return updated;
      });
      await persistConversation([
        ...chatMessages.filter((message) => message.content.trim()),
        userMessage,
        { role: "assistant", content: fallback, mode: "local" },
      ], prompt);
      const failedByApi = cause instanceof Error && cause.message !== "AI unavailable" && cause.message !== "Empty answer";
      setChatNotice(failedByTimeout
        ? `等待超过 ${clientTimeoutSeconds} 秒，已显示本地起卦摘要；可稍后重试。`
        : failedByApi
          ? `${cause.message} 已显示本地起卦摘要；可稍后重试。`
          : "AI 暂时不可用，已显示本地起卦摘要；可稍后重试。");
    } finally {
      window.clearTimeout(slowTimer);
      window.clearTimeout(timeoutTimer);
      abortControllerRef.current = null;
      setChatLoading(false);
    }
  }

  return (
    <main className="app-shell zhouyi-shell">
      <header className="site-header">
        <Link className="brand" href="/" aria-label="知微首页"><span className="seal">知</span><span><strong>知微</strong></span></Link>
        <div className="header-actions"><div className="header-product-nav" aria-label="命理工具与全站导航"><Link className="header-mode-link" href="/">紫微</Link><Link className="header-mode-link" href="/bazi">八字</Link><Link className="header-mode-link active" href="/zhouyi" aria-current="page">周易</Link><Link className="header-synastry-button" href="/?synastry=1#synastry">合盘</Link><i className="header-nav-divider" aria-hidden="true" /><Link className="header-mode-link header-desktop-nav-link" href="/chemistry">合契</Link><Link className="header-mode-link header-desktop-nav-link" href="/cases">档案</Link><Link className="header-mode-link header-desktop-nav-link" href="/academy">学堂</Link><Link className="header-mode-link header-desktop-nav-link" href="/play">雅趣</Link><Link className="header-mode-link header-desktop-nav-link" href="/vip">会员</Link></div><VipFeatureStrip /><div className="header-tools"><ThemeToggle /><AnnouncementPanel /><FeedbackPanel /><AccountPanel /></div></div>
       </header>

       <nav className="mobile-section-nav" aria-label="本页快捷导航">
         <a href="#zhouyi-cast">起卦</a>
         <a href="#zhouyi-result">卦象</a>
         <a href="#zhouyi-chat">解卦</a>
        <Link href="/chemistry">合契</Link>
        <Link href="/cases?tab=timeline">手账</Link>
         <Link href="/cases">档案</Link>
         <Link href="/academy">学堂</Link>
         <Link href="/play">雅趣</Link>
         <Link href="/vip">会员</Link>
       </nav>

       <section className={`zhouyi-workspace ${panelCollapsed ? "is-panel-collapsed" : ""}`} id="zhouyi-cast">
        <aside className="zhouyi-cast-panel">
          <div className="birth-panel-head">
            <div>
              <span className="eyebrow"><span>易</span>三枚铜钱</span>
              <h1>周易起卦</h1>
            </div>
            <button
              type="button"
              className="panel-collapse-btn"
              onClick={() => setPanelCollapsed(true)}
              title="收起左侧起卦栏，专注看卦与问卦"
            >
              收起 ←
            </button>
          </div>
          <p className="intro">先把问题写清楚，再从初爻到上爻完成六次投币。正面记 3，背面记 2，合计得到 6、7、8、9。</p>
           <label className="field zhouyi-question"><span>所问事项 <em>建议一次只问一件事</em></span><textarea value={question} onChange={(event) => { setQuestion(event.target.value); if (error) setError(""); }} rows={4} maxLength={500} minLength={2} required aria-required="true" placeholder="例如：目前这个项目应该继续推进，还是先调整方案？" /></label>
          <div className="segmented" aria-label="起卦方式"><button type="button" className={mode === "coins" ? "active" : ""} onClick={() => setMode("coins")}>铜钱起卦</button><button type="button" className={mode === "manual" ? "active" : ""} onClick={() => setMode("manual")}>手动录入</button></div>

          {mode === "coins" ? <div className="coin-cast-box">
            <div className="coin-progress"><span>从下往上</span><strong>{tosses.length} / 6</strong></div>
            <div className="coin-toss-stage" aria-label="铜钱翻转呈现区">
              {currentCoins.map((coin, index) => (
                <div
                  key={index}
                  className={`stage-coin ${isTossing ? "flipping" : ""} ${coin === "正" ? "is-front" : "is-back"}`}
                  style={{ animationDelay: `${index * 70}ms` }}
                >
                  <div className="coin-inner">
                    <span className="coin-face coin-front">
                      <i>乾</i>
                      <small>3</small>
                    </span>
                    <span className="coin-face coin-back">
                      <i>坤</i>
                      <small>2</small>
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="coin-history">{POSITION_LABELS.map((label, index) => {
              const coins = tosses[index];
              const value = coins ? lineValueFromCoins(coins) : null;
              return <div className={coins ? "done" : ""} key={label}><span>{label}</span><div>{coins ? coins.map((coin, coinIndex) => <i className={coin === "正" ? "front" : "back"} key={`${coin}-${coinIndex}`}>{coin}</i>) : <small>等待投币</small>}</div><b>{value ? `${value} · ${LINE_LABELS[value]}` : "—"}</b></div>;
            })}</div>
            <div className="zhouyi-actions"><button type="button" className="primary-button" onClick={tossNextLine} disabled={isTossing}>{tosses.length >= 6 ? "生成卦象" : isTossing ? "投掷中…" : `投第 ${tosses.length + 1} 爻`}<span>→</span></button><button type="button" className="save-button" onClick={tossAllLines} disabled={isTossing}>一次完成</button></div>
            {tosses.length > 0 && <button type="button" className="zhouyi-reset" onClick={resetCast} disabled={isTossing}>重新起卦</button>}
           </div> : <div className="manual-lines">
             {manualValues.map((value, index) => <label key={POSITION_LABELS[index]}><span>{POSITION_LABELS[index]}</span><select value={value} onChange={(event) => setManualValues((current) => current.map((item, itemIndex) => itemIndex === index ? Number(event.target.value) as ZhouyiLineValue : item))}>{([6, 7, 8, 9] as ZhouyiLineValue[]).map((option) => <option value={option} key={option}>{option} · {LINE_LABELS[option]}</option>)}</select></label>)}
             <small className="zhouyi-manual-note">默认数值仅用于演示；手动录入时请按初爻到上爻填写。</small>
             <button type="button" className="primary-button" onClick={() => finishCast(manualValues, "手动录入")}>生成卦象 <span>→</span></button>
          </div>}
          {error && <p className="error-message" aria-live="polite">{error}</p>}
          <p className="privacy-note"><i>✓</i> 起卦在当前设备完成；只有问 AI 时才发送卦象和问题。</p>

          <section className="saved-library" id="zhouyi-saved" aria-label="我的卦象">
            <div className="saved-library-head">
              <div>
                <span>我的卦象</span>
                <strong>{savedCasts.length}</strong>
              </div>
              <div className="saved-actions">
                <button type="button" onClick={startNewCast}>＋ 新起</button>
                <button type="button" onClick={() => void clearSavedCasts()} disabled={!savedCasts.length}>清空</button>
              </div>
            </div>
            {chartsLoading && savedCasts.length === 0 ? (
              <p className="saved-empty">正在读取…</p>
            ) : savedCasts.length === 0 ? (
              <p className="saved-empty">还没有保存的卦象。</p>
            ) : (
              <div className="saved-list">
                {savedCasts.map((item) => (
                  <article className={activeSavedId === item.id ? "active" : ""} key={item.id}>
                    <button type="button" className="saved-open" onClick={() => openSavedCast(item)}>
                      <span>{item.label}</span>
                      <small>{item.form.question ? item.form.question.slice(0, 16) : "所问事项"} · {item.form.method}</small>
                    </button>
                    <button type="button" className="saved-delete" onClick={() => void deleteSavedCast(item)} aria-label={`删除${item.label}`}>×</button>
                  </article>
                ))}
              </div>
            )}
            <p>登录后可在其他设备同步；未登录时仍保存在当前浏览器。</p>
          </section>
        </aside>

        <section className={`zhouyi-result-stage ${result ? "has-result" : ""}`} id="zhouyi-result">
          {panelCollapsed && result && (
            <PanelCollapseBar
              kicker="当前卦象"
              title={`第 ${result.primary.number} 卦 · ${result.primary.fullName}`}
              summary={result.changed ? `之${result.changed.fullName} · ${result.movingLines.length ? `动${result.movingLines.join("、")}爻` : "静卦"}` : "静卦"}
              editLabel="编辑 / 重新起卦"
              switchLabel="切换卦象"
              newLabel="＋ 新起"
              items={savedCasts.map((item) => ({
                id: item.id,
                label: item.label,
                meta: `${item.form.question ? item.form.question.slice(0, 14) : "所问事项"} · ${item.form.method}`,
              }))}
              activeId={activeSavedId}
              onExpand={() => setPanelCollapsed(false)}
              onSelect={(id) => {
                const found = savedCasts.find((item) => item.id === id);
                if (found) openSavedCast(found);
              }}
              onManage={() => {
                setPanelCollapsed(false);
                window.setTimeout(() => document.getElementById("zhouyi-saved")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
              }}
              onNew={startNewCast}
            />
          )}
          {!result ? <div className="zhouyi-empty-result"><span>䷀</span><h2>完成六爻后显示结果</h2><p>页面会列出本卦、动爻、变卦，以及附件中对应的卦图。</p></div> : <>
            <div className="zhouyi-result-title">
              <div>
                <span className="section-kicker">起卦结果</span>
                <h2>第 {result.primary.number} 卦 · {result.primary.fullName}</h2>
                <p>上卦 {result.primary.upper} · 下卦 {result.primary.lower}　{result.movingLines.length ? `动爻 ${result.movingLines.join("、")}` : "静卦"}</p>
                <div className="zhouyi-result-actions">
                  <button
                    type="button"
                    className="save-button"
                    onClick={() => void saveCast()}
                    disabled={chartsLoading}
                  >
                    {activeSavedId ? "已存 (更新) 💾" : "保存卦象 💾"}
                  </button>
                  <button
                    type="button"
                    className="chart-reset-btn"
                    onClick={startNewCast}
                    title="清空当前结果，重新起卦"
                  >
                    重新起卦
                  </button>
                  <button
                    type="button"
                    className="chart-cross-btn"
                    onClick={() => {
                      document.getElementById("zhouyi-chat")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    title="前往 AI 问卦"
                  >
                    继续问卦 ↓
                  </button>
                  {saveStatus && <span className="zhouyi-save-status">{saveStatus}</span>}
                </div>
              </div>
              <div className="zhouyi-figure-pair"><div><HexagramFigure result={result} /><small>本卦</small></div>{result.changed && <><span>→</span><div><HexagramFigure result={result} changed /><small>变卦</small></div></>}</div>
            </div>
            <div className="zhouyi-rule"><span>本次取用</span><p>{result.readingRule}</p></div>
            <div className={`zhouyi-image-grid ${result.changed ? "two" : ""}`}>
              <article><div className="zhouyi-image-head"><span>本卦图</span><strong>{result.primary.fullName}</strong></div><Image src={result.primary.image} alt={`${result.primary.fullName}卦图`} width={760} height={520} sizes="(max-width: 900px) 100vw, 55vw" unoptimized priority /><p>{result.primary.lesson || result.primary.scene}</p></article>
              {result.changed && <article><div className="zhouyi-image-head"><span>变卦图</span><strong>{result.changed.fullName}</strong></div><Image src={result.changed.image} alt={`${result.changed.fullName}卦图`} width={760} height={520} sizes="(max-width: 900px) 100vw, 38vw" unoptimized /><p>{result.changed.lesson || result.changed.scene}</p></article>}
            </div>
            <div className="zhouyi-reference-grid">
              <article><span>经典卦辞</span><h3>{result.primary.judgment}</h3><div>{result.movingLines.map((position) => <p key={position}><b>第{position}爻</b>{result.primary.lineTexts[position - 1]}</p>)}{result.movingLines.length === 6 && result.primary.specialLine && <p><b>用爻</b>{result.primary.specialLine}</p>}</div></article>
              <article><span>卦图提示</span><h3>{result.primary.lesson}</h3><p>{result.primary.scene}</p><ul>{result.primary.imageExplanation.slice(0, 4).map((item) => <li key={item}>{item}</li>)}</ul></article>
            </div>
          </>}
        </section>
      </section>

       <section className="zhouyi-question-section" id="zhouyi-chat">
        <div className="question-panel">
          <div className="question-tabs">
            <span>继续问卦</span>
            {CHAT_PRESETS.map((item) => (
              <button
                type="button"
                key={item.label}
                onClick={() => {
                  if (isFollowUpLocked) {
                    setChatNotice("普通用户每卦限提问 1 次。开通 VIP 会员解锁无限次追问动爻与应期。");
                    window.dispatchEvent(new CustomEvent("zhiwei:open-vip"));
                    return;
                  }
                  void sendChat(item.question);
                }}
                disabled={!result || chatLoading}
                className={isFollowUpLocked ? "preset-vip-locked" : ""}
                title={isFollowUpLocked ? "VIP 专享：解锁无限追问" : item.question}
              >
                <i>{item.mark}</i>
                {item.label}
                {isFollowUpLocked && <span className="preset-lock-badge">👑 VIP</span>}
              </button>
            ))}
            <small>
              {!result
                ? "请先完成起卦。"
                : isFollowUpLocked
                ? "普通用户每卦限提问 1 次；VIP 会员支持无限次深度追问动爻、变卦与应期。"
                : "AI 会读取本卦、动爻、变卦、经典卦爻辞、卦图提示与课程笔记摘要。"}
            </small>
          </div>
          <div className={`chat-card${chatMessages.length === 0 ? " is-empty" : ""}`}>
            <div className="chat-head">
              <div className="chat-head-title">
                <span className="answer-label">周易解卦</span>
                <div className="chat-head-heading">
                  <h3>问卦</h3>
                  <AiCompanionPet
                    context="zhouyi"
                    loading={chatLoading}
                    messageCount={chatMessages.length}
                    variant="compact"
                    onSuggestPrompt={!result || isFollowUpLocked ? undefined : (prompt) => { void sendChat(prompt); }}
                  />
                </div>
              </div>
              <ChatHeadControls
                chartType="zhouyi"
                activeThreadId={activeChatThreadId}
                disabled={chatLoading}
                isVip={isVip}
                analysisMode={analysisMode}
                onChangeAnalysisMode={(mode) => {
                  setAnalysisMode(mode);
                  setActiveChatThreadId(null);
                  setChatMessages([]);
                  setChatNotice("");
                  clearChatDraft("zhouyi");
                }}
                aiProfile={aiProfile}
                onChangeAiProfile={setAiProfile}
                onLoadHistory={(thread, messages) => loadConversation(thread.id, messages as ChatMessage[])}
                onNewChat={() => {
                  setActiveChatThreadId(null);
                  setChatMessages([]);
                  setChatNotice("");
                  clearChatDraft("zhouyi");
                }}
              />
            </div>
            <div className="chat-messages" aria-live="polite">
              {chatMessages.length === 0 ? (
                <div className="chat-empty">
                  <AiCompanionPet
                    context="zhouyi"
                    loading={chatLoading}
                    messageCount={chatMessages.length}
                    variant="empty"
                    onSuggestPrompt={!result || isFollowUpLocked ? undefined : (prompt) => { void sendChat(prompt); }}
                  />
                  <p>{result ? "可以围绕这次起卦提问。回答会把经典卦爻辞、卦图提示与课程笔记分开说明。" : "完成起卦后，可以在这里继续问具体问题。"}</p>
                  {result && <div className="local-preview"><span>当前卦象</span><p>{result.primary.fullName}{result.changed ? `之${result.changed.fullName}` : ""}；{result.readingRule}</p></div>}
                </div>
              ) : (
                chatMessages.map((message, index) => (
                  <article className={`chat-bubble ${message.role}`} key={`${message.role}-${index}`}>
                    <span>{message.role === "user" ? "你" : message.mode === "guard" ? "知微提示" : message.mode === "local" ? "本地规则" : "知微解读"}</span>
                    <div>
                      {message.role === "assistant" ? (
                        <>
                          <FormattedAiAnswer
                            value={message.content || (chatLoading && index === chatMessages.length - 1 ? "正在核对卦辞、动爻与卦图…" : "")}
                            chartType="zhouyi"
                            streaming={chatLoading && index === chatMessages.length - 1}
                          />
                          {message.content && !(chatLoading && index === chatMessages.length - 1) && (
                            <div className="chat-bubble-actions is-footer">
                              {message.mode !== "guard" && (
                                <SaveToTimelineButton
                                  category="zhouyi"
                                  question={chatMessages.slice(0, index).reverse().find((m) => m.role === "user")?.content ?? (question.trim() || "周易解卦")}
                                  answer={message.content}
                                  chartLabel={result ? `${result.primary.fullName}${result.changed ? `之${result.changed.fullName}` : ""}` : "周易起卦"}
                                />
                              )}
                              <CopyButton text={message.content} />
                            </div>
                          )}
                        </>
                      ) : message.content}
                      {message.role === "assistant" && message.cacheHit && <small className="chat-cache-badge">命中缓存 · 本次未调用模型</small>}
                      {message.role === "assistant" && message.mode === "ai" && message.content && !(chatLoading && index === chatMessages.length - 1) && (
                        <>
                          <AiAnswerDisclaimer />
                          {!isVip && analysisMode === "standard" && (
                            <div className="chat-deep-tip">
                              <span>💎 深度解读可调用专用模型交叉推演互卦错综与现实动向</span>
                              <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("zhiwei:open-vip"))}>升级 VIP ↗</button>
                            </div>
                          )}
                          {!isVip && (
                            <div className="chat-followup-vip-tip">
                              <div className="followup-tip-main">
                                <span>👑 <strong>普通用户每卦限提问 1 次</strong> · VIP 会员尊享无限次深度追问动爻变化、变卦吉凶与应期决策</span>
                              </div>
                              <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("zhiwei:open-vip"))}>
                                开通 VIP 开启追问 ↗
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </article>
                ))
              )}
              <div ref={chatEndRef} />
            </div>
            <div className="chat-composer-dock">
              {result && (
                <div className={`chat-context-bar${chatChartPeekOpen ? " is-open" : ""}`}>
                  <button
                    type="button"
                    className="chat-context-toggle"
                    onClick={() => setChatChartPeekOpen((open) => !open)}
                    aria-expanded={chatChartPeekOpen}
                  >
                    <span className="chat-context-summary">
                      <b>{result.primary.fullName}</b>
                      <em>{result.changed ? `变 ${result.changed.fullName} · 动爻 ${result.movingLines.join("、")}` : "静卦（无动爻）"}</em>
                    </span>
                    <span className="chat-context-action">{chatChartPeekOpen ? "收起 ▾" : "看卦 ▴"}</span>
                  </button>
                  {chatChartPeekOpen && (
                    <div className="chat-context-drawer">
                      <div className="chat-peek-detail">
                        <p><strong>本卦：{result.primary.fullName}{result.changed ? ` → 变卦：${result.changed.fullName}` : "（静卦）"}</strong></p>
                        {result.question && <p><b>所问：</b>{result.question}</p>}
                        <p><b>断卦主旨：</b>{result.readingRule}</p>
                      </div>
                      <div className="chat-peek-actions">
                        <button
                          type="button"
                          className="chat-peek-full-btn"
                          onClick={() => {
                            setChatChartPeekOpen(false);
                            document.getElementById("zhouyi-result")?.scrollIntoView({ behavior: "smooth", block: "start" });
                          }}
                        >
                          查看完整卦象 ↑
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="chat-quick-chips" aria-label="快捷问题">
                {CHAT_PRESETS.map((item) => (
                  <button
                    type="button"
                    key={`chip-${item.label}`}
                    onClick={() => {
                      if (isFollowUpLocked) {
                        setChatNotice("普通用户每卦限提问 1 次。开通 VIP 会员解锁无限次追问动爻与应期。");
                        window.dispatchEvent(new CustomEvent("zhiwei:open-vip"));
                        return;
                      }
                      void sendChat(item.question);
                    }}
                    disabled={!result || chatLoading}
                    className={isFollowUpLocked ? "preset-vip-locked" : ""}
                  >
                    <i>{item.mark}</i>{item.label}
                  </button>
                ))}
              </div>

              {isFollowUpLocked ? (
                <div className="chat-composer-vip-locked">
                  <div className="composer-lock-info">
                    <span className="composer-lock-crown">👑</span>
                    <div>
                      <strong>普通用户每卦限提问 1 次 · VIP 会员享无限次追问</strong>
                      <p>开通 VIP 会员（月卡 ¥6.9 / 永久 ¥66），解锁无限次追问动爻变化、变卦演进、吉凶应期，并享每日 100 次高阶解读与合盘特权。</p>
                    </div>
                  </div>
                  <div className="composer-lock-actions">
                    <button
                      type="button"
                      className="composer-vip-unlock-btn"
                      onClick={() => window.dispatchEvent(new CustomEvent("zhiwei:open-vip"))}
                    >
                      开通 VIP 开启追问 ↗
                    </button>
                  </div>
                </div>
              ) : (
                <div className="chat-composer">
                  <div className="chat-input-wrap">
                    <textarea
                      ref={chatInputRef}
                      value={chatInput}
                      onChange={(event) => {
                        const val = event.target.value;
                        const composing = isComposingRef.current || Boolean((event.nativeEvent as InputEvent | undefined)?.isComposing);
                        setChatInput(val);
                        resizeChatComposer(event.currentTarget, undefined, { composing });
                        try { window.sessionStorage.setItem("zhouyi_chat_input_draft", val); } catch {}
                      }}
                      onCompositionStart={() => { isComposingRef.current = true; }}
                      onCompositionEnd={(event) => {
                        isComposingRef.current = false;
                        const val = event.currentTarget.value;
                        setChatInput(val);
                        resizeChatComposer(event.currentTarget);
                        try { window.sessionStorage.setItem("zhouyi_chat_input_draft", val); } catch {}
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          if (isComposingRef.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
                          event.preventDefault();
                          void sendChat(chatInput);
                        }
                      }}
                      placeholder="问问动爻变化、趋势或当下选择…"
                      rows={1}
                      maxLength={500}
                      disabled={!result || chatLoading}
                      aria-label="输入周易问题"
                    />
                    {chatInput.length > 0 && <small>{Array.from(chatInput).length} / 500</small>}
                  </div>
                  {chatLoading ? (
                    <button type="button" className="chat-stop-btn" onClick={stopGenerating}>停止<span>⏹</span></button>
                  ) : (
                    <button type="button" onClick={() => void sendChat(chatInput)} disabled={!result || !chatInput.trim() || chatLoading}>发送<span>↗</span></button>
                  )}
                </div>
              )}
              <div className="chat-meta">
                <span>{chatNotice || (isFollowUpLocked ? "普通用户每卦限提问 1 次；VIP 会员支持无限次追问" : "AI 只接收本次卦象与问题")}</span>
                {!chatLoading && chatMessages[chatMessages.length - 1]?.mode === "local" && chatNotice.includes("可稍后重试") && (
                  <button type="button" onClick={() => void sendChat([...chatMessages].reverse().find((message) => message.role === "user")?.content ?? "")}>重试 AI</button>
                )}
                {chatMessages.length > 0 && (
                  <button type="button" onClick={() => { setChatMessages([]); setChatNotice(""); }} disabled={chatLoading}>清空对话</button>
                )}
              </div>
            </div>
            <p className="chat-disclaimer">传统文化研究与自我观察用途。健康、法律、投资及重要决定请结合事实与专业意见。</p>
          </div>
        </div>
      </section>

      <footer><div className="footer-brand"><span className="seal small">知</span><div><strong>知微</strong><small>周易起卦</small></div></div><p>卦图与课程笔记均来自用户提供的附件。经典卦爻辞、卦图解释与课程笔记会分层呈现，起卦结果不构成事实判断或专业建议。<strong className="footer-privacy">隐私说明：排盘计算在本地完成，不会自动上传您的生辰信息。</strong></p></footer>

      <MobileAiFloatButton targetId="zhouyi-chat" ariaLabel="智能解卦问答" title="向 AI 咨询当前卦象" />
    </main>
  );
}
