"use client";

import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createTextPacer, extractClientTextDelta, resizeChatComposer, scrollChatToBottom } from "../../lib/client/stream-text";
import { persistChatHistory, type ChatHistoryMessage } from "../../lib/client/chat-history";
import { buildChatFingerprint, clearChatDraft, loadChatDraft, saveChatDraft } from "../../lib/client/chat-memory";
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
import BaziPosterModal from "../components/BaziPosterModal";
import VipSynastryModal from "../components/VipSynastryModal";
import MobileAiFloatButton from "../components/MobileAiFloatButton";
import AiCompanionPet from "../components/AiCompanionPet";
import PanelCollapseBar from "../components/PanelCollapseBar";
import { saveSharedBirth, loadSharedBirth } from "../../lib/client/shared-birth";
import { CITY_LONGITUDES, findCityLongitude, formatLongitude } from "../../lib/city-longitude";
import {
  analyzeBaziSynastry,
  calculateBazi,
  serializeBaziForChat,
  serializeBaziSynastryForChat,
  type BaziChart,
  type BaziForm,
  type BaziSynastry,
} from "../../lib/bazi/calculate";

type ChatMessage = ChatHistoryMessage;
type SavedBaziForm = BaziForm & { synastry?: boolean; companion?: BaziForm };
type SavedBaziChart = { id: string; label: string; form: SavedBaziForm; createdAt: string; updatedAt: string };

const DEFAULT_FORM: BaziForm = {
  chartType: "bazi",
  name: "",
  calendar: "solar",
  year: "1990",
  month: "5",
  day: "20",
  hour: "14",
  minute: "0",
  gender: "男",
  isLeap: false,
  trueSolar: false,
  birthPlace: "",
  longitude: "120",
  dayDivide: "current",
};

const DEFAULT_COMPANION_FORM: BaziForm = {
  ...DEFAULT_FORM,
  name: "乙方八字",
  year: "1992",
  month: "8",
  day: "18",
  hour: "10",
  gender: "女",
};

const PRESETS = [
  { label: "判断命主信息", mark: "命", question: "请只根据四柱干支、十神结构、大运流年与调候格局，直接给出对命主核心特征的判断：包括外在气质与说话行事习惯、内在性格矛盾与心理驱动力、原生家庭与早年成长重心、适合的职业赛道与工作模式，以及近几年最容易有感的大运流年脉络与重要变动信号。直接按要点给清晰判断，不必反问核对。" },
  { label: "日主与月令", mark: "日", question: "请结合日主、月令和四柱根气，说明这个命局的基本结构。" },
  { label: "事业方式", mark: "业", question: "请从十神和四柱结构分析适合的工作方式、能力重点和需要注意的问题。" },
  { label: "财务特点", mark: "财", question: "请说明命局中的财星依据、资源取得方式和财务上需要注意的问题。" },
  { label: "感情相处", mark: "合", question: "请依据日支、财官和干支关系，分析感情中的相处方式，不要下婚姻成败结论。" },
  { label: "当前大运", mark: "运", question: "请结合当前大运和今年流年，说明现阶段的重点、机会和需要留意的地方。" },
  { label: "近三年", mark: "年", question: "请按大运背景分别说明今年起三年的主要变化方向，只写有盘面依据的内容。" },
];

