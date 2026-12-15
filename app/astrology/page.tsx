"use client";

import type { FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import SitePortalHeader from "../components/SitePortalHeader";
import AstrologyWheel, { type WheelSelection } from "../components/AstrologyWheel";
import ChatHeadControls from "../components/ChatHeadControls";
import FormattedAiAnswer from "../components/FormattedAiAnswer";
import AiAnswerDisclaimer from "../components/AiAnswerDisclaimer";
import CopyButton from "../components/CopyButton";
import SaveToTimelineButton from "../components/SaveToTimelineButton";
import MobileAiFloatButton from "../components/MobileAiFloatButton";
import type { AiProfileSelection } from "../components/AiModelPicker";
import { checkChatSafety } from "../../lib/chat-safety";
import { createTextPacer, extractClientTextDelta, resizeChatComposer, scrollChatToBottom } from "../../lib/client/stream-text";
import { persistChatHistory, type ChatHistoryMessage } from "../../lib/client/chat-history";
import { loadSharedBirth, saveSharedBirth } from "../../lib/client/shared-birth";
import {
  ASTRO_CITIES,
  findAstroCity,
  formatGeoCoord,
  formatUtcOffset,
  searchAstroCities,
  type AstroCity,
} from "../../lib/astrology/cities";
import {
  HOUSE_SYSTEM_LABELS,
  buildAiPromptPackage,
  buildAstroMarkdown,
  calculateAstroSynastry,
  calculateNatalChart,
  calculateTransitChart,
  calculateTransitTimeline,
  decodeAstroShare,
  encodeAstroShare,
  serializeAstroForChat,
  type AstroInput,
  type HouseSystem,
  type OrbPreset,
  type ZodiacSystem,
} from "../../lib/astrology/engine";
import {
  buildQuickReadingCards,
  explainAngle,
  explainAspect,
  explainHouse,
  explainPlanetPlacement,
  type QuickReadItem,
} from "../../lib/astrology/interpretations";

type ChartMode = "natal" | "transit" | "synastry";
type DataTab = "quick" | "planets" | "houses" | "aspects" | "classical" | "timeline" | "synastry_houses";

type FormState = {
  name: string;
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  placeName: string;
  lat: string;
  lon: string;
  tzOffset: string;
};

const DEFAULT_PERSON: FormState = {
  name: "本命星盘",
  year: "1996",
  month: "5",
  day: "20",
  hour: "14",
  minute: "0",
  placeName: "北京",
  lat: "39.9042",
  lon: "116.4074",
  tzOffset: "8",
};

const DEFAULT_PARTNER: FormState = {
  name: "对方星盘",
  year: "1994",
  month: "11",
  day: "14",
  hour: "19",
  minute: "30",
  placeName: "上海",
  lat: "31.2304",
  lon: "121.4737",
  tzOffset: "8",
};

const ASTRO_PRESETS = [
  { label: "整体画像", mark: "盘", question: "请结合太阳、月亮、上升、命主星飞宫和最紧相位，直接总结这张本命星盘的核心性格底色、外在给人的印象与内在驱动力。" },
  { label: "事业与天顶", mark: "业", question: "请依据中天 MC、第十宫宫主星飞宫、土星与太阳位置，说明适合的职业赛道、工作方式以及长期积累的突破点。" },
  { label: "关系与金火", mark: "合", question: "请结合金星、火星、下降点与第七宫配置，分析在亲密关系与深度合作中的吸引点、相处习惯与沟通建议。" },
  { label: "当前行运", mark: "运", question: "请结合当前行运与本命的紧密交叉相位，说明未来一到三个月最容易有感的议题与务实的应对节奏。" },
  { label: "古典庙旺", mark: "古", question: "请从古典占星视角（昼夜得时、入庙入旺与落陷、互容与宫主星飞宫）梳理盘面的强弱结构与借力点。" },
  { label: "群星与格局", mark: "格", question: "请解读盘面中的群星落点或主要相位格局（如大三角/T三角），说明它们在日常生活中的具体表现。" },
];

function nowLocalParts() {
  const d = new Date();
  return {
    year: String(d.getFullYear()),
    month: String(d.getMonth() + 1),
    day: String(d.getDate()),
    hour: String(d.getHours()),
    minute: String(d.getMinutes()),
  };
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

function toAstroInput(
  form: FormState,
  opts: { zodiac: ZodiacSystem; houseSystem: HouseSystem; orbPreset: OrbPreset; includeMinor: boolean; includeExtra: boolean },
): AstroInput {
  return {
    name: form.name.trim() || "本命星盘",
    year: Math.max(1900, Math.min(2100, Number(form.year) || 1996)),
    month: Math.max(1, Math.min(12, Number(form.month) || 1)),
    day: Math.max(1, Math.min(31, Number(form.day) || 1)),
    hour: Math.max(0, Math.min(23, Number(form.hour) || 0)),
    minute: Math.max(0, Math.min(59, Number(form.minute) || 0)),
    tzOffset: Number.isFinite(Number(form.tzOffset)) ? Math.max(-12, Math.min(14, Number(form.tzOffset))) : 8,
    lat: Number.isFinite(Number(form.lat)) ? Math.max(-85, Math.min(85, Number(form.lat))) : 39.9042,
    lon: Number.isFinite(Number(form.lon)) ? Math.max(-180, Math.min(180, Number(form.lon))) : 116.4074,
    placeName: form.placeName.trim() || "北京",
    zodiac: opts.zodiac,
    houseSystem: opts.houseSystem,
    orbPreset: opts.orbPreset,
    includeMinorAspects: opts.includeMinor,
    includeExtraPoints: opts.includeExtra,
  };
}

function downloadFile(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AstrologyPage() {
  const [mode, setMode] = useState<ChartMode>("natal");
  const [activeTab, setActiveTab] = useState<DataTab>("quick");
  const [form, setForm] = useState<FormState>(DEFAULT_PERSON);
  const [partnerForm, setPartnerForm] = useState<FormState>(DEFAULT_PARTNER);
  const [transitForm, setTransitForm] = useState(() => nowLocalParts());

  // Pro chart settings
  const [zodiac, setZodiac] = useState<ZodiacSystem>("tropical");
  const [houseSystem, setHouseSystem] = useState<HouseSystem>("placidus");
  const [orbPreset, setOrbPreset] = useState<OrbPreset>("standard");
  const [includeMinor, setIncludeMinor] = useState(false);
  const [includeExtra, setIncludeExtra] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [formCollapsed, setFormCollapsed] = useState(false);

  // City autocomplete
  const [cityOpen, setCityOpen] = useState(false);
  const [partnerCityOpen, setPartnerCityOpen] = useState(false);

  // Wheel interaction & export toast
  const [selection, setSelection] = useState<WheelSelection | null>(null);
  const [notice, setNotice] = useState("");
  const [promptKind, setPromptKind] = useState<"natal" | "transit" | "synastry" | "classical">("natal");
  const wheelSvgRef = useRef<SVGSVGElement | null>(null);

  // Built-in AI 问盘 state
  const [messages, setMessages] = useState<ChatHistoryMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [chatNotice, setChatNotice] = useState("");
  const [analysisMode, setAnalysisMode] = useState<"standard" | "deep">("standard");
  const [aiProfile, setAiProfile] = useState<AiProfileSelection>("auto");
  const [chatThreadId, setChatThreadId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  // Hydrate from URL hash (#chart=...) or shared birth storage on mount
  useEffect(() => {
    const hash = window.location.hash || "";
    const match = hash.match(/chart=([A-Za-z0-9_-]+)/);
    if (match?.[1]) {
      const decoded = decodeAstroShare(match[1]);
      if (decoded) {
        setForm({
          name: decoded.name || "分享星盘",
          year: String(decoded.year),
          month: String(decoded.month),
          day: String(decoded.day),
          hour: String(decoded.hour),
          minute: String(decoded.minute),
          placeName: decoded.placeName || "自定义地点",
          lat: String(decoded.lat),
          lon: String(decoded.lon),
          tzOffset: String(decoded.tzOffset),
        });
        if (decoded.zodiac) setZodiac(decoded.zodiac);
        if (decoded.houseSystem) setHouseSystem(decoded.houseSystem);
        if (decoded.orbPreset) setOrbPreset(decoded.orbPreset);
        setNotice("已从隐私分享链接还原星盘参数（纯本地演算，未上传服务器）。");
        return;
      }
    }

    const shared = loadSharedBirth();
    if (shared && shared.calendar === "solar" && shared.year && shared.month && shared.day) {
      const matchedCity = shared.birthPlace ? findAstroCity(shared.birthPlace) : null;
      setForm((prev) => ({
        ...prev,
        name: shared.name || prev.name,
        year: shared.year,
        month: shared.month,
        day: shared.day,
        hour: shared.hour || "12",
        minute: shared.minute || "0",
        placeName: matchedCity?.name || shared.birthPlace || prev.placeName,
        lat: matchedCity ? String(matchedCity.lat) : prev.lat,
        lon: matchedCity ? String(matchedCity.lon) : shared.longitude || prev.lon,
        tzOffset: matchedCity ? String(matchedCity.tzOffset) : prev.tzOffset,
      }));
    }
  }, []);

  // Keep shared birth updated when user edits main birth date
  const syncSharedBirth = (next: FormState) => {
    saveSharedBirth({
      name: next.name,
      calendar: "solar",
      year: next.year,
      month: next.month,
      day: next.day,
      hour: next.hour,
      minute: next.minute,
      gender: "女",
      isLeap: false,
      birthPlace: next.placeName,
      longitude: next.lon,
    });
  };

  const chartOptions = useMemo(
    () => ({ zodiac, houseSystem, orbPreset, includeMinor, includeExtra }),
    [zodiac, houseSystem, orbPreset, includeMinor, includeExtra],
  );

  const natal = useMemo(
    () => calculateNatalChart(toAstroInput(form, chartOptions)),
    [form, chartOptions],
  );

  const partnerNatal = useMemo(
    () => (mode === "synastry" ? calculateNatalChart(toAstroInput(partnerForm, chartOptions)) : null),
    [mode, partnerForm, chartOptions],
  );

  const transitResult = useMemo(() => {
    if (mode !== "transit") return null;
    return calculateTransitChart(natal, {
      year: Number(transitForm.year) || new Date().getFullYear(),
      month: Number(transitForm.month) || 1,
      day: Number(transitForm.day) || 1,
      hour: Number(transitForm.hour) || 12,
      minute: Number(transitForm.minute) || 0,
      tzOffset: natal.input.tzOffset,
    });
  }, [mode, natal, transitForm]);

  const transitTimeline = useMemo(() => {
    if (mode !== "transit") return [];
    const base = new Date(
      Date.UTC(
        Number(transitForm.year) || new Date().getFullYear(),
        (Number(transitForm.month) || 1) - 1,
        Number(transitForm.day) || 1,
      ),
    );
    return calculateTransitTimeline(natal, base, 90);
  }, [mode, natal, transitForm]);

  const synastryResult = useMemo(() => {
    if (mode !== "synastry" || !partnerNatal) return null;
    return calculateAstroSynastry(natal, partnerNatal);
  }, [mode, natal, partnerNatal]);

  const quickCards = useMemo(() => buildQuickReadingCards(natal), [natal]);

  const selectedReadCard: QuickReadItem = useMemo(() => {
    if (!selection) return quickCards[0];
    if (selection.kind === "planet") {
      return explainPlanetPlacement(selection.planet);
    }
    if (selection.kind === "angle") {
      return explainAngle(selection.angleId, natal);
    }
    if (selection.kind === "house") {
      const cusp = natal.houses[selection.house - 1];
      return cusp ? explainHouse(cusp, natal) : quickCards[0];
    }
    return explainAspect(selection.aspect);
  }, [selection, natal, quickCards]);

  const citySuggestions = useMemo(() => searchAstroCities(form.placeName, 8), [form.placeName]);
  const partnerCitySuggestions = useMemo(() => searchAstroCities(partnerForm.placeName, 6), [partnerForm.placeName]);

  const pickCity = (city: AstroCity, isPartner = false) => {
    if (isPartner) {
      setPartnerForm((prev) => ({
        ...prev,
        placeName: city.name,
        lat: String(city.lat),
        lon: String(city.lon),
        tzOffset: String(city.tzOffset),
      }));
      setPartnerCityOpen(false);
    } else {
      setForm((prev) => {
        const next = {
          ...prev,
          placeName: city.name,
          lat: String(city.lat),
          lon: String(city.lon),
          tzOffset: String(city.tzOffset),
        };
        syncSharedBirth(next);
        return next;
      });
      setCityOpen(false);
    }
  };

  const handleModeSwitch = (nextMode: ChartMode) => {
    setMode(nextMode);
    setSelection(null);
    if (nextMode === "transit") {
      setPromptKind("transit");
      if (activeTab === "synastry_houses") setActiveTab("timeline");
    } else if (nextMode === "synastry") {
      setPromptKind("synastry");
      if (activeTab === "timeline") setActiveTab("synastry_houses");
    } else {
      setPromptKind("natal");
      if (activeTab === "timeline" || activeTab === "synastry_houses") setActiveTab("quick");
    }
  };

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((prev) => (prev === msg ? "" : prev)), 3600);
  };

  const copyShareUrl = async () => {
    const token = encodeAstroShare(toAstroInput(form, chartOptions));
    const url = `${window.location.origin}/astrology#chart=${token}`;
    try {
      await navigator.clipboard.writeText(url);
      flashNotice("已复制隐私分享链接（参数编码在链接锚点中，不会上传服务器）。");
    } catch {
      window.location.hash = `chart=${token}`;
      flashNotice("已更新地址栏分享锚点，可直接复制网址分享。");
    }
  };

  const copyAiPrompt = async () => {
    const text = buildAiPromptPackage(natal, promptKind, transitResult, synastryResult);
    try {
      await navigator.clipboard.writeText(text);
      const labels = { natal: "本命盘", transit: "行运盘", synastry: "双人合盘", classical: "古典占星" };
      flashNotice(`已复制「${labels[promptKind]}」完整结构化 AI 提示词。`);
    } catch {
      flashNotice("剪贴板不可用，请改用「导出 Markdown」或下方内置 AI 问盘。");
    }
  };

  const exportMarkdown = () => {
    const md = buildAstroMarkdown(natal, mode, transitResult, synastryResult);
    downloadFile(`${natal.input.name || "知微星盘"}-${mode}.md`, md, "text/markdown;charset=utf-8");
    flashNotice("已导出 Markdown 星盘报告。");
  };

  const exportJson = () => {
    const data = serializeAstroForChat(natal, { mode, transit: transitResult, synastry: synastryResult });
    downloadFile(`${natal.input.name || "知微星盘"}-${mode}.json`, JSON.stringify(data, null, 2), "application/json;charset=utf-8");
    flashNotice("已导出结构化 JSON 数据。");
  };

  const exportPng = () => {
    const svgEl = wheelSvgRef.current;
    if (!svgEl) return;
    const cloned = svgEl.cloneNode(true) as SVGSVGElement;
    cloned.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const svgData = new XMLSerializer().serializeToString(cloned);
    const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const W = 820;
      const H = 1040;
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = W * scale;
      canvas.height = H * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(scale, scale);

      // Parchment card
      ctx.fillStyle = "#f4f0e6";
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(170, 138, 84, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(18, 18, W - 36, H - 36);
      ctx.strokeStyle = "rgba(36, 74, 68, 0.6)";
      ctx.lineWidth = 1.8;
      ctx.strokeRect(26, 26, W - 52, H - 52);

      // Header text
      ctx.textAlign = "center";
      ctx.fillStyle = "#aa8a54";
      ctx.font = "600 13px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      const modeTitle = mode === "transit" ? "双 层 行 运 星 盘" : mode === "synastry" ? "双 人 比 较 星 盘" : "西 方 本 命 星 盘";
      ctx.fillText(`知 微  ·  ${modeTitle}`, W / 2, 62);

      ctx.fillStyle = "#1c2422";
      ctx.font = "700 28px 'Source Han Serif SC', 'Songti SC', serif";
      ctx.fillText(
        mode === "synastry" && partnerNatal
          ? `${natal.input.name} × ${partnerNatal.input.name}`
          : natal.input.name,
        W / 2,
        104,
      );

      ctx.fillStyle = "#5c574d";
      ctx.font = "13px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText(
        `${natal.localLabel} (${formatUtcOffset(natal.input.tzOffset)}) · ${natal.input.placeName} · ${natal.houseSystemName}`,
        W / 2,
        134,
      );

      // Draw crisp SVG wheel centered
      ctx.drawImage(img, (W - 650) / 2, 152, 650, 650);

      // Footer Big Three strip
      const sun = natal.planets.find((p) => p.id === "sun")!;
      const moon = natal.planets.find((p) => p.id === "moon")!;
      const items = [
        `☉ 太阳 ${sun.fullPosition} · 第${sun.house}宫`,
        `☽ 月亮 ${moon.fullPosition} · 第${moon.house}宫`,
        `AC 上升 ${natal.angles.asc.fullPosition}`,
        `MC 中天 ${natal.angles.mc.fullPosition}`,
      ];
      ctx.fillStyle = "#244a44";
      ctx.font = "600 14px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText(items.slice(0, 2).join("　｜　"), W / 2, 854);
      ctx.fillText(items.slice(2, 4).join("　｜　"), W / 2, 886);

      ctx.fillStyle = "#6e665a";
      ctx.font = "12px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText(
        `${natal.sectLabel} · 命主星 ${natal.chartRuler.modern.name}（第${natal.chartRuler.modern.house}宫）`,
        W / 2,
        926,
      );
      ctx.fillStyle = "#9a9080";
      ctx.font = "11px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText("ziwei.chanderaskhar.xyz/astrology · 本地高精度演算，仅供传统文化研究与自我观察", W / 2, 986);

      const pngUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = pngUrl;
      a.download = `${natal.input.name || "知微星盘"}-${mode}.png`;
      a.click();
      URL.revokeObjectURL(url);
      flashNotice("已生成并下载 2x 高清星盘 PNG 海报。");
    };
    img.src = url;
  };

  // Built-in Zhiwei AI 问盘 submission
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
            title: `${natal.input.name} · ${trimmed.slice(0, 24)}`,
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

  const sun = natal.planets.find((p) => p.id === "sun")!;
  const moon = natal.planets.find((p) => p.id === "moon")!;

  const timelineSummaryText = `太阳${sun.fullPosition}(第${sun.house}宫) · 月亮${moon.fullPosition}(第${moon.house}宫) · 上升${natal.angles.asc.fullPosition} · 中天${natal.angles.mc.fullPosition}。命主星${natal.chartRuler.modern.name}飞入第${natal.chartRuler.modern.house}宫。`;

  return (
    <main className="app-shell astro-shell">
      <SitePortalHeader activeKey="astrology" pageTitle="西方星盘" useHeading />

      <div className="astro-container">
        {/* Top Mode & Privacy Bar */}
        <section className="astro-topbar">
          <div className="astro-mode-switch" role="tablist" aria-label="星盘模式切换">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "natal"}
              className={mode === "natal" ? "active" : ""}
              onClick={() => handleModeSwitch("natal")}
            >
              本命星盘
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "transit"}
              className={mode === "transit" ? "active" : ""}
              onClick={() => handleModeSwitch("transit")}
            >
              行运双盘 &amp; 90 天时间线
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "synastry"}
              className={mode === "synastry" ? "active" : ""}
              onClick={() => handleModeSwitch("synastry")}
            >
              双人比较合盘
            </button>
          </div>
          <span className="astro-privacy-pill">全本地天文历算 · 出生资料零上传</span>
        </section>

        {/* Birth & Settings Input Card */}
        <section className="astro-form-card">
          <div className="astro-form-head">
            <div>
              <strong>{natal.input.name}</strong>
              <small>
                {natal.localLabel}（{formatUtcOffset(natal.input.tzOffset)}）· {natal.input.placeName}（{formatGeoCoord(natal.input.lat, natal.input.lon)}）
              </small>
            </div>
            <div className="astro-form-head-actions">
              <button type="button" className="astro-chip-btn" onClick={() => setShowAdvanced((v) => !v)}>
                {showAdvanced ? "收起专业参数 ▴" : "宫位 / 黄道 / 容许度设置 ▾"}
              </button>
              <button type="button" className="astro-chip-btn" onClick={() => setFormCollapsed((v) => !v)}>
                {formCollapsed ? "展开修改资料 ▾" : "收起资料栏 ▴"}
              </button>
            </div>
          </div>

          {!formCollapsed && (
            <div className="astro-form-body">
              <div className="astro-input-grid">
                <label className="astro-field">
                  <span>命盘称呼</span>
                  <input
                    type="text"
                    value={form.name}
                    maxLength={24}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="如：我的本命盘"
                  />
                </label>

                <div className="astro-field astro-date-triplet">
                  <span>公历出生日期（年 / 月 / 日）</span>
                  <div>
                    <input
                      type="number"
                      min={1900}
                      max={2100}
                      value={form.year}
                      aria-label="出生年份"
                      onChange={(e) => {
                        const next = { ...form, year: e.target.value };
                        setForm(next);
                        syncSharedBirth(next);
                      }}
                    />
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={form.month}
                      aria-label="出生月份"
                      onChange={(e) => {
                        const next = { ...form, month: e.target.value };
                        setForm(next);
                        syncSharedBirth(next);
                      }}
                    />
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={form.day}
                      aria-label="出生日"
                      onChange={(e) => {
                        const next = { ...form, day: e.target.value };
                        setForm(next);
                        syncSharedBirth(next);
                      }}
                    />
                  </div>
                </div>

                <div className="astro-field astro-time-pair">
                  <span>出生时间（时 : 分）</span>
                  <div>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={form.hour}
                      aria-label="出生时"
                      onChange={(e) => {
                        const next = { ...form, hour: e.target.value };
                        setForm(next);
                        syncSharedBirth(next);
                      }}
                    />
                    <i>:</i>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={form.minute}
                      aria-label="出生分"
                      onChange={(e) => {
                        const next = { ...form, minute: e.target.value };
                        setForm(next);
                        syncSharedBirth(next);
                      }}
                    />
                  </div>
                </div>

                <div className="astro-field astro-city-field">
                  <span>出生城市（离线经纬度库）</span>
                  <input
                    type="text"
                    value={form.placeName}
                    placeholder="搜索中国地级市或海外城市，如 成都 / 纽约"
                    onFocus={() => setCityOpen(true)}
                    onBlur={() => setTimeout(() => setCityOpen(false), 180)}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, placeName: e.target.value }));
                      setCityOpen(true);
                    }}
                  />
                  {cityOpen && citySuggestions.length > 0 && (
                    <div className="astro-city-dropdown" role="listbox">
                      {citySuggestions.map((city) => (
                        <button
                          key={`${city.region}-${city.name}`}
                          type="button"
                          onMouseDown={() => pickCity(city, false)}
                        >
                          <strong>{city.name}</strong>
                          <small>{city.region} · {formatGeoCoord(city.lat, city.lon)} · {formatUtcOffset(city.tzOffset)}</small>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Transit Date Bar */}
              {mode === "transit" && (
                <div className="astro-subform-bar">
                  <span className="astro-subform-title">外圈行运时刻：</span>
                  <input
                    type="number"
                    min={1900}
                    max={2100}
                    value={transitForm.year}
                    onChange={(e) => setTransitForm((p) => ({ ...p, year: e.target.value }))}
                    aria-label="行运年份"
                  />
                  <span>年</span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={transitForm.month}
                    onChange={(e) => setTransitForm((p) => ({ ...p, month: e.target.value }))}
                    aria-label="行运月份"
                  />
                  <span>月</span>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={transitForm.day}
                    onChange={(e) => setTransitForm((p) => ({ ...p, day: e.target.value }))}
                    aria-label="行运日"
                  />
                  <span>日</span>
                  <button type="button" className="astro-chip-btn" onClick={() => setTransitForm(nowLocalParts())}>
                    回到此刻
                  </button>
                  <button
                    type="button"
                    className="astro-chip-btn"
                    onClick={() => {
                      const d = new Date(
                        Number(transitForm.year) || 2026,
                        (Number(transitForm.month) || 1) - 1,
                        (Number(transitForm.day) || 1) + 30,
                      );
                      setTransitForm({
                        year: String(d.getFullYear()),
                        month: String(d.getMonth() + 1),
                        day: String(d.getDate()),
                        hour: transitForm.hour,
                        minute: transitForm.minute,
                      });
                    }}
                  >
                    +30 天
                  </button>
                </div>
              )}

              {/* Synastry Partner Form */}
              {mode === "synastry" && (
                <div className="astro-partner-box">
                  <div className="astro-partner-label">外圈乙方出生资料（用于双人比较盘与落宫叠加）</div>
                  <div className="astro-input-grid">
                    <label className="astro-field">
                      <span>对方称呼</span>
                      <input
                        type="text"
                        value={partnerForm.name}
                        maxLength={24}
                        onChange={(e) => setPartnerForm((p) => ({ ...p, name: e.target.value }))}
                      />
                    </label>
                    <div className="astro-field astro-date-triplet">
                      <span>公历生日（年 / 月 / 日）</span>
                      <div>
                        <input type="number" min={1900} max={2100} value={partnerForm.year} onChange={(e) => setPartnerForm((p) => ({ ...p, year: e.target.value }))} />
                        <input type="number" min={1} max={12} value={partnerForm.month} onChange={(e) => setPartnerForm((p) => ({ ...p, month: e.target.value }))} />
                        <input type="number" min={1} max={31} value={partnerForm.day} onChange={(e) => setPartnerForm((p) => ({ ...p, day: e.target.value }))} />
                      </div>
                    </div>
                    <div className="astro-field astro-time-pair">
                      <span>出生时间（时 : 分）</span>
                      <div>
                        <input type="number" min={0} max={23} value={partnerForm.hour} onChange={(e) => setPartnerForm((p) => ({ ...p, hour: e.target.value }))} />
                        <i>:</i>
                        <input type="number" min={0} max={59} value={partnerForm.minute} onChange={(e) => setPartnerForm((p) => ({ ...p, minute: e.target.value }))} />
                      </div>
                    </div>
                    <div className="astro-field astro-city-field">
                      <span>出生城市</span>
                      <input
                        type="text"
                        value={partnerForm.placeName}
                        onFocus={() => setPartnerCityOpen(true)}
                        onBlur={() => setTimeout(() => setPartnerCityOpen(false), 180)}
                        onChange={(e) => {
                          setPartnerForm((p) => ({ ...p, placeName: e.target.value }));
                          setPartnerCityOpen(true);
                        }}
                      />
                      {partnerCityOpen && partnerCitySuggestions.length > 0 && (
                        <div className="astro-city-dropdown" role="listbox">
                          {partnerCitySuggestions.map((city) => (
                            <button key={`p-${city.region}-${city.name}`} type="button" onMouseDown={() => pickCity(city, true)}>
                              <strong>{city.name}</strong>
                              <small>{city.region} · {formatUtcOffset(city.tzOffset)}</small>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Advanced Pro Parameters */}
              {showAdvanced && (
                <div className="astro-advanced-grid">
                  <label className="astro-field">
                    <span>宫位制</span>
                    <select value={houseSystem} onChange={(e) => setHouseSystem(e.target.value as HouseSystem)}>
                      {(Object.keys(HOUSE_SYSTEM_LABELS) as HouseSystem[]).map((k) => (
                        <option key={k} value={k}>{HOUSE_SYSTEM_LABELS[k]}</option>
                      ))}
                    </select>
                  </label>
                  <label className="astro-field">
                    <span>黄道制</span>
                    <select value={zodiac} onChange={(e) => setZodiac(e.target.value as ZodiacSystem)}>
                      <option value="tropical">回归黄道 (Tropical · 现代/古典通用)</option>
                      <option value="sidereal">恒星黄道 (Sidereal · Lahiri 岁差)</option>
                    </select>
                  </label>
                  <label className="astro-field">
                    <span>相位容许度</span>
                    <select value={orbPreset} onChange={(e) => setOrbPreset(e.target.value as OrbPreset)}>
                      <option value="tight">严格（收紧容许度）</option>
                      <option value="standard">标准（常规口径）</option>
                      <option value="wide">宽松（放宽容许度）</option>
                    </select>
                  </label>
                  <label className="astro-field">
                    <span>纬度 (°N)</span>
                    <input type="number" step="0.01" value={form.lat} onChange={(e) => setForm((p) => ({ ...p, lat: e.target.value }))} />
                  </label>
                  <label className="astro-field">
                    <span>经度 (°E)</span>
                    <input type="number" step="0.01" value={form.lon} onChange={(e) => setForm((p) => ({ ...p, lon: e.target.value }))} />
                  </label>
                  <label className="astro-field">
                    <span>时区 (UTC)</span>
                    <input type="number" step="0.5" min={-12} max={14} value={form.tzOffset} onChange={(e) => setForm((p) => ({ ...p, tzOffset: e.target.value }))} />
                  </label>
                  <div className="astro-toggle-row">
                    <label>
                      <input type="checkbox" checked={includeExtra} onChange={(e) => setIncludeExtra(e.target.checked)} />
                      <span>显示凯龙星 / 莉莉丝 / 福点</span>
                    </label>
                    <label>
                      <input type="checkbox" checked={includeMinor} onChange={(e) => setIncludeMinor(e.target.checked)} />
                      <span>显示次要相位（45° / 135° / 150°）</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {notice && (
          <div className="astro-toast" role="status">
            {notice}
          </div>
        )}

        {/* Core Two-Column Workspace */}
        <div className="astro-workspace">
          {/* Left: Interactive Wheel + Export Toolbar */}
          <section className="astro-wheel-column">
            <AstrologyWheel
              natal={natal}
              outerChart={mode === "transit" ? transitResult?.transit : mode === "synastry" ? partnerNatal : null}
              outerLabel={mode === "transit" ? "行运" : partnerForm.name || "乙方"}
              crossAspects={mode === "transit" ? transitResult?.crossAspects : mode === "synastry" ? synastryResult?.crossAspects : null}
              selection={selection}
              onSelect={setSelection}
              svgRef={wheelSvgRef}
            />

            <div className="astro-export-panel">
              <div className="astro-export-row">
                <button type="button" className="astro-primary-btn" onClick={exportPng}>
                  导出高清 PNG
                </button>
                <button type="button" className="astro-secondary-btn" onClick={() => void copyShareUrl()}>
                  复制隐私分享链接
                </button>
                <SaveToTimelineButton
                  category="life"
                  chartLabel={natal.input.name}
                  question={`星盘记录 · 太阳${sun.sign.shortName} / 上升${natal.angles.asc.sign.shortName}`}
                  answer={timelineSummaryText}
                />
              </div>

              <div className="astro-prompt-export-row">
                <select
                  aria-label="选择 AI 提示词类型"
                  value={promptKind}
                  onChange={(e) => setPromptKind(e.target.value as typeof promptKind)}
                >
                  <option value="natal">本命盘 AI 提示词</option>
                  <option value="classical">古典占星 AI 提示词</option>
                  {mode === "transit" && <option value="transit">行运盘 AI 提示词</option>}
                  {mode === "synastry" && <option value="synastry">双人合盘 AI 提示词</option>}
                </select>
                <button type="button" className="astro-secondary-btn" onClick={() => void copyAiPrompt()}>
                  复制 AI 提示词
                </button>
                <button type="button" className="astro-chip-btn" onClick={exportMarkdown}>
                  Markdown
                </button>
                <button type="button" className="astro-chip-btn" onClick={exportJson}>
                  JSON
                </button>
              </div>
            </div>
          </section>

          {/* Right: Summary Strip + Interactive Inspector + Data Tabs */}
          <section className="astro-inspector-column">
            {/* Big Three & Four Angles Strip */}
            <div className="astro-pillars-grid">
              <button type="button" className="astro-pillar-chip" onClick={() => setSelection({ kind: "planet", planet: sun, ring: "inner" })}>
                <span>☉ 太阳</span>
                <strong>{sun.sign.name} {sun.formattedDegree}</strong>
                <small>第 {sun.house} 宫 · {sun.dignityLabel}</small>
              </button>
              <button type="button" className="astro-pillar-chip" onClick={() => setSelection({ kind: "planet", planet: moon, ring: "inner" })}>
                <span>☽ 月亮</span>
                <strong>{moon.sign.name} {moon.formattedDegree}</strong>
                <small>第 {moon.house} 宫 · {moon.dignityLabel}</small>
              </button>
              <button type="button" className="astro-pillar-chip" onClick={() => setSelection({ kind: "angle", angleId: "asc" })}>
                <span>AC 上升</span>
                <strong>{natal.angles.asc.sign.name} {natal.angles.asc.formattedDegree}</strong>
                <small>命主 {natal.chartRuler.modern.name} 飞 {natal.chartRuler.modern.house} 宫</small>
              </button>
              <button type="button" className="astro-pillar-chip" onClick={() => setSelection({ kind: "angle", angleId: "mc" })}>
                <span>MC 中天</span>
                <strong>{natal.angles.mc.sign.name} {natal.angles.mc.formattedDegree}</strong>
                <small>{natal.sect === "day" ? "日生盘" : "夜生盘"} · {natal.houseSystemName.split(" ")[0]}</small>
              </button>
            </div>

            {/* Live Click-to-Read Card */}
            <article className="astro-read-card" aria-live="polite">
              <div className="astro-read-card-head">
                <div>
                  <span className="astro-read-tag">{selectedReadCard.tag}</span>
                  <h3>{selectedReadCard.title}</h3>
                  <small>{selectedReadCard.subtitle}</small>
                </div>
                <CopyButton text={selectedReadCard.copyText} label="复制解读" />
              </div>
              <p>{selectedReadCard.body}</p>
            </article>

            {/* Detailed Tabs */}
            <div className="astro-tabs" role="tablist" aria-label="星盘数据分栏">
              <button type="button" role="tab" aria-selected={activeTab === "quick"} className={activeTab === "quick" ? "active" : ""} onClick={() => setActiveTab("quick")}>
                快速解读
              </button>
              <button type="button" role="tab" aria-selected={activeTab === "planets"} className={activeTab === "planets" ? "active" : ""} onClick={() => setActiveTab("planets")}>
                行星落点 ({natal.planets.length})
              </button>
              <button type="button" role="tab" aria-selected={activeTab === "houses"} className={activeTab === "houses" ? "active" : ""} onClick={() => setActiveTab("houses")}>
                十二宫飞宫
              </button>
              <button type="button" role="tab" aria-selected={activeTab === "aspects"} className={activeTab === "aspects" ? "active" : ""} onClick={() => setActiveTab("aspects")}>
                {mode === "natal" ? `本命相位 (${natal.aspects.length})` : mode === "transit" ? `行运相位 (${transitResult?.crossAspects.length ?? 0})` : `比较相位 (${synastryResult?.crossAspects.length ?? 0})`}
              </button>
              <button type="button" role="tab" aria-selected={activeTab === "classical"} className={activeTab === "classical" ? "active" : ""} onClick={() => setActiveTab("classical")}>
                统计与古典
              </button>
              {mode === "transit" && (
                <button type="button" role="tab" aria-selected={activeTab === "timeline"} className={activeTab === "timeline" ? "active" : ""} onClick={() => setActiveTab("timeline")}>
                  90 天行运 ({transitTimeline.length})
                </button>
              )}
              {mode === "synastry" && (
                <button type="button" role="tab" aria-selected={activeTab === "synastry_houses"} className={activeTab === "synastry_houses" ? "active" : ""} onClick={() => setActiveTab("synastry_houses")}>
                  合盘落宫
                </button>
              )}
            </div>

            <div className="astro-tab-panel">
              {activeTab === "quick" && (
                <div className="astro-quick-list">
                  {quickCards.map((card) => (
                    <div key={card.key} className="astro-quick-item">
                      <div className="astro-quick-item-head">
                        <span>{card.tag}</span>
                        <strong>{card.title}</strong>
                        <CopyButton text={card.copyText} label="复制" />
                      </div>
                      <p>{card.body}</p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "planets" && (
                <div className="astro-table-wrap">
                  <table className="astro-table">
                    <thead>
                      <tr>
                        <th>星体</th>
                        <th>星座度数</th>
                        <th>落宫</th>
                        <th>状态</th>
                        <th>庙旺</th>
                        <th>掌管宫</th>
                      </tr>
                    </thead>
                    <tbody>
                      {natal.planets.map((p) => {
                        const isSel = selection?.kind === "planet" && selection.ring === "inner" && selection.planet.id === p.id;
                        return (
                          <tr
                            key={p.id}
                            className={isSel ? "is-selected" : ""}
                            onClick={() => setSelection({ kind: "planet", planet: p, ring: "inner" })}
                          >
                            <td><strong>{p.glyph} {p.name}</strong></td>
                            <td>{p.sign.glyph} {p.fullPosition}</td>
                            <td>第 {p.house} 宫</td>
                            <td>{p.retrograde ? <span className="astro-retro-badge">R 逆行</span> : "顺行"}</td>
                            <td><span className={`astro-dig-badge is-${p.dignity}`}>{p.dignityLabel}</span></td>
                            <td>{p.ruledHouses.length ? p.ruledHouses.join(" / ") : "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === "houses" && (
                <div className="astro-table-wrap">
                  <table className="astro-table">
                    <thead>
                      <tr>
                        <th>宫位</th>
                        <th>宫头落座</th>
                        <th>宫主星飞宫</th>
                        <th>宫内星体</th>
                      </tr>
                    </thead>
                    <tbody>
                      {natal.houses.map((h) => {
                        const isSel = selection?.kind === "house" && selection.house === h.house;
                        const names = h.planetsInHouse
                          .map((id) => natal.planets.find((p) => p.id === id))
                          .filter(Boolean)
                          .map((p) => `${p!.glyph}${p!.name}`)
                          .join(" ");
                        return (
                          <tr
                            key={h.house}
                            className={isSel ? "is-selected" : ""}
                            onClick={() => setSelection({ kind: "house", house: h.house })}
                          >
                            <td><strong>第 {h.house} 宫</strong></td>
                            <td>{h.sign.glyph} {h.sign.name} {h.formattedDegree}</td>
                            <td>{h.rulerName} → 第 {h.rulerHouse} 宫</td>
                            <td>{names || "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === "aspects" && (
                <div className="astro-table-wrap">
                  <table className="astro-table">
                    <thead>
                      <tr>
                        <th>星体 A</th>
                        <th>相位</th>
                        <th>星体 B</th>
                        <th>容许度</th>
                        <th>状态</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(mode === "natal"
                        ? natal.aspects
                        : mode === "transit"
                          ? transitResult?.crossAspects ?? []
                          : synastryResult?.crossAspects ?? []
                      ).slice(0, 40).map((asp) => {
                        const isSel = selection?.kind === "aspect" && selection.aspect.id === asp.id;
                        return (
                          <tr
                            key={asp.id}
                            className={isSel ? "is-selected" : ""}
                            onClick={() => setSelection({ kind: "aspect", aspect: asp })}
                          >
                            <td>{asp.pointAGlyph} {asp.pointAName}</td>
                            <td><span className={`astro-asp-badge is-${asp.nature}`}>{asp.glyph} {asp.name}</span></td>
                            <td>{asp.pointBGlyph} {asp.pointBName}</td>
                            <td>{asp.orbFormatted}</td>
                            <td>{asp.applying === true ? "入相" : asp.applying === false ? "出相" : "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === "classical" && (
                <div className="astro-classical-box">
                  <div className="astro-balance-grid">
                    <div>
                      <h4>四元素分布（十主行星）</h4>
                      {Object.values(natal.balance.elements).map((el) => (
                        <div key={el.label} className="astro-bar-row">
                          <span>{el.label}（{el.count}）</span>
                          <div className="astro-bar-track"><i style={{ width: `${Math.max(6, el.percent)}%` }} /></div>
                          <em>{el.percent}%</em>
                        </div>
                      ))}
                    </div>
                    <div>
                      <h4>三模式分布</h4>
                      {Object.values(natal.balance.modalities).map((m) => (
                        <div key={m.label} className="astro-bar-row">
                          <span>{m.label}（{m.count}）</span>
                          <div className="astro-bar-track"><i style={{ width: `${Math.max(6, m.percent)}%` }} /></div>
                          <em>{m.percent}%</em>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="astro-hemisphere-strip">
                    <span>北半球（1–6 宫内在）<strong>{natal.balance.hemispheres.north} 星</strong></span>
                    <span>南半球（7–12 宫社会）<strong>{natal.balance.hemispheres.south} 星</strong></span>
                    <span>东半球（自主掌控）<strong>{natal.balance.hemispheres.east} 星</strong></span>
                    <span>西半球（关系协作）<strong>{natal.balance.hemispheres.west} 星</strong></span>
                  </div>

                  <div className="astro-patterns-block">
                    <h4>检出相位格局与群星</h4>
                    {natal.patterns.length ? (
                      <ul>
                        {natal.patterns.map((pt) => (
                          <li key={pt.id}><strong>{pt.name}</strong>：{pt.summary}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="astro-muted">当前容许度下未检出大三角、T 三角或三星以上群星。</p>
                    )}
                  </div>

                  <div className="astro-patterns-block">
                    <h4>古典互容与昼夜得时</h4>
                    <p><strong>{natal.sectLabel}</strong> · 古典命主星：<strong>{natal.chartRuler.traditional.name}</strong>（{natal.chartRuler.traditional.fullPosition}，第 {natal.chartRuler.traditional.house} 宫，{natal.chartRuler.traditional.dignityLabel}）</p>
                    {natal.receptions.length ? (
                      <ul>
                        {natal.receptions.map((r, i) => <li key={i}>{r.description}</li>)}
                      </ul>
                    ) : (
                      <p className="astro-muted">七大古典行星之间未检出标准入庙互容。</p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "timeline" && mode === "transit" && (
                <div className="astro-timeline-list">
                  {transitTimeline.length ? (
                    transitTimeline.map((ev, idx) => (
                      <div key={`${ev.date}-${ev.transitPlanet}-${ev.natalTarget}-${idx}`} className={`astro-tl-item is-${ev.significance}`}>
                        <span className="astro-tl-date">{ev.date}</span>
                        <div>
                          <strong>
                            行运 {ev.transitGlyph}{ev.transitPlanet} {ev.aspectGlyph}{ev.aspectName} 本命 {ev.natalGlyph}{ev.natalTarget}
                            <em>（误差 {ev.orb}°）</em>
                          </strong>
                          <p>{ev.note}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="astro-muted">未来 90 天内无高权重慢行星精确触发本命核心星点。</p>
                  )}
                </div>
              )}

              {activeTab === "synastry_houses" && mode === "synastry" && synastryResult && (
                <div className="astro-synastry-houses">
                  {synastryResult.highlights.length > 0 && (
                    <div className="astro-patterns-block">
                      <h4>双人比较盘核心亮点</h4>
                      <ul>
                        {synastryResult.highlights.map((h, i) => <li key={i}>{h}</li>)}
                      </ul>
                    </div>
                  )}
                  <div className="astro-balance-grid">
                    <div>
                      <h4>{synastryResult.personB.input.name} 行星落入 {synastryResult.personA.input.name} 宫位</h4>
                      <ul className="astro-overlay-list">
                        {synastryResult.bInAHouses.map((x) => (
                          <li key={`ba-${x.planetName}`}><span>{x.glyph} {x.planetName}（{x.signName}）</span><strong>第 {x.house} 宫</strong></li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4>{synastryResult.personA.input.name} 行星落入 {synastryResult.personB.input.name} 宫位</h4>
                      <ul className="astro-overlay-list">
                        {synastryResult.aInBHouses.map((x) => (
                          <li key={`ab-${x.planetName}`}><span>{x.glyph} {x.planetName}（{x.signName}）</span><strong>第 {x.house} 宫</strong></li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Built-in Zhiwei AI 问盘 Section */}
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
                            chartLabel={natal.input.name}
                            question={messages[idx - 1]?.content || `${natal.input.name} 星盘问盘`}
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
      </div>

      <MobileAiFloatButton targetId="astro-ai-chat" />
    </main>
  );
}