function baziDraftFingerprint(form: BaziForm, year: number, hasSynastry: boolean) {
  return buildChatFingerprint({
    kind: "bazi",
    calendar: form.calendar,
    year: form.year,
    month: form.month,
    day: form.day,
    hour: form.hour,
    minute: form.minute,
    gender: form.gender,
    isLeap: form.isLeap,
    trueSolar: form.trueSolar,
    birthPlace: form.birthPlace,
    longitude: form.longitude,
    dayDivide: form.dayDivide,
    targetYear: year,
    hasSynastry,
  });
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

function localSummary(chart: BaziChart) {
  const strongest = [...chart.elements].sort((left, right) => right.value - left.value)[0];
  return `【先说结论】\n日主为${chart.dayMaster.yinYang}${chart.dayMaster.element}${chart.dayMaster.gan}，生于${chart.monthCommand.season}${chart.monthCommand.zhi}月。当前只能提供本地排盘摘要，完整判断还要结合月令、根气、透干与大运。\n\n【盘上依据】\n四柱：${chart.pillars.map((item) => `${item.gan}${item.zhi}`).join("　")}。\n字面与藏干权重中${strongest.name}相对较多；这不直接等于身强、喜神或忌神。\n${chart.relations.length ? `盘内关系：${chart.relations.slice(0, 4).join("；")}。` : "四柱之间未检出需要单列的合冲刑害。"}\n\n【不确定性】\n节气交界、晚子时和地方时口径可能改变部分柱位，边界时间应复核。`;
}

function localSynastrySummary(synastry: BaziSynastry) {
  const evidence = synastry.axes.map((axis) => `${axis.title}：${axis.left}；${axis.right}。${axis.evidence}。`).join("\n");
  const relations = synastry.crossRelations.length ? synastry.crossRelations.slice(0, 6).join("；") : "两张盘之间未检出直接天干五合或地支六合、冲、刑、害、破。";
  return `【先说结论】\n${synastry.highlights.join("\n")}\n\n【盘上依据】\n${evidence}\n交叉干支：${relations}\n\n【不确定性】\n${synastry.caveat}`;
}

export default function BaziPage() {
  const [form, setForm] = useState<BaziForm>(DEFAULT_FORM);
  const [targetYear, setTargetYear] = useState(new Date().getFullYear());
  const [chart, setChart] = useState<BaziChart>(() => calculateBazi(DEFAULT_FORM));
  const [showSynastry, setShowSynastry] = useState(false);
  const [companionForm, setCompanionForm] = useState<BaziForm>(DEFAULT_COMPANION_FORM);
  const [companionChart, setCompanionChart] = useState<BaziChart | null>(null);
  const [synastry, setSynastry] = useState<BaziSynastry | null>(null);
  const [synastryError, setSynastryError] = useState("");
  const [synastrySaveStatus, setSynastrySaveStatus] = useState("");
  const [activeSynastrySavedId, setActiveSynastrySavedId] = useState("");
  const [synastryFormCollapsed, setSynastryFormCollapsed] = useState(false);
  const [isVip, setIsVip] = useState(false);
  const [vipSynastryModalOpen, setVipSynastryModalOpen] = useState(false);
  const [chartDirty, setChartDirty] = useState(false);
  const [error, setError] = useState("");
  const [posterOpen, setPosterOpen] = useState(false);
  const [savedCharts, setSavedCharts] = useState<SavedBaziChart[]>([]);
  const [activeSavedId, setActiveSavedId] = useState("");
  const [chartsLoading, setChartsLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [activeChatThreadId, setActiveChatThreadId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatNotice, setChatNotice] = useState("");
  const [analysisMode, setAnalysisMode] = useState<"standard" | "deep">("standard");
  const [aiProfile, setAiProfile] = useState<AiProfileSelection>("auto");
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [chatChartPeekOpen, setChatChartPeekOpen] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isComposingRef = useRef(false);

  useEffect(() => {
    try {
      const draft = window.sessionStorage.getItem("bazi_chat_input_draft");
      if (draft && !chatInput) {
        setChatInput(draft);
      }
    } catch {}
  }, []);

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

  function fillCurrentTime() {
    const now = new Date();
    setForm((current) => ({
      ...current,
      calendar: "solar",
      isLeap: false,
      year: String(now.getFullYear()),
      month: String(now.getMonth() + 1),
      day: String(now.getDate()),
      hour: String(now.getHours()),
      minute: String(now.getMinutes()),
    }));
    setChartDirty(true);
    setSaveStatus("");
  }

  function stopGenerating() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setChatLoading(false);
      setChatNotice("已停止生成。");
    }
  }

  function updateForm<K extends keyof BaziForm>(key: K, value: BaziForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (key !== "name") setChartDirty(true);
    setSaveStatus("");
  }

  function updateCompanionForm<K extends keyof BaziForm>(key: K, value: BaziForm[K]) {
    setCompanionForm((current) => ({ ...current, [key]: value }));
    setSynastryError("");
  }

  function updateBirthPlace(value: string, companion = false) {
    const matched = findCityLongitude(value);
    if (companion) {
      setCompanionForm((current) => ({ ...current, birthPlace: value, ...(matched ? { longitude: String(matched.longitude) } : {}) }));
      setSynastryError("");
      return;
    }
    setForm((current) => ({ ...current, birthPlace: value, ...(matched ? { longitude: String(matched.longitude) } : {}) }));
    setChartDirty(true);
    setSaveStatus("");
  }

  function buildChart(nextForm = form, nextYear = targetYear, resetChat = true, collapseOnFinish = false) {
    try {
      const nextChart = calculateBazi(nextForm, nextYear);
      setChart(nextChart);
      setChartDirty(false);
      setError("");
      saveSharedBirth(nextForm);
      if (collapseOnFinish) {
        setPanelCollapsed(true);
      }
      if (resetChat) {
        setCompanionChart(null);
        setSynastry(null);
        const draft = loadChatDraft("bazi");
        if (draft && draft.fingerprint === baziDraftFingerprint(nextForm, nextYear, false) && draft.messages.length) {
          setActiveChatThreadId(draft.threadId);
          setChatMessages(draft.messages);
          setChatNotice("已恢复本机保存的对话；继续提问将使用当前八字。");
        } else {
          if (draft) clearChatDraft("bazi");
          setActiveChatThreadId(null);
          setChatMessages([]);
          setChatNotice("");
        }
      } else if (companionChart && synastry) {
        const nextCompanion = calculateBazi(companionForm, nextYear);
        setCompanionChart(nextCompanion);
        setSynastry(analyzeBaziSynastry(nextChart, nextCompanion));
      }
      return nextChart;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "排盘失败，请检查出生资料");
      return null;
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    buildChart(form, targetYear, true, true);
  }

  async function loadSavedCharts() {
    setChartsLoading(true);
    try {
      const response = await fetch("/api/charts?type=bazi", { cache: "no-store" });
      if (!response.ok) throw new Error("load failed");
      const payload = await response.json() as { charts?: SavedBaziChart[] };
      const list = payload.charts ?? [];
      setSavedCharts(list);
      const targetId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("chart") : null;
      if (targetId) {
        const found = list.find((item) => item.id === targetId);
        if (found) openSavedChart(found);
      }
    } catch {
      setSaveStatus("云端命盘库暂时不可用");
    } finally {
      setChartsLoading(false);
    }
  }

  useEffect(() => {
    const initialize = window.setTimeout(() => { void loadSavedCharts(); }, 0);
    return () => window.clearTimeout(initialize);
  }, []);

  useEffect(() => {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    if (params?.get("new") === "1") {
      const blank = { ...DEFAULT_FORM, name: "" };
      setForm(blank);
      setPanelCollapsed(false);
      buildChart(blank, targetYear, true, false);
      return;
    }
    if (!params?.get("chart")) {
      setPanelCollapsed(true);
    }

    const draft = loadChatDraft("bazi");
    if (draft && draft.messages.length) {
      if (draft.fingerprint === baziDraftFingerprint(form, targetYear, false)) {
        setActiveChatThreadId(draft.threadId);
        setChatMessages(draft.messages);
        setChatNotice("已恢复本机保存的对话；继续提问将使用当前八字。");
        return;
      }
      const extraForm = draft.extra?.form;
      const extraYear = draft.extra?.targetYear;
      if (extraForm && typeof extraYear === "number") {
        const restoredForm = { ...DEFAULT_FORM, ...(extraForm as Partial<BaziForm>), chartType: "bazi" as const };
        if (draft.fingerprint === baziDraftFingerprint(restoredForm, extraYear, false)) {
          setForm(restoredForm);
          setTargetYear(extraYear);
          try {
            setChart(calculateBazi(restoredForm, extraYear));
            setChartDirty(false);
          } catch {
            return;
          }
          setActiveChatThreadId(draft.threadId);
          setChatMessages(draft.messages);
          setChatNotice("已恢复本机保存的八字与对话。");
          return;
        }
      }
    }

    const shared = loadSharedBirth();
    if (shared && shared.year && shared.month && shared.day) {
      setForm((current) => {
        if (current.year === "1990" && current.month === "5" && current.day === "20" && current.name === "") {
          const next: BaziForm = {
            ...current,
            name: shared.name || current.name,
            calendar: shared.calendar || current.calendar,
            year: shared.year,
            month: shared.month,
            day: shared.day,
            hour: shared.hour || current.hour,
            minute: shared.minute || current.minute,
            gender: shared.gender || current.gender,
            isLeap: shared.isLeap ?? current.isLeap,
            trueSolar: shared.trueSolar ?? current.trueSolar,
            birthPlace: shared.birthPlace ?? current.birthPlace,
            longitude: shared.longitude ?? current.longitude,
            dayDivide: shared.dayDivide || current.dayDivide,
          };
          try {
            const nextChart = calculateBazi(next, targetYear);
            setChart(nextChart);
            setChartDirty(false);
          } catch {
            // ignore
          }
          return next;
        }
        return current;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  async function saveChart() {
    if (chartDirty) {
      setSaveStatus("出生资料已修改，请先重新排盘");
      return;
    }
    if (!buildChart(form, targetYear, false)) return;
    setChartsLoading(true);
    setSaveStatus("");
    const targetSingleId = activeSavedId && activeSavedId === activeSynastrySavedId ? undefined : (activeSavedId || undefined);
    try {
      const response = await fetch("/api/charts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: targetSingleId, label: form.name, form }),
      });
      const payload = await response.json() as { chart?: SavedBaziChart; error?: string };
      if (!response.ok || !payload.chart) throw new Error(payload.error || "保存失败");
      setActiveSavedId(payload.chart.id);
      setSavedCharts((current) => [payload.chart!, ...current.filter((item) => item.id !== payload.chart!.id)]);
      setSaveStatus("已保存");
    } catch (cause) {
      setSaveStatus(cause instanceof Error ? cause.message : "保存失败");
    } finally {
      setChartsLoading(false);
    }
  }

  async function saveSynastryChart() {
    if (!synastry || !companionChart) {
      setSynastrySaveStatus("请先生成合盘后再保存档案");
      return;
    }
    try {
      calculateBazi(form, targetYear);
      calculateBazi(companionForm, targetYear);
    } catch (cause) {
      setSynastrySaveStatus(cause instanceof Error ? cause.message : "请先检查双方出生资料");
      return;
    }
    setChartsLoading(true);
    setSynastrySaveStatus("正在保存合盘档案…");
    const synastryLabel = `${form.name || "甲方"} × ${companionForm.name || "乙方"}`;
    const payloadForm: SavedBaziForm = {
      ...form,
      chartType: "bazi",
      synastry: true,
      companion: { ...companionForm, chartType: "bazi" },
    };
    try {
      const response = await fetch("/api/charts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: activeSynastrySavedId || undefined, label: synastryLabel, form: payloadForm }),
      });
      const payload = await response.json() as { chart?: SavedBaziChart; error?: string };
      if (!response.ok || !payload.chart) throw new Error(payload.error || "保存合盘失败");
      setActiveSavedId(payload.chart.id);
      setActiveSynastrySavedId(payload.chart.id);
      setSavedCharts((current) => [payload.chart!, ...current.filter((item) => item.id !== payload.chart!.id)]);
      setSynastrySaveStatus(activeSynastrySavedId ? "合盘档案已更新" : "合盘档案已保存");
      window.setTimeout(() => setSynastrySaveStatus(""), 2800);
    } catch (cause) {
      setSynastrySaveStatus(cause instanceof Error ? cause.message : "保存失败");
    } finally {
      setChartsLoading(false);
    }
  }

  function openSavedChart(item: SavedBaziChart) {
    if (item.form.synastry && item.form.companion) {
      const { synastry: _synastry, companion, ...primaryRaw } = item.form;
      void _synastry;
      const nextPrimary: BaziForm = { ...DEFAULT_FORM, ...primaryRaw, chartType: "bazi" };
      const nextCompanion: BaziForm = { ...DEFAULT_COMPANION_FORM, ...companion, chartType: "bazi" };
      setForm(nextPrimary);
      setCompanionForm(nextCompanion);
      setActiveSavedId(item.id);
      setActiveSynastrySavedId(item.id);
      setShowSynastry(true);
      setSynastryError("");
      setSynastrySaveStatus("");
      setSaveStatus(`已打开合盘「${item.label}」`);
      try {
        const primaryChart = calculateBazi(nextPrimary, targetYear);
        const compChart = calculateBazi(nextCompanion, targetYear);
        setChart(primaryChart);
        setCompanionChart(compChart);
        setSynastry(analyzeBaziSynastry(primaryChart, compChart));
        setSynastryFormCollapsed(true);
        setChartDirty(false);
        setError("");
        setPanelCollapsed(true);
        setActiveChatThreadId(null);
        setChatMessages([]);
        setChatNotice("");
        window.setTimeout(() => document.getElementById("bazi-synastry-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      } catch (cause) {
        setSynastryError(cause instanceof Error ? cause.message : "合盘档案无法打开");
      }
      return;
    }

    const next = { ...DEFAULT_FORM, ...item.form, chartType: "bazi" as const, name: item.label };
    setForm(next);
    setActiveSavedId(item.id);
    setActiveSynastrySavedId("");
    setSynastrySaveStatus("");
    setSaveStatus("已打开保存的八字");
    buildChart(next, targetYear, true, true);
    document.getElementById("bazi-chart")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function deleteSavedChart(item: SavedBaziChart) {
    if (!window.confirm(`确定删除「${item.label}」吗？删除后无法恢复。`)) return;
    setChartsLoading(true);
    try {
      const response = await fetch(`/api/charts/${item.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("delete failed");
      setSavedCharts((current) => current.filter((entry) => entry.id !== item.id));
      if (activeSavedId === item.id) setActiveSavedId("");
      if (activeSynastrySavedId === item.id) setActiveSynastrySavedId("");
    } catch {
      setSaveStatus("暂时无法删除");
    } finally {
      setChartsLoading(false);
    }
  }

  function startNewChart() {
    const next = { ...DEFAULT_FORM, name: "" };
    setForm(next);
    clearChatDraft("bazi");
    setPanelCollapsed(false);
    buildChart(next, targetYear, true, false);
    setActiveSavedId("");
    setActiveSynastrySavedId("");
    setSynastrySaveStatus("");
    setSaveStatus("已新建空白八字");
    setCompanionChart(null);
    setSynastry(null);
    setChatMessages([]);
    setChatNotice("");
  }

  async function clearSavedCharts() {
    if (!savedCharts.length || !window.confirm("确定清空已保存的全部八字吗？此操作无法恢复。")) return;
    setChartsLoading(true);
    try {
      const response = await fetch("/api/charts?type=bazi", { method: "DELETE" });
      if (!response.ok) throw new Error("clear failed");
      setSavedCharts([]);
      setActiveSavedId("");
      setActiveSynastrySavedId("");
      setSaveStatus("已清空八字命盘");
    } catch {
      setSaveStatus("暂时无法清空");
    } finally {
      setChartsLoading(false);
    }
  }

  function changeTargetYear(value: string) {
    const year = Number(value);
    setTargetYear(year);
    if (Number.isInteger(year) && year >= 1900 && year <= 2150) {
      try {
        const nextChart = calculateBazi(form, year);
        setChart(nextChart);
        if (companionChart && synastry) {
          const nextCompanion = calculateBazi(companionForm, year);
          setCompanionChart(nextCompanion);
          setSynastry(analyzeBaziSynastry(nextChart, nextCompanion));
        }
        setActiveChatThreadId(null);
        setChatMessages([]);
        setChatNotice("");
        clearChatDraft("bazi");
      } catch { /* keep current chart while the input is incomplete */ }
    }
  }

  function buildSynastry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isVip) {
      setVipSynastryModalOpen(true);
      return;
    }
    try {
      const nextPrimary = calculateBazi(form, targetYear);
      const nextCompanion = calculateBazi(companionForm, targetYear);
      setChart(nextPrimary);
      setCompanionChart(nextCompanion);
      setSynastry(analyzeBaziSynastry(nextPrimary, nextCompanion));
      setSynastryFormCollapsed(true);
      setSynastryError("");
      setActiveChatThreadId(null);
      setChatMessages([]);
      setChatNotice("");
      clearChatDraft("bazi");
      window.setTimeout(() => document.getElementById("bazi-synastry-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    } catch (cause) {
      setSynastryError(cause instanceof Error ? cause.message : "合盘失败，请检查乙方出生资料");
    }
  }

  async function persistConversation(messages: ChatMessage[], title: string) {
    const threadId = activeChatThreadId;
    const fingerprint = baziDraftFingerprint(form, targetYear, Boolean(companionChart && synastry));
    const extra = { form, targetYear };
    saveChatDraft({ scope: "bazi", fingerprint, threadId, messages, extra });
    try {
      const payload = await persistChatHistory({ chartType: "bazi", threadId, title, messages });
      if (payload.thread?.id) {
        setActiveChatThreadId(payload.thread.id);
        saveChatDraft({ scope: "bazi", fingerprint, threadId: payload.thread.id, messages, extra });
      }
    } catch {
      setChatNotice((current) => current ? `${current}；历史记录保存失败` : "历史记录保存失败，请稍后重试。");
    }
  }

  function loadConversation(threadId: string, title: string, messages: ChatMessage[]) {
    setActiveChatThreadId(threadId);
    setChatMessages(messages);
    saveChatDraft({
      scope: "bazi",
      fingerprint: baziDraftFingerprint(form, targetYear, Boolean(companionChart && synastry)),
      threadId,
      messages,
      extra: { form, targetYear },
    });
    setChatNotice("已载入历史对话；继续提问将使用当前八字。");
  }

  async function sendChat(rawQuestion: string) {
    const question = rawQuestion.trim();
    if (!question || chatLoading) return;
    const safety = checkChatSafety(question);
    if (!safety.allowed) {
      setChatInput("");
      try { window.sessionStorage.removeItem("bazi_chat_input_draft"); } catch {}
      setChatMessages((current) => [
        ...current,
        { role: "user", content: question, mode: "guard" },
        { role: "assistant", content: safety.message, mode: "guard" },
      ]);
      setChatNotice(safety.notice);
      return;
    }
    const userMessage: ChatMessage = { role: "user", content: question };
    const history = [...chatMessages, userMessage].filter((message) => message.content.trim() && message.mode !== "guard").map(({ role, content }) => ({ role, content }));
    setChatInput("");
    try { window.sessionStorage.removeItem("bazi_chat_input_draft"); } catch {}
    setChatNotice(analysisMode === "deep" ? "正在进行深度核对，回答会比普通解读稍慢…" : "正在整理四柱依据并连接 AI，请稍候…");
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
    const slowTimer = window.setTimeout(() => setChatNotice(analysisMode === "deep" ? "正在交叉核对命局、大运与知识条目，请继续等待。" : "模型响应较慢，仍在等待，请不要重复提交。"), analysisMode === "deep" ? 14000 : 9000);
    const clientTimeoutSeconds = analysisMode === "deep" ? 130 : 80;
    const timeoutTimer = window.setTimeout(() => controller.abort(), clientTimeoutSeconds * 1000);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: history,
          chart: companionChart && synastry
            ? serializeBaziSynastryForChat(chart, companionChart, synastry)
            : serializeBaziForChat(chart),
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
      setChatMessages((current) => current.map((message, index) => index === current.length - 1 ? { ...message, cacheHit } : message));
      setChatNotice(cacheHit ? `已复用相同八字与问题的已有${analysisMode === "deep" ? "深度" : ""}解读，本次未调用模型` : analysisMode === "deep" ? `深度解读已完成（${depthSource === "dedicated" ? "专用深度模型" : "当前稳定模型"}）` : `本次由当前 AI 配置结合${synastry ? "两张八字" : "八字排盘"}与本地知识条目生成`);
      await persistConversation([
        ...chatMessages.filter((message) => message.content.trim()),
        userMessage,
        { role: "assistant", content: answer, mode: "ai", cacheHit },
      ], question);
    } catch (cause) {
      pacer.cancel();
      if (cause instanceof Error && cause.name === "AccountRequired") {
        setChatMessages((current) => {
          const updated = [...current];
          updated[updated.length - 1] = { role: "assistant", content: cause.message, mode: "ai" };
          return updated;
        });
        setChatNotice("登录后可继续问答，并同步已保存的八字");
        return;
      }
      if (cause instanceof Error && cause.name === "VipRequired") {
        setChatMessages((current) => {
          const updated = [...current];
          updated[updated.length - 1] = { role: "assistant", content: cause.message, mode: "ai" };
          return updated;
        });
        setChatNotice("深度解读为 VIP 专属功能，登录后请联系管理员开通");
        return;
      }
      if (cause instanceof Error && cause.name === "RestrictedTopic") {
        setChatMessages((current) => {
          const updated = [...current];
          updated[updated.length - 1] = { role: "assistant", content: cause.message, mode: "guard" };
          return updated;
        });
        setChatNotice((cause as Error & { notice?: string }).notice || "涉及寿命、生死预测的问题不支持解答，本次未消耗额度。");
        return;
      }
      if (cause instanceof Error && cause.name === "QuotaExceeded") {
        setChatMessages((current) => {
          const updated = [...current];
          updated[updated.length - 1] = { role: "assistant", content: cause.message, mode: "ai" };
          return updated;
        });
        setChatNotice("今日解读次数已用完，明天恢复");
        return;
      }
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
      const fallback = synastry ? localSynastrySummary(synastry) : localSummary(chart);
      setChatMessages((current) => {
        const updated = [...current];
        updated[updated.length - 1] = { role: "assistant", content: fallback, mode: "local" };
        return updated;
      });
      await persistConversation([
        ...chatMessages.filter((message) => message.content.trim()),
        userMessage,
        { role: "assistant", content: fallback, mode: "local" },
      ], question);
      const failedByApi = cause instanceof Error && cause.message !== "AI unavailable" && cause.message !== "Empty answer";
      setChatNotice(failedByTimeout
        ? `等待超过 ${clientTimeoutSeconds} 秒，已显示本地${synastry ? "合盘" : "排盘"}摘要；可稍后重试。`
        : failedByApi
          ? `${cause.message} 已显示本地${synastry ? "合盘" : "排盘"}摘要；可稍后重试。`
          : `AI 暂时不可用，已显示本地${synastry ? "合盘" : "排盘"}摘要；可稍后重试。`);
    } finally {
      window.clearTimeout(slowTimer);
      window.clearTimeout(timeoutTimer);
      abortControllerRef.current = null;
      setChatLoading(false);
    }
  }

  return (
    <main className="app-shell bazi-shell">
      <header className="site-header">
        <Link className="brand" href="/" aria-label="知微首页"><span className="seal">知</span><span><strong>知微</strong></span></Link>
        <div className="header-actions"><div className="header-product-nav" aria-label="命理工具与全站导航"><Link className="header-mode-link" href="/">紫微</Link><Link className="header-mode-link active" href="/bazi" aria-current="page">八字</Link><Link className="header-mode-link" href="/zhouyi">周易</Link><button type="button" className={`header-synastry-button${showSynastry ? " active" : ""}`} onClick={() => { if (!isVip) { setVipSynastryModalOpen(true); return; } setShowSynastry((current) => { const next = !current; if (next) window.setTimeout(() => document.getElementById("bazi-synastry")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0); return next; }); }} aria-expanded={showSynastry} aria-controls="bazi-synastry" title="双人八字合盘（VIP 专享）">合盘</button><i className="header-nav-divider" aria-hidden="true" /><Link className="header-mode-link header-desktop-nav-link" href="/chemistry">合契</Link><Link className="header-mode-link header-desktop-nav-link" href="/cases">档案</Link><Link className="header-mode-link header-desktop-nav-link" href="/academy">学堂</Link><Link className="header-mode-link header-desktop-nav-link" href="/play">雅趣</Link><Link className="header-mode-link header-desktop-nav-link" href="/vip">会员</Link></div><VipFeatureStrip /><div className="header-tools"><ThemeToggle /><AnnouncementPanel /><FeedbackPanel /><AccountPanel /></div></div>
       </header>

       <nav className="mobile-section-nav" aria-label="本页快捷导航">
         <a href="#bazi-chart">四柱</a>
         <a href="#bazi-elements">五行</a>
         <a href="#bazi-luck">大运</a>
         <a href="#bazi-chat">问盘</a>
        <Link href="/chemistry">合契</Link>
        <Link href="/cases?tab=timeline">手账</Link>
         <Link href="/cases">档案</Link>
         <Link href="/academy">学堂</Link>
         <Link href="/play">雅趣</Link>
         <Link href="/vip">会员</Link>
       </nav>

       <section className={`bazi-workspace ${panelCollapsed ? "is-panel-collapsed" : ""}`} id="top">
        <aside className="birth-panel bazi-birth-panel">
          <div className="birth-panel-head">
            <div>
              <span className="eyebrow"><span>八字</span>四柱排盘</span>
              <h1>八字排盘</h1>
            </div>
            <button
              type="button"
              className="panel-collapse-btn"
              onClick={() => setPanelCollapsed(true)}
              title="收起左侧排盘栏，专注看盘与问盘"
            >
              收起 ←
            </button>
          </div>
          <p className="intro">输入出生时间，先核对四柱、十神和大运，再继续问具体问题。</p>
          <form onSubmit={handleSubmit}>
            <label className="field full-field"><span>命盘称呼 <em>选填</em></span><input value={form.name} onChange={(event) => updateForm("name", event.target.value)} placeholder="例如：我的八字" /></label>
            <div className="calendar-row">
              <div className="segmented" aria-label="历法选择"><button type="button" className={form.calendar === "solar" ? "active" : ""} onClick={() => updateForm("calendar", "solar")}>公历</button><button type="button" className={form.calendar === "lunar" ? "active" : ""} onClick={() => updateForm("calendar", "lunar")}>农历</button></div>
              <button type="button" className="now-btn" onClick={fillCurrentTime} title="一键填入当前时间">此刻时间</button>
            </div>
            <fieldset className="date-fieldset"><legend>{form.calendar === "solar" ? "公历出生日期" : "农历出生日期"}</legend><label><input inputMode="numeric" value={form.year} onChange={(event) => updateForm("year", event.target.value)} aria-label="出生年份" /><span>年</span></label><label><input inputMode="numeric" value={form.month} onChange={(event) => updateForm("month", event.target.value)} aria-label="出生月份" /><span>月</span></label><label><input inputMode="numeric" value={form.day} onChange={(event) => updateForm("day", event.target.value)} aria-label="出生日期" /><span>日</span></label></fieldset>
            {form.calendar === "lunar" && <label className="check-row"><input type="checkbox" checked={form.isLeap} onChange={(event) => updateForm("isLeap", event.target.checked)} /><span>这是闰月</span></label>}
            <div className="two-fields"><label className="field"><span>出生时</span><input type="number" min="0" max="23" value={form.hour} onChange={(event) => updateForm("hour", event.target.value)} /></label><label className="field"><span>分钟</span><input type="number" min="0" max="59" value={form.minute} onChange={(event) => updateForm("minute", event.target.value)} /></label></div>
            <div className={`true-solar-panel ${form.trueSolar ? "active" : ""}`}><label className="check-row true-solar-toggle"><input type="checkbox" checked={form.trueSolar} onChange={(event) => updateForm("trueSolar", event.target.checked)} /><span><b>出生地真太阳时校正</b><small>按出生地经度修正出生时间</small></span></label>{form.trueSolar && <div className="true-solar-fields"><label className="field"><span>出生地 <em>选城市自动带入经度</em></span><input list="city-longitude-options" value={form.birthPlace} onChange={(event) => updateBirthPlace(event.target.value)} placeholder="例如：成都" /></label><label className="field longitude"><span>出生地经度（东经）</span><input type="number" step="0.01" min="73" max="135" value={form.longitude} onChange={(event) => updateForm("longitude", event.target.value)} /><small>经度时差 + 当日均时差，约修正到分钟</small></label><small className="true-solar-help">选择城市会自动填写中心经度；其他地区可手动填写。</small></div>}</div>
            <div className="gender-row"><span>性别</span><div className="segmented compact"><button type="button" className={form.gender === "男" ? "active" : ""} onClick={() => updateForm("gender", "男")}>男</button><button type="button" className={form.gender === "女" ? "active" : ""} onClick={() => updateForm("gender", "女")}>女</button></div></div>
            <details className="advanced"><summary>排盘口径 <span>高级</span></summary><div className="advanced-body"><label className="select-field"><span>晚子时日柱</span><select value={form.dayDivide} onChange={(event) => updateForm("dayDivide", event.target.value as BaziForm["dayDivide"])}><option value="current">计入当日</option><option value="forward">计入次日</option></select></label></div></details>
             {error && <p className="error-message" aria-live="polite">{error}</p>}
             {chartDirty && <p className="form-dirty-note" role="status">出生资料已修改，点击“重新排盘”后才会应用。</p>}
            <div className="form-actions"><button className="primary-button" type="submit">重新排盘 <span>→</span></button><button className="save-button" type="button" onClick={() => void saveChart()} disabled={chartsLoading}>保存八字</button></div>
            <p className="privacy-note"><i>✓</i> AI 问答不发送命盘称呼。{saveStatus && <strong>{saveStatus}</strong>}</p>
          </form>

          <section className="saved-library" id="bazi-saved" aria-label="我的八字">
            <div className="saved-library-head"><div><span>我的八字</span><strong>{savedCharts.length}</strong></div><div className="saved-actions"><button type="button" onClick={startNewChart}>＋ 新建</button><button type="button" onClick={() => void clearSavedCharts()} disabled={!savedCharts.length}>清空</button></div></div>
            {chartsLoading && savedCharts.length === 0 ? <p className="saved-empty">正在读取…</p> : savedCharts.length === 0 ? <p className="saved-empty">还没有保存的八字。</p> : <div className="saved-list">{savedCharts.map((item) => <article className={activeSavedId === item.id ? "active" : ""} key={item.id}><button type="button" className="saved-open" onClick={() => openSavedChart(item)}><span>{item.form.synastry && <em className="saved-synastry-tag">合盘</em>}{item.label}</span><small>{item.form.synastry && item.form.companion ? `八字合盘 · ${item.form.year}.${item.form.month}.${item.form.day} × ${item.form.companion.year}.${item.form.companion.month}.${item.form.companion.day}` : `${item.form.year}.${item.form.month}.${item.form.day} · ${item.form.gender}`}</small></button><button type="button" className="saved-delete" onClick={() => void deleteSavedChart(item)} aria-label={`删除${item.label}`}>×</button></article>)}</div>}
            <p>登录后可在其他设备同步；未登录时仍保存在当前浏览器。</p>
          </section>
        </aside>

        <section className="bazi-stage" id="bazi-chart">
          {panelCollapsed && (
            <PanelCollapseBar
              kicker="当前八字"
              title={form.name || "未命名八字"}
              summary={`${chart.dayMaster.gan}${chart.dayMaster.element}日主 · ${chart.monthCommand.zhi}月 · ${form.gender}`}
              editLabel="编辑资料 / 排盘"
              switchLabel="切换八字"
              items={savedCharts.map((item) => ({
                id: item.id,
                label: item.form.synastry ? `[合盘] ${item.label}` : item.label,
                meta: item.form.synastry && item.form.companion
                  ? `八字合盘 · ${item.form.year}.${item.form.month}.${item.form.day} × ${item.form.companion.year}.${item.form.companion.month}.${item.form.companion.day}`
                  : `${item.form.calendar === "solar" ? "公历" : "农历"} · ${item.form.year}.${item.form.month}.${item.form.day} · ${item.form.gender}`,
              }))}
              activeId={activeSavedId}
              onExpand={() => setPanelCollapsed(false)}
              onSelect={(id) => {
                const found = savedCharts.find((item) => item.id === id);
                if (found) openSavedChart(found);
              }}
              onManage={() => {
                setPanelCollapsed(false);
                window.setTimeout(() => document.getElementById("bazi-saved")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
              }}
              onNew={startNewChart}
            />
          )}
          <div className="chart-toolbar">
            <div>
              <span className="section-kicker">四柱命盘</span>
              <h2>{form.name || "我的八字"}<small>{chart.solarDate} · {form.gender}</small></h2>
            </div>
            <div className="chart-toolbar-actions">
              <div className="bazi-badges">
                <span>日主 · {chart.dayMaster.gan}{chart.dayMaster.element}</span>
                <span>月令 · {chart.monthCommand.zhi}</span>
                <span>{chart.luck.direction}</span>
              </div>
              <button
                type="button"
                className="chart-reset-btn"
                onClick={startNewChart}
                title="清空当前八字信息，新建空白盘"
              >
                清空
              </button>
              <button
                type="button"
                className="chart-export-btn"
                onClick={() => setPosterOpen(true)}
                title="生成并导出高清八字海报长图"
              >
                导出海报 📷
              </button>
              <Link
                href="/"
                className="chart-cross-btn"
                onClick={() => saveSharedBirth(form)}
                title="使用当前生辰查看紫微排盘"
              >
                看紫微 ↗
              </Link>
            </div>
          </div>
          <div className="bazi-calendar-line"><span>标准时间 {chart.localDate}</span><span>校正后 {chart.solarDate}</span><span>农历 {chart.lunarDate}</span><span>{chart.correctedTime}</span></div>
          <p className="bazi-scroll-hint" id="bazi-pillars-hint">四柱内容可左右滑动查看</p>
          <div className="bazi-pillars-scroll" tabIndex={0} aria-label="八字四柱，可左右滑动查看" aria-describedby="bazi-pillars-hint"><div className="bazi-pillars" aria-label="八字四柱">{chart.pillars.map((pillar) => <article className={pillar.key === "day" ? "day-master" : ""} key={pillar.key}><div className="bazi-pillar-head"><span>{pillar.label}</span><b>{pillar.tenGod}</b></div><div className="bazi-characters"><strong data-element={pillar.ganElement}>{pillar.gan}</strong><strong data-element={pillar.zhiElement}>{pillar.zhi}</strong></div><div className="bazi-hidden"><span>藏干</span>{pillar.hiddenStems.map((stem, index) => <p key={`${stem}-${index}`}><b data-element={pillar.hiddenElements[index]}>{stem}</b><em>{pillar.hiddenTenGods[index]}</em></p>)}</div><dl><div><dt>纳音</dt><dd>{pillar.naYin}</dd></div><div><dt>长生</dt><dd>{pillar.growthStage}</dd></div><div><dt>空亡</dt><dd>{pillar.xunKong}</dd></div></dl></article>)}</div></div>

          <div className="bazi-detail-grid" id="bazi-elements">
            <article className="bazi-element-card"><div className="bazi-card-title"><span>五行结构</span><small>字面与藏干权重，不等同旺衰</small></div><div className="element-bars">{chart.elements.map((item) => <div key={item.name}><span>{item.name}</span><i><b data-element={item.name} style={{ width: `${item.percent}%` }} /></i><strong>{item.percent}%</strong></div>)}</div></article>
            <article className="bazi-relation-card"><div className="bazi-card-title"><span>干支关系</span><small>只列成立的组合</small></div>{chart.relations.length ? <ul>{chart.relations.map((item) => <li key={item}>{item}</li>)}</ul> : <p>四柱之间未检出需要单列的合冲刑害。具体作用仍要结合月令和全局判断。</p>}</article>
          </div>

          <section className="bazi-luck" id="bazi-luck"><div className="bazi-luck-head"><div><span className="section-kicker">大运</span><h3>{chart.luck.startText}</h3><small>{chart.luck.direction} · 交运日期约 {chart.luck.startDate}</small></div><label><span>查看流年</span><input type="number" min="1900" max="2150" value={targetYear} onChange={(event) => changeTargetYear(event.target.value)} /></label></div><p className="bazi-scroll-hint bazi-luck-scroll-hint" id="bazi-luck-hint">大运列表可左右滑动查看全部</p><div className="bazi-luck-scroll" tabIndex={0} aria-label="大运列表，可左右滑动查看全部" aria-describedby="bazi-luck-hint"><div className="bazi-luck-list">{chart.luck.items.map((item) => <article className={chart.targetYear.activeLuck?.ganZhi === item.ganZhi ? "active" : ""} key={`${item.ganZhi}-${item.startYear}`}><span>{item.startAge}–{item.endAge}岁</span><strong>{item.ganZhi}</strong><small>{item.startYear}–{item.endYear}</small></article>)}</div></div><div className="bazi-year-card"><span>{chart.targetYear.year} · 流年</span><strong>{chart.targetYear.ganZhi}</strong><p>所在大运：{chart.targetYear.activeLuck?.ganZhi ?? "未进入所列大运"}</p><div>{chart.targetYear.relations.length ? chart.targetYear.relations.map((item) => <b key={item}>{item}</b>) : <b>与原局未检出需单列的合冲刑害</b>}</div></div></section>
        </section>
      </section>

      {showSynastry && <section className={`synastry-section bazi-synastry-section${synastryFormCollapsed && synastry && companionChart ? " is-form-collapsed" : ""}`} id="bazi-synastry">
        <button type="button" className="synastry-close" onClick={() => setShowSynastry(false)} aria-label="收起合盘">收起</button>
        <div className="synastry-heading">
          <span className="section-kicker">八字合盘</span>
          <h2>{synastryFormCollapsed && synastry ? "合盘结果" : "加入乙方八字"}</h2>
          {!(synastryFormCollapsed && synastry && companionChart) && (
            <>
              <p>分别核对两人的日主、月令、日支和大运，再看跨盘干支关系。结果会直接进入下方同一个 AI 问盘，也可保存为合盘档案。</p>
              <div className="synastry-head-tools">
                {synastry && companionChart && (
                  <button type="button" className="synastry-copy-basis" onClick={() => setSynastryFormCollapsed(true)}>折叠排盘 ▴</button>
                )}
                {savedCharts.some((item) => !item.form.synastry) && (
                  <select
                    className="synastry-pick-select"
                    aria-label="从档案填入乙方"
                    defaultValue=""
                    onChange={(event) => {
                      const picked = savedCharts.find((item) => item.id === event.target.value);
                      if (!picked) return;
                      const { synastry: _s, companion: _c, ...singleRaw } = picked.form;
                      void _s;
                      void _c;
                      setCompanionForm({ ...DEFAULT_COMPANION_FORM, ...singleRaw, chartType: "bazi", name: picked.label });
                      setCompanionChart(null);
                      setSynastry(null);
                      setActiveSynastrySavedId("");
                      setSynastryError("");
                      event.target.value = "";
                    }}
                  >
                    <option value="">从档案填入乙方…</option>
                    {savedCharts.filter((item) => !item.form.synastry).map((item) => (
                      <option value={item.id} key={item.id}>{item.label}（{item.form.year}.{item.form.month}.{item.form.day}）</option>
                    ))}
                  </select>
                )}
                <button type="button" className="synastry-copy-basis" onClick={() => setCompanionForm((current) => ({ ...current, dayDivide: form.dayDivide, trueSolar: form.trueSolar, birthPlace: form.birthPlace, longitude: form.longitude }))}>沿用甲方排盘口径</button>
              </div>
            </>
          )}
        </div>
        {synastryFormCollapsed && synastry && companionChart ? (
          <div className="synastry-collapsed-bar">
            <div>
              <span>合盘排盘已折叠</span>
              <strong>{form.name || "甲方"} × {companionForm.name || "乙方"}（{companionForm.year}.{companionForm.month}.{companionForm.day} · {companionForm.gender}）</strong>
            </div>
            <button type="button" onClick={() => setSynastryFormCollapsed(false)}>展开修改资料 ▾</button>
          </div>
        ) : (
        <form className="synastry-card" onSubmit={buildSynastry}>
          <label className="field full-field"><span>乙方称呼 <em>选填</em></span><input value={companionForm.name} onChange={(event) => updateCompanionForm("name", event.target.value)} placeholder="例如：对方八字" /></label>
          <div className="segmented" aria-label="乙方历法选择"><button type="button" className={companionForm.calendar === "solar" ? "active" : ""} onClick={() => updateCompanionForm("calendar", "solar")}>公历</button><button type="button" className={companionForm.calendar === "lunar" ? "active" : ""} onClick={() => updateCompanionForm("calendar", "lunar")}>农历</button></div>
          <fieldset className="date-fieldset"><legend>{companionForm.calendar === "solar" ? "乙方公历出生日期" : "乙方农历出生日期"}</legend><label><input inputMode="numeric" value={companionForm.year} onChange={(event) => updateCompanionForm("year", event.target.value)} aria-label="乙方出生年份" /><span>年</span></label><label><input inputMode="numeric" value={companionForm.month} onChange={(event) => updateCompanionForm("month", event.target.value)} aria-label="乙方出生月份" /><span>月</span></label><label><input inputMode="numeric" value={companionForm.day} onChange={(event) => updateCompanionForm("day", event.target.value)} aria-label="乙方出生日期" /><span>日</span></label></fieldset>
          {companionForm.calendar === "lunar" && <label className="check-row"><input type="checkbox" checked={companionForm.isLeap} onChange={(event) => updateCompanionForm("isLeap", event.target.checked)} /><span>这是闰月</span></label>}
          <div className="two-fields"><label className="field"><span>出生时</span><input type="number" min="0" max="23" value={companionForm.hour} onChange={(event) => updateCompanionForm("hour", event.target.value)} /></label><label className="field"><span>分钟</span><input type="number" min="0" max="59" value={companionForm.minute} onChange={(event) => updateCompanionForm("minute", event.target.value)} /></label></div>
          <div className={`true-solar-panel ${companionForm.trueSolar ? "active" : ""}`}><label className="check-row true-solar-toggle"><input type="checkbox" checked={companionForm.trueSolar} onChange={(event) => updateCompanionForm("trueSolar", event.target.checked)} /><span><b>出生地真太阳时校正</b><small>按乙方出生地经度修正出生时间</small></span></label>{companionForm.trueSolar && <div className="true-solar-fields"><label className="field"><span>出生地 <em>选城市自动带入经度</em></span><input list="city-longitude-options" value={companionForm.birthPlace} onChange={(event) => updateBirthPlace(event.target.value, true)} placeholder="例如：成都" /></label><label className="field longitude"><span>出生地经度（东经）</span><input type="number" step="0.01" min="73" max="135" value={companionForm.longitude} onChange={(event) => updateCompanionForm("longitude", event.target.value)} /><small>经度时差 + 当日均时差，约修正到分钟</small></label><small className="true-solar-help">选择城市会自动填写中心经度；时辰交界仍建议复核。</small></div>}</div>
          <div className="gender-row"><span>性别</span><div className="segmented compact"><button type="button" className={companionForm.gender === "男" ? "active" : ""} onClick={() => updateCompanionForm("gender", "男")}>男</button><button type="button" className={companionForm.gender === "女" ? "active" : ""} onClick={() => updateCompanionForm("gender", "女")}>女</button></div></div>
          <details className="advanced"><summary>乙方排盘口径 <span>高级</span></summary><div className="advanced-body"><label className="select-field"><span>晚子时日柱</span><select value={companionForm.dayDivide} onChange={(event) => updateCompanionForm("dayDivide", event.target.value as BaziForm["dayDivide"])}><option value="current">计入当日</option><option value="forward">计入次日</option></select></label></div></details>
          {synastryError && <p className="error-message" aria-live="polite">{synastryError}</p>}
          <button className="primary-button" type="submit">生成合盘 <span>→</span></button>
          <p className="privacy-note"><i>✓</i> AI 不接收双方称呼，只接收两张结构化八字。</p>
        </form>
        )}

        {synastry && companionChart && <div className="synastry-result" id="bazi-synastry-result">
          <div className="synastry-result-head"><div><span className="section-kicker">合盘结果</span><h3>{form.name || "甲方"} × {companionForm.name || "乙方"}</h3></div><div className="synastry-result-actions"><button type="button" onClick={() => setSynastryFormCollapsed((current) => !current)}>{synastryFormCollapsed ? "修改乙方资料 ▾" : "折叠排盘 ▴"}</button><button type="button" className="synastry-save-btn" onClick={() => void saveSynastryChart()} disabled={chartsLoading}>{activeSynastrySavedId ? "更新合盘档案" : "保存合盘档案"}</button><button type="button" onClick={() => document.getElementById("bazi-chat")?.scrollIntoView({ behavior: "smooth", block: "start" })}>继续问 AI <span>↗</span></button></div></div>
          {synastrySaveStatus && <p className="synastry-save-notice" role="status">{synastrySaveStatus}</p>}
          <div className="synastry-highlights">{synastry.highlights.map((item) => <p key={item}>{item}</p>)}</div>
          <div className="synastry-axis-grid bazi-synastry-axes">{synastry.axes.map((axis) => <article key={axis.title}><span>{axis.title}</span><div className="bazi-synastry-sides"><b>甲 · {axis.left}</b><b>乙 · {axis.right}</b></div><strong>{axis.evidence}</strong><p>{axis.reading}</p></article>)}</div>
          <div className="bazi-synastry-cross"><span>跨盘干支关系</span>{synastry.crossRelations.length ? <ul>{synastry.crossRelations.map((item) => <li key={item}>{item}</li>)}</ul> : <p>未检出直接天干五合或地支六合、冲、刑、害、破。</p>}</div>
          <p className="synastry-caveat">{synastry.caveat}</p>
        </div>}
      </section>}

      <section className="bazi-question-section" id="bazi-chat">
        <div className="question-panel">
          <div className="question-tabs">
            <span>问题</span>
            {synastry && (
              <button type="button" onClick={() => void sendChat("请先分别说明两人的日主、月令、日支和当前大运，再分析相处重点、容易出现分歧的地方与可执行的沟通建议。不要给匹配分数。")} disabled={chatLoading}>
                <i>合</i>合盘重点
              </button>
            )}
            {PRESETS.map((item) => (
              <button key={item.label} type="button" onClick={() => void sendChat(item.question)} disabled={chatLoading}>
                <i>{item.mark}</i>{item.label}
              </button>
            ))}
            <small>AI 会读取{synastry ? "两张四柱、跨盘关系" : "当前四柱"}、大运与所选流年，不读取命盘称呼。</small>
          </div>
          <div className={`chat-card${chatMessages.length === 0 ? " is-empty" : ""}`}>
            <div className="chat-head">
              <div className="chat-head-title">
                <span className="answer-label">{synastry ? "八字合盘解读" : "八字解读"}</span>
                <div className="chat-head-heading">
                  <h3>问盘</h3>
                  <AiCompanionPet context="bazi" loading={chatLoading} messageCount={chatMessages.length} variant="compact" onSuggestPrompt={(prompt) => { void sendChat(prompt); }} />
                </div>
              </div>
              <ChatHeadControls
                chartType="bazi"
                activeThreadId={activeChatThreadId}
                disabled={chatLoading}
                isVip={isVip}
                analysisMode={analysisMode}
                onChangeAnalysisMode={(mode) => {
                  setAnalysisMode(mode);
                  setActiveChatThreadId(null);
                  setChatMessages([]);
                  setChatNotice("");
                  clearChatDraft("bazi");
                }}
                aiProfile={aiProfile}
                onChangeAiProfile={setAiProfile}
                onLoadHistory={(thread, messages) => loadConversation(thread.id, thread.title, messages as ChatMessage[])}
                onNewChat={() => {
                  setActiveChatThreadId(null);
                  setChatMessages([]);
                  setChatNotice("");
                  clearChatDraft("bazi");
                }}
              />
            </div>

            <div className="chat-messages" aria-live="polite">
              {chatMessages.length === 0 ? (
                <div className="chat-empty">
                  <AiCompanionPet context="bazi" loading={chatLoading} messageCount={chatMessages.length} variant="empty" onSuggestPrompt={(prompt) => { void sendChat(prompt); }} />
                  <p>{synastry ? "合盘已经进入问盘。可以直接问相处重点、沟通方式或当前阶段。" : "先选择一个问题，或者直接输入你想了解的事情。回答会先列盘面依据，再说明判断。"}</p>
                  <div className="local-preview">
                    <span>{synastry ? "当前合盘" : "当前排盘"}</span>
                    <p>{synastry && companionChart ? `${chart.dayMaster.gan}${chart.dayMaster.element}日主与${companionChart.dayMaster.gan}${companionChart.dayMaster.element}日主；双方日支为${chart.pillars[2].zhi}与${companionChart.pillars[2].zhi}。` : `${chart.dayMaster.gan}${chart.dayMaster.element}日主，生于${chart.monthCommand.season}${chart.monthCommand.zhi}月；当前大运为${chart.targetYear.activeLuck?.ganZhi ?? "—"}，${chart.targetYear.year}流年为${chart.targetYear.ganZhi}。`}</p>
                  </div>
                </div>
              ) : (
                chatMessages.map((message, index) => (
                  <article className={`chat-bubble ${message.role}`} key={`${message.role}-${index}`}>
                    <span>{message.role === "user" ? "你" : message.mode === "guard" ? "知微提示" : message.mode === "local" ? "本地规则" : "知微解读"}</span>
                    <div>
                      {message.role === "assistant" ? (
                        <>
                          <FormattedAiAnswer
                            text={message.content || (chatLoading && index === chatMessages.length - 1 ? "正在核对四柱与知识条目…" : "")}
                            chartType="bazi"
                            streaming={chatLoading && index === chatMessages.length - 1}
                          />
                          {message.content && !(chatLoading && index === chatMessages.length - 1) && (
                            <div className="chat-bubble-actions is-footer">
                              {message.mode !== "guard" && (
                                <SaveToTimelineButton
                                  category="bazi"
                                  question={chatMessages.slice(0, index).reverse().find((m) => m.role === "user")?.content ?? "八字问盘"}
                                  answer={message.content}
                                  chartLabel={form.name.trim() || "八字命盘"}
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
                              <span>💎 深度解读可调用专用模型交叉核对干支旺衰与流年大运</span>
                              <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("zhiwei:open-vip"))}>升级 VIP ↗</button>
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
              <div className={`chat-context-bar${chatChartPeekOpen ? " is-open" : ""}`}>
                <button
                  type="button"
                  className="chat-context-toggle"
                  onClick={() => setChatChartPeekOpen((open) => !open)}
                  aria-expanded={chatChartPeekOpen}
                >
                  <span className="chat-context-summary">
                    <b>{synastry ? "八字合盘" : `日主 ${chart.dayMaster.gan}${chart.dayMaster.element}`}</b>
                    <em>
                      {synastry && companionChart
                        ? `${chart.pillars.map((p) => `${p.gan}${p.zhi}`).join(" ")} × ${companionChart.dayMaster.gan}${companionChart.dayMaster.element}日主`
                        : `${chart.pillars.map((p) => `${p.gan}${p.zhi}`).join(" ")} · 运${chart.targetYear.activeLuck?.ganZhi ?? "—"}`}
                    </em>
                  </span>
                  <span className="chat-context-action">{chatChartPeekOpen ? "收起 ▾" : "看盘 ▴"}</span>
                </button>
                {chatChartPeekOpen && (
                  <div className="chat-context-drawer">
                    <div className="chat-peek-detail">
                      <p>
                        <strong>四柱：{chart.pillars.map((p) => `${p.label.slice(0, 1)}${p.gan}${p.zhi}(${p.tenGod})`).join(" · ")}</strong>
                      </p>
                      <p><b>大运流年：</b>大运 {chart.targetYear.activeLuck?.ganZhi ?? "未起运"} · {chart.targetYear.year} 流年 {chart.targetYear.ganZhi}</p>
                      <p><b>五行占比：</b>{chart.elements.map((e) => `${e.name}${e.percent}%`).join(" · ")}</p>
                      {synastry && companionChart && (
                        <p><b>乙方四柱：</b>{companionChart.pillars.map((p) => `${p.gan}${p.zhi}`).join(" ")}（{companionChart.dayMaster.gan}{companionChart.dayMaster.element}日主）</p>
                      )}
                    </div>
                    <div className="chat-peek-actions">
                      <button
                        type="button"
                        className="chat-peek-full-btn"
                        onClick={() => {
                          setChatChartPeekOpen(false);
                          document.getElementById("bazi-chart")?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                      >
                        查看完整八字 ↑
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="chat-quick-chips" aria-label="快捷问题">
                {synastry && (
                  <button
                    type="button"
                    onClick={() => void sendChat("请先分别说明两人的日主、月令、日支和当前大运，再分析相处重点、容易出现分歧的地方与可执行的沟通建议。不要给匹配分数。")}
                    disabled={chatLoading}
                  >
                    <i>合</i>合盘重点
                  </button>
                )}
                {PRESETS.map((item) => (
                  <button key={`chip-${item.label}`} type="button" onClick={() => void sendChat(item.question)} disabled={chatLoading}>
                    <i>{item.mark}</i>{item.label}
                  </button>
                ))}
              </div>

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
                      try { window.sessionStorage.setItem("bazi_chat_input_draft", val); } catch {}
                    }}
                    onCompositionStart={() => { isComposingRef.current = true; }}
                    onCompositionEnd={(event) => {
                      isComposingRef.current = false;
                      const val = event.currentTarget.value;
                      setChatInput(val);
                      resizeChatComposer(event.currentTarget);
                      try { window.sessionStorage.setItem("bazi_chat_input_draft", val); } catch {}
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        if (isComposingRef.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
                        event.preventDefault();
                        void sendChat(chatInput);
                      }
                    }}
                    placeholder={synastry ? "问问合盘相处、沟通或阶段重点…" : "问问四柱性格、事业、财运或大运…"}
                    rows={1}
                    maxLength={500}
                    disabled={chatLoading}
                    aria-label="输入八字问题"
                  />
                  {chatInput.length > 0 && <small>{Array.from(chatInput).length} / 500</small>}
                </div>
                {chatLoading ? (
                  <button type="button" className="chat-stop-btn" onClick={stopGenerating} title="停止 AI 解读生成">停止<span>⏹</span></button>
                ) : (
                  <button type="button" onClick={() => void sendChat(chatInput)} disabled={!chatInput.trim()}>发送<span>↗</span></button>
                )}
              </div>
              <div className="chat-meta">
                <span>{chatNotice || `AI 只接收${synastry ? "两张" : "当前"}结构化命盘摘要与问题`}</span>
                {!chatLoading && chatMessages[chatMessages.length - 1]?.mode === "local" && chatNotice.includes("可稍后重试") && <button type="button" onClick={() => void sendChat([...chatMessages].reverse().find((message) => message.role === "user")?.content ?? "")}>重试 AI</button>}
                {chatMessages.length > 0 && <button type="button" onClick={() => { setChatMessages([]); setChatNotice(""); try { window.sessionStorage.removeItem("bazi_chat_input_draft"); } catch {} }} disabled={chatLoading}>清空对话</button>}
              </div>
            </div>
            <p className="chat-disclaimer">传统文化研究与自我观察用途。健康、法律、投资及重要人生决定请以专业意见与现实信息为准。</p>
          </div>
        </div>
      </section>

      <footer id="about"><div className="footer-brand"><span className="seal small">知</span><div><strong>知微</strong><small>四柱八字</small></div></div><p>四柱以立春和节气为年月分界。五行比例仅作结构展示，不能单独用于判断旺衰、格局或喜用神；节气、时辰交界的出生资料需要复核。<strong className="footer-privacy">隐私说明：排盘计算在本地完成，不会自动上传您的生辰信息。</strong></p></footer>
      <datalist id="city-longitude-options">{CITY_LONGITUDES.map((city) => <option key={city.name} value={city.name}>{formatLongitude(city.longitude)}</option>)}</datalist>
      {posterOpen && chart && (
        <BaziPosterModal
          chart={chart}
          form={form}
          isVip={isVip}
          onClose={() => setPosterOpen(false)}
        />
      )}
      <VipSynastryModal
        open={vipSynastryModalOpen}
        onClose={() => setVipSynastryModalOpen(false)}
        chartType="bazi"
      />
      <MobileAiFloatButton targetId="bazi-chat" ariaLabel="智能八字问答" title="向 AI 咨询当前八字命盘" />
    </main>
  );
}
