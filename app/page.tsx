"use client";

import type { CSSProperties, FormEvent } from "react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createTextPacer, extractClientTextDelta, resizeChatComposer, scrollChatToBottom } from "../lib/client/stream-text";
import { persistChatHistory, type ChatHistoryMessage } from "../lib/client/chat-history";
import { buildChatFingerprint, clearChatDraft, loadChatDraft, saveChatDraft } from "../lib/client/chat-memory";
import { checkChatSafety } from "../lib/chat-safety";
import { detectChartPatterns } from "../lib/ziwei/patterns";
import {
  questionPalaceName,
  serializeZiweiChartForChat as serializeChartForChat,
} from "../lib/ziwei/chat-serialize";
import {
  calculateTrueSolarTime,
  formatSolarDateOnly,
  trueSolarDescription,
  type SolarDateParts,
  type TrueSolarTime,
} from "../lib/true-solar-time";
import { CITY_LONGITUDES, findCityLongitude, formatLongitude } from "../lib/city-longitude";
import { starNote } from "../lib/ziwei/star-notes";
import { displayPalaceName, samePalaceName } from "../lib/ziwei/palace-names";
import AccountPanel from "./components/AccountPanel";
import AnnouncementPanel from "./components/AnnouncementPanel";
import FeedbackPanel from "./components/FeedbackPanel";
import AiAnswerDisclaimer from "./components/AiAnswerDisclaimer";
import LandingOverlay from "./components/LandingOverlay";
import VipFeatureStrip from "./components/VipFeatureStrip";
import FormattedAiAnswer from "./components/FormattedAiAnswer";
import ChatHeadControls from "./components/ChatHeadControls";
import type { AiProfileSelection } from "./components/AiModelPicker";
import ThemeToggle from "./components/ThemeToggle";
import ChartPosterModal from "./components/ChartPosterModal";
import VipSynastryModal from "./components/VipSynastryModal";
import CopyButton from "./components/CopyButton";
import SaveToTimelineButton from "./components/SaveToTimelineButton";
import PalaceDetailDrawer from "./components/PalaceDetailDrawer";
import AiCompanionPet from "./components/AiCompanionPet";
import PanelCollapseBar from "./components/PanelCollapseBar";
import MobileAiFloatButton from "./components/MobileAiFloatButton";
import { saveSharedBirth, loadSharedBirth } from "../lib/client/shared-birth";

let iztroModulePromise: Promise<typeof import("iztro")> | null = null;
function loadIztro() {
  iztroModulePromise ??= import("iztro");
  return iztroModulePromise;
}

let lunarModulePromise: Promise<typeof import("lunar-typescript")> | null = null;
function loadLunar() {
  lunarModulePromise ??= import("lunar-typescript");
  return lunarModulePromise;
}

type StarData = {
  name: string;
  type: string;
  scope: string;
  brightness?: string;
  mutagen?: string;
};

type PalaceData = {
  index: number;
  name: string;
  isBodyPalace: boolean;
  isOriginalPalace: boolean;
  heavenlyStem: string;
  earthlyBranch: string;
  majorStars: StarData[];
  minorStars: StarData[];
  adjectiveStars: StarData[];
  changsheng12: string;
  boshi12: string;
  jiangqian12: string;
  suiqian12: string;
  decadal: {
    range: [number, number];
    heavenlyStem: string;
    earthlyBranch: string;
  };
  ages: number[];
};

type HoroscopeItem = {
  index: number;
  name: string;
  heavenlyStem: string;
  earthlyBranch: string;
  palaceNames: string[];
  mutagen: string[];
  stars?: StarData[][];
};

type HoroscopeData = {
  solarDate: string;
  lunarDate: string;
  decadal: HoroscopeItem;
  age: HoroscopeItem & { nominalAge: number };
  yearly: HoroscopeItem;
  monthly: HoroscopeItem;
  daily: HoroscopeItem;
  hourly: HoroscopeItem;
};

type SurroundData = {
  target: PalaceData;
  opposite: PalaceData;
  wealth: PalaceData;
  career: PalaceData;
};

type ChartData = {
  gender: string;
  solarDate: string;
  lunarDate: string;
  chineseDate: string;
  time: string;
  timeRange: string;
  timeBasis: string;
  sign: string;
  zodiac: string;
  earthlyBranchOfSoulPalace: string;
  earthlyBranchOfBodyPalace: string;
  soul: string;
  body: string;
  fiveElementsClass: string;
  palaces: PalaceData[];
  horoscope: (date?: string | Date, timeIndex?: number) => HoroscopeData;
  surroundedPalaces: (index: number) => SurroundData;
};

type FormState = {
  chartType: "ziwei";
  name: string;
  calendar: "solar" | "lunar";
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  gender: "男" | "女";
  isLeap: boolean;
  fixLeap: boolean;
  trueSolar: boolean;
  birthPlace: string;
  longitude: string;
  algorithm: "default" | "zhongzhou";
  yearDivide: "normal" | "exact";
  dayDivide: "current" | "forward";
};

type ChatMessage = ChatHistoryMessage;

type SavedChartForm = FormState & {
  synastry?: boolean;
  companion?: FormState;
};

type SavedChart = {
  id: string;
  label: string;
  form: SavedChartForm;
  createdAt: string;
  updatedAt: string;
};

type SharedChart = {
  token: string;
  chartType: string;
  label: string;
  viewCount: number;
  sharePath: string;
  createdAt: string;
  expiresAt: string;
};

type SynastryAxis = {
  title: string;
  leftName: string;
  leftStars: string;
  rightName: string;
  rightStars: string;
  reading: string;
};

type SynastryAnalysis = {
  axes: SynastryAxis[];
  highlights: string[];
  caveat: string;
  timing: SynastryTiming[];
};

type SynastryTiming = {
  label: string;
  decadal: string;
  decadalPalace: string;
  yearly: string;
  yearlyPalace: string;
  nominalAge: number | null;
};

const DEFAULT_FORM: FormState = {
  chartType: "ziwei",
  name: "",
  calendar: "solar",
  year: "1990",
  month: "5",
  day: "20",
  hour: "14",
  minute: "0",
  gender: "男",
  isLeap: false,
  fixLeap: true,
  trueSolar: false,
  birthPlace: "",
  longitude: "120",
  algorithm: "default",
  yearDivide: "normal",
  dayDivide: "current",
};

const DEFAULT_COMPANION_FORM: FormState = {
  ...DEFAULT_FORM,
  name: "乙方命盘",
  year: "1992",
  month: "8",
  day: "18",
  hour: "10",
  gender: "女",
};

function ziweiDraftFingerprint(form: FormState, hasCompanion: boolean) {
  return buildChatFingerprint({
    kind: "ziwei",
    calendar: form.calendar,
    year: form.year,
    month: form.month,
    day: form.day,
    hour: form.hour,
    minute: form.minute,
    gender: form.gender,
    isLeap: form.isLeap,
    fixLeap: form.fixLeap,
    trueSolar: form.trueSolar,
    longitude: form.longitude,
    algorithm: form.algorithm,
    yearDivide: form.yearDivide,
    dayDivide: form.dayDivide,
    hasCompanion,
  });
}

const TIME_LABELS = [
  "早子 · 00:00–01:00",
  "丑 · 01:00–03:00",
  "寅 · 03:00–05:00",
  "卯 · 05:00–07:00",
  "辰 · 07:00–09:00",
  "巳 · 09:00–11:00",
  "午 · 11:00–13:00",
  "未 · 13:00–15:00",
  "申 · 15:00–17:00",
  "酉 · 17:00–19:00",
  "戌 · 19:00–21:00",
  "亥 · 21:00–23:00",
  "晚子 · 23:00–24:00",
];

function formatDateInput(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const GRID_POSITION: Record<string, CSSProperties> = {
  巳: { gridColumn: 1, gridRow: 1 },
  午: { gridColumn: 2, gridRow: 1 },
  未: { gridColumn: 3, gridRow: 1 },
  申: { gridColumn: 4, gridRow: 1 },
  辰: { gridColumn: 1, gridRow: 2 },
  酉: { gridColumn: 4, gridRow: 2 },
  卯: { gridColumn: 1, gridRow: 3 },
  戌: { gridColumn: 4, gridRow: 3 },
  寅: { gridColumn: 1, gridRow: 4 },
  丑: { gridColumn: 2, gridRow: 4 },
  子: { gridColumn: 3, gridRow: 4 },
  亥: { gridColumn: 4, gridRow: 4 },
};

const BRANCH_CENTER: Record<string, { x: number; y: number }> = {
  巳: { x: 100, y: 100 },
  午: { x: 150, y: 100 },
  未: { x: 250, y: 100 },
  申: { x: 300, y: 100 },
  酉: { x: 300, y: 150 },
  戌: { x: 300, y: 250 },
  亥: { x: 300, y: 300 },
  子: { x: 250, y: 300 },
  丑: { x: 150, y: 300 },
  寅: { x: 100, y: 300 },
  卯: { x: 100, y: 250 },
  辰: { x: 100, y: 150 },
};

const PALACE_TOPICS = [
  { label: "事业路径", palace: "官禄", mark: "业" },
  { label: "财务节奏", palace: "财帛", mark: "财" },
  { label: "关系模式", palace: "夫妻", mark: "合" },
  { label: "自我性格", palace: "命宫", mark: "命" },
];

const CHAT_PRESETS = [
  { label: "判断命主信息", question: "请结合我的命宫、身宫、三方四正、生年四化与前几步大限节点，直接判断我的先天性格底色、行事特征、人生关键重心与过往阶段特点。", palace: "命宫", mark: "像" },
  { label: "整体命格与性格", question: "请结合命宫和三方四正，分析我的整体命格与性格优势。", palace: "命宫", mark: "命" },
  { label: "事业方向", question: "我的事业方向、工作方式和适合发挥的能力是什么？", palace: "官禄", mark: "业" },
  { label: "财务节奏", question: "我的财务模式如何？请分析资源来源、积累方式与需要留意的风险。", palace: "财帛", mark: "财" },
  { label: "感情关系", question: "请结合夫妻宫与福德宫，分析我的感情互动模式和关系课题。", palace: "夫妻", mark: "合" },
  { label: "当前运势", question: "请结合当前大限与流年，分析我现阶段的重点、机会与注意事项。", palace: "命宫", mark: "运" },
  { label: "外部发展", question: "我适合在熟悉环境深耕，还是向外地、跨行业或新平台发展？", palace: "迁移", mark: "迁" },
  { label: "健康精力", question: "请结合疾厄宫与命身宫，分析我的体质倾向、精力分配与身心保养重点。", palace: "疾厄", mark: "疾" },
  { label: "贵人助力", question: "我的命盘中主要见哪些贵人星？在与人合作或向外求助时有哪些优势？", palace: "迁移", mark: "贵" },
];


const PALACE_CONTEXTS: Record<string, string> = {
  命宫: "落在命宫，主要反映性格、判断习惯与面对事情的基本方式。",
  兄弟: "落在兄弟宫，主要观察同辈关系、分工方式与能否获得实际支持。",
  夫妻: "落在夫妻宫，主要观察亲密关系中的期待、表达和相处节奏。",
  子女: "落在子女宫，可看亲子互动，也可延伸到创意、作品和带领后辈的方式。",
  财帛: "落在财帛宫，重点是取得、配置与保存资源的方式，不等同于财富多少。",
  疾厄: "落在疾厄宫，只适合观察压力反应与生活节奏，不能据此诊断疾病。",
  迁移: "落在迁移宫，重点是外部环境、异地发展及面对陌生场景的表现。",
  朋友: "落在朋友宫，主要观察合作对象、社交网络与团队中的角色。",
  朋友宫: "落在朋友宫，主要观察合作对象、社交网络与团队中的角色。",
  官禄: "落在官禄宫，主要反映职责、工作方法、组织位置和职业选择。",
  田宅: "落在田宅宫，重点是居住、家庭安排、长期积累与稳定基础。",
  福德: "落在福德宫，主要观察内在需求、恢复方式和长期满足感。",
  父母: "落在父母宫，可看与长辈、师长、制度和学习资源的互动。",
};

function starModifier(star: StarData) {
  const parts: string[] = [];
  if (star.brightness) {
    if (/庙|旺/.test(star.brightness)) {
      parts.push(`${star.brightness}表示这颗星的特点较容易直接发挥，但不等于结果自然有利。`);
    } else if (/陷|不/.test(star.brightness)) {
      parts.push(`${star.brightness}表示发挥时较费力或容易出现偏差，不等于一定不利。`);
    } else {
      parts.push(`亮度为${star.brightness}，实际表现仍要和同宫星曜、三方四正一起判断。`);
    }
  }
  const mutagenNotes: Record<string, string> = {
    禄: "化禄会加强资源、获得感与保留倾向，也要留意是否过度依赖已有条件。",
    权: "化权会加强主导、执行与责任，也可能提高控制感和压力。",
    科: "化科会加强学习、专业表达与信誉，重点是把能力转成可核对的成果。",
    忌: "化忌会使这个主题更容易卡住、反复或投入较多，需要具体处理而非回避。",
  };
  if (star.mutagen) parts.push(mutagenNotes[star.mutagen] ?? `本星化${star.mutagen}，需结合所在宫位判断作用。`);
  return parts.join("");
}

const StarReadingCard = memo(function StarReadingCard({ star, palace }: { star: StarData; palace: PalaceData }) {
  const note = starNote(star.name);
  const tags = ["主星", star.brightness ? `亮度 · ${star.brightness}` : "", star.mutagen ? `生年化${star.mutagen}` : ""].filter(Boolean);
  const modifier = starModifier(star);
  return (
    <article className="star-reading">
      <div className="star-reading-body">
        <div className="star-reading-head"><strong>{star.name}</strong><span>{tags.join(" · ")}</span></div>
        <p className="star-reading-summary">{note.summary}</p>
        <p className="star-reading-context"><b>宫位作用 · {displayPalaceName(palace.name)}</b>{PALACE_CONTEXTS[displayPalaceName(palace.name)] ?? `落在${displayPalaceName(palace.name)}，需将星曜本义放回本宫主题理解。`}{modifier && <span>{modifier}</span>}</p>
      </div>
    </article>
  );
});

function datePartsFromSolar(solar: { getYear(): number; getMonth(): number; getDay(): number; getHour(): number; getMinute(): number }): SolarDateParts {
  return {
    year: solar.getYear(),
    month: solar.getMonth(),
    day: solar.getDay(),
    hour: solar.getHour(),
    minute: solar.getMinute(),
  };
}

async function inputSolarParts(form: FormState): Promise<SolarDateParts> {
  const year = Number(form.year);
  const month = Number(form.month);
  const day = Number(form.day);
  const hour = Number(form.hour);
  const minute = Number(form.minute);
  if (![year, month, day, hour, minute].every(Number.isFinite)) {
    return { year: 2000, month: 1, day: 1, hour: 12, minute: 0 };
  }
  if (form.calendar === "lunar") {
    const { Lunar } = await loadLunar();
    const lunarMonth = form.isLeap ? -month : month;
    return datePartsFromSolar(Lunar.fromYmdHms(year, lunarMonth, day, hour, minute, 0).getSolar());
  }
  return { year, month, day, hour, minute };
}

async function trueSolarDetails(form: FormState): Promise<{ local: SolarDateParts; corrected: SolarDateParts; trueSolar: TrueSolarTime | null }> {
  const local = await inputSolarParts(form);
  if (!form.trueSolar) return { local, corrected: local, trueSolar: null };
  try {
    const corrected = calculateTrueSolarTime(local, form.longitude);
    return { local, corrected, trueSolar: corrected };
  } catch {
    return { local, corrected: local, trueSolar: null };
  }
}

function timeIndexFromMinutes(value: number) {
  let total = value;

  total = ((total % 1440) + 1440) % 1440;
  if (total >= 1380) return 12;
  if (total < 60) return 0;
  return Math.floor((total - 60) / 120) + 1;
}

async function getTimeIndex(form: FormState) {
  const details = await trueSolarDetails(form);
  return timeIndexFromMinutes(details.corrected.hour * 60 + details.corrected.minute);
}

async function createChart(form: FormState): Promise<ChartData> {
  const year = Number(form.year);
  const month = Number(form.month);
  const day = Number(form.day);
  const hour = Number(form.hour);
  const minute = Number(form.minute);

  if (!year || year < 1900 || year > 2099) throw new Error("年份请填写 1900–2099");
  if (!month || month < 1 || month > 12) throw new Error("月份请填写 1–12");
  if (!day || day < 1 || day > 31) throw new Error("日期格式不正确");
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) throw new Error("时间格式不正确");

  const { astro } = await loadIztro();
  astro.config({
    algorithm: form.algorithm,
    yearDivide: form.yearDivide,
    horoscopeDivide: form.yearDivide,
    dayDivide: form.dayDivide,
    ageDivide: "normal",
  });

  const details = await trueSolarDetails(form);
  if (form.trueSolar && !details.trueSolar) {
    const longitude = Number(form.longitude);
    if (!Number.isFinite(longitude) || longitude < 73 || longitude > 135) throw new Error("经度请填写 73–135（东经）");
  }
  const timeIndex = timeIndexFromMinutes(details.corrected.hour * 60 + details.corrected.minute);
  let result: unknown;
  if (form.trueSolar) {
    const { Solar } = await loadLunar();
    const correctedSolar = Solar.fromYmdHms(details.corrected.year, details.corrected.month, details.corrected.day, details.corrected.hour, details.corrected.minute, 0);
    if (form.calendar === "lunar") {
      const lunar = correctedSolar.getLunar();
      const lunarDate = `${lunar.getYear()}-${Math.abs(lunar.getMonth())}-${lunar.getDay()}`;
      result = astro.byLunar(lunarDate, timeIndex, form.gender, lunar.getMonth() < 0, form.fixLeap, "zh-CN");
    } else {
      result = astro.bySolar(formatSolarDateOnly(details.corrected), timeIndex, form.gender, form.fixLeap, "zh-CN");
    }
  } else {
    const date = `${year}-${month}-${day}`;
    result = form.calendar === "solar"
      ? astro.bySolar(date, timeIndex, form.gender, form.fixLeap, "zh-CN")
      : astro.byLunar(date, timeIndex, form.gender, form.isLeap, form.fixLeap, "zh-CN");
  }

  const chart = result as ChartData;
  return {
    ...chart,
    timeBasis: details.trueSolar ? trueSolarDescription(details.trueSolar, form.longitude) : "北京时间（东八区）",
  };
}

function allStars(palace: PalaceData) {
  return [...palace.majorStars, ...palace.minorStars, ...palace.adjectiveStars];
}

function starNames(palace: PalaceData) {
  return palace.majorStars.map((star) => star.name).join("、") || "空宫（借对宫参考）";
}

function palaceByName(chart: ChartData, name: string) {
  return chart.palaces.find((palace) => samePalaceName(palace.name, name)) ?? chart.palaces[0];
}

function synastryAxis(title: string, left: PalaceData, right: PalaceData, reading: string): SynastryAxis {
  return {
    title,
    leftName: `${displayPalaceName(left.name)} · ${left.heavenlyStem}${left.earthlyBranch}`,
    leftStars: starNames(left),
    rightName: `${displayPalaceName(right.name)} · ${right.heavenlyStem}${right.earthlyBranch}`,
    rightStars: starNames(right),
    reading,
  };
}

function timingPalaceName(chart: ChartData, index: number) {
  return displayPalaceName(chart.palaces.find((palace) => palace.index === index)?.name ?? "未知宫位");
}

function synastryTiming(label: string, chart: ChartData, horoscope: HoroscopeData | null): SynastryTiming {
  if (!horoscope) {
    return {
      label,
      decadal: "未取得",
      decadalPalace: "—",
      yearly: "未取得",
      yearlyPalace: "—",
      nominalAge: null,
    };
  }
  return {
    label,
    decadal: horoscope.decadal.name,
    decadalPalace: timingPalaceName(chart, horoscope.decadal.index),
    yearly: horoscope.yearly.name,
    yearlyPalace: timingPalaceName(chart, horoscope.yearly.index),
    nominalAge: horoscope.age.nominalAge,
  };
}

function analyzeSynastry(
  leftChart: ChartData,
  rightChart: ChartData,
  leftHoroscope: HoroscopeData | null,
  rightHoroscope: HoroscopeData | null,
): SynastryAnalysis {
  const leftLife = palaceByName(leftChart, "命宫");
  const rightLife = palaceByName(rightChart, "命宫");
  const leftRelationship = palaceByName(leftChart, "夫妻");
  const rightRelationship = palaceByName(rightChart, "夫妻");
  const leftWellbeing = palaceByName(leftChart, "福德");
  const rightWellbeing = palaceByName(rightChart, "福德");
  const leftMove = palaceByName(leftChart, "迁移");
  const rightMove = palaceByName(rightChart, "迁移");
  const leftCareer = palaceByName(leftChart, "官禄");
  const rightCareer = palaceByName(rightChart, "官禄");
  const axes = [
    synastryAxis("核心互动 · 命宫对命宫", leftLife, rightLife, "先看两人的先天表达与做事节奏，理解差异如何变成互补或摩擦。"),
    synastryAxis("亲密关系 · 夫妻宫互照", leftRelationship, rightRelationship, "夫妻宫只作为关系入口，还要回到双方命宫与福德宫，区分期待、互动和阶段触发。"),
    synastryAxis("内在需求 · 福德宫互照", leftWellbeing, rightWellbeing, "福德宫提示两人在安全感、休息方式和情绪消化上的需要，适合用来发现相处边界。"),
    synastryAxis("共同生活 · 迁移宫互照", leftMove, rightMove, "迁移宫观察外部环境与共同行动，适合讨论异地、出行、换城市或一起面对变化的方式。"),
    synastryAxis("现实协作 · 官禄宫互照", leftCareer, rightCareer, "官禄宫比较职责、组织与工作节奏，可用于分工讨论，不直接等同于关系成败。"),
  ];
  const highlights = [
    leftLife.majorStars[0] && rightLife.majorStars[0] ? `双方命宫主星分别为${leftLife.majorStars[0].name}与${rightLife.majorStars[0].name}，先从表达方式差异开始观察。` : "至少一方命宫为空宫，应借对宫并合看三方四正。",
    leftRelationship.majorStars[0] && rightRelationship.majorStars[0] ? `双方夫妻宫都有可核对的主星证据：${leftRelationship.majorStars[0].name} / ${rightRelationship.majorStars[0].name}。` : "夫妻宫主星信息不完整，不适合直接下关系结论。",
  ];
  const timing = [
    synastryTiming("甲方", leftChart, leftHoroscope),
    synastryTiming("乙方", rightChart, rightHoroscope),
  ];
  return {
    axes,
    highlights,
    timing,
    caveat: "合盘同时比较双方本命与同一日期下的大限、流年。运限只能说明阶段性着力点，不给匹配分数，也不把关系结果说成必然；出生时间、排盘口径和流派差异都会影响判断。",
  };
}

function localFallback(question: string, chart: ChartData) {
  const palaceName = questionPalaceName(question);
  const palace = chart.palaces.find((item) => samePalaceName(item.name, palaceName)) ?? chart.palaces[0];
  const surround = chart.surroundedPalaces(palace.index);
  const majorEvidence = starNames(palace);
  const mutagenEvidence = allStars(palace).filter((star) => star.mutagen).map((star) => `${star.name}化${star.mutagen}`).join("、") || "本宫无生年四化";
  const linkedStars = [surround.target, surround.wealth, surround.career, surround.opposite]
    .flatMap((item) => item.majorStars.map((star) => star.name))
    .join("、") || "三方四正无主星";
  const mainNote = palace.majorStars[0]
    ? (() => {
        const note = starNote(palace.majorStars[0].name);
        return `${note.summary} 可发挥：${note.strengths} 留意：${note.watch}`;
      })()
    : "本宫为空宫，应借对宫主星并结合三方，不宜把空宫理解成没有这方面的人生课题。";

  return `【本地规则摘要】\n${displayPalaceName(palace.name)}在${palace.heavenlyStem}${palace.earthlyBranch}，主星为${majorEvidence}；${mutagenEvidence}。\n\n【盘上依据】\n三方四正会见：${linkedStars}。\n\n【可供观察】\n${mainNote}\n\n当前无法连接 AI，因此先返回可核对的本地摘要；它不会代替完整的倪派综合解读。`;
}

function localSynastryFallback(analysis: SynastryAnalysis) {
  const axisText = analysis.axes.slice(0, 3).map((axis) => `【${axis.title}】\n甲方：${axis.leftName}，主星${axis.leftStars}\n乙方：${axis.rightName}，主星${axis.rightStars}\n${axis.reading}`).join("\n\n");
  const timingText = analysis.timing.map((item) => `${item.label}：大限${item.decadal}落${item.decadalPalace}；流年${item.yearly}落${item.yearlyPalace}${item.nominalAge ? `；虚岁${item.nominalAge}` : ""}。`).join("\n");
  return `【合盘本地摘要】\n${analysis.highlights.join("\n")}\n\n【双方当前运限】\n${timingText}\n\n【交叉依据】\n${axisText}\n\n【不确定性】\n${analysis.caveat}`;
}

const PalaceCell = memo(function PalaceCell({
  palace,
  selected,
  onSelect,
  scope,
  horoscope,
  relation,
}: {
  palace: PalaceData;
  selected: boolean;
  onSelect: (index: number) => void;
  scope: "natal" | "yearly";
  horoscope: HoroscopeData | null;
  relation?: "target" | "opposite" | "wealth" | "career" | null;
}) {
  const dynamicStars = scope === "yearly" ? horoscope?.yearly.stars?.[palace.index] ?? [] : [];
  const isYearly = scope === "yearly" && horoscope?.yearly.index === palace.index;
  const isDecadal = scope === "yearly" && horoscope?.decadal.index === palace.index;
  const yearlyName = displayPalaceName(horoscope?.yearly.palaceNames?.[palace.index] ?? "");
  const relationClass = relation ? `is-sanfang is-${relation}` : "";

  return (
    <button
      type="button"
      className={`palace-cell ${selected ? "is-selected" : ""} ${relationClass} ${isYearly ? "is-yearly" : ""}`}
      style={GRID_POSITION[palace.earthlyBranch]}
      onClick={() => onSelect(palace.index)}
      aria-pressed={selected}
       aria-label={`${displayPalaceName(palace.name)}，${palace.heavenlyStem}${palace.earthlyBranch}，星曜：${allStars(palace).map((star) => star.name).join("、") || "空宫"}`}
    >
      <span className="palace-topline">
        <span className="stem-branch">{palace.heavenlyStem}{palace.earthlyBranch}</span>
        <span className="palace-flags">
          {relation === "target" && <i className="flag-sanfang flag-target" title="当前所选本宫">本</i>}
          {relation === "opposite" && <i className="flag-sanfang flag-opposite" title="三方四正 · 对宫">对</i>}
          {relation === "wealth" && <i className="flag-sanfang flag-wealth" title="三方四正 · 财帛位">财</i>}
          {relation === "career" && <i className="flag-sanfang flag-career" title="三方四正 · 官禄位">官</i>}
          {palace.isBodyPalace && <i>身</i>}
          {isDecadal && <i>限</i>}
          {isYearly && <i>年</i>}
        </span>
      </span>
      <span className="palace-name">{displayPalaceName(palace.name)}</span>
      {scope === "yearly" && yearlyName && <span className="yearly-name">流年 · {yearlyName}</span>}
      <span className="star-row major-row">
        {palace.majorStars.length ? palace.majorStars.map((star) => (
          <span className="star major-star" key={star.name}>
            {star.name}
            {star.brightness && <small data-brightness={star.brightness}>{star.brightness}</small>}
            {star.mutagen && <b data-mutagen={star.mutagen}>{star.mutagen}</b>}
          </span>
        )) : <span className="empty-star">空宫</span>}
      </span>
      {palace.minorStars.length > 0 && (
        <span className="star-row minor-row">
          {palace.minorStars.slice(0, 6).map((star) => (
            <span className="star minor-star" key={star.name}>
              {star.name}
              {star.brightness && <small data-brightness={star.brightness}>{star.brightness}</small>}
              {star.mutagen && <b data-mutagen={star.mutagen}>{star.mutagen}</b>}
            </span>
          ))}
          {palace.minorStars.length > 6 && <span className="star-overflow">+{palace.minorStars.length - 6}</span>}
        </span>
      )}
      {palace.adjectiveStars.length > 0 && (
        <span className="star-row adjective-row">
          {palace.adjectiveStars.slice(0, 6).map((star) => (
            <span className="star adjective-star" key={star.name}>
              {star.name}{star.mutagen ? `·${star.mutagen}` : ""}
            </span>
          ))}
          {palace.adjectiveStars.length > 6 && <span className="star-overflow">+{palace.adjectiveStars.length - 6}</span>}
        </span>
      )}
      {dynamicStars.length > 0 && (
        <span className="dynamic-row">流耀 {dynamicStars.slice(0, 4).map((star) => star.name).join(" · ")}</span>
      )}
      <span className="palace-foot">大限 {palace.decadal.range[0]}–{palace.decadal.range[1]} 岁</span>
    </button>
  );
});

export default function Home() {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [chart, setChart] = useState<ChartData | null>(null);
  const [companionForm, setCompanionForm] = useState<FormState>(DEFAULT_COMPANION_FORM);
  const [companionChart, setCompanionChart] = useState<ChartData | null>(null);
  const [showSynastry, setShowSynastry] = useState(false);
  const [synastryFormCollapsed, setSynastryFormCollapsed] = useState(false);
  const [isVip, setIsVip] = useState(false);
  const [vipSynastryModalOpen, setVipSynastryModalOpen] = useState(false);
  const [landingOpen, setLandingOpen] = useState(false);
  const [synastryError, setSynastryError] = useState("");
  const [synastrySaveStatus, setSynastrySaveStatus] = useState("");
  const [activeSynastrySavedId, setActiveSynastrySavedId] = useState<string | null>(null);
  const [chartDirty, setChartDirty] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [scope, setScope] = useState<"natal" | "yearly">("natal");
  const [targetDate, setTargetDate] = useState("");
  const [error, setError] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [savedCharts, setSavedCharts] = useState<SavedChart[]>([]);
  const [activeSavedId, setActiveSavedId] = useState<string | null>(null);
  const [shares, setShares] = useState<SharedChart[]>([]);
  const [shareWorking, setShareWorking] = useState("");
  const [shareNotice, setShareNotice] = useState("");
  const [chartsLoading, setChartsLoading] = useState(false);
  const [question, setQuestion] = useState("自我性格");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [activeChatThreadId, setActiveChatThreadId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatNotice, setChatNotice] = useState("");
  const [analysisMode, setAnalysisMode] = useState<"standard" | "deep">("standard");
  const [aiProfile, setAiProfile] = useState<AiProfileSelection>("auto");
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [mobileChartExpanded, setMobileChartExpanded] = useState(false);
  const [showSanfang, setShowSanfang] = useState(true);
  const [posterOpen, setPosterOpen] = useState(false);
  const [palaceDrawerOpen, setPalaceDrawerOpen] = useState(false);
  const [chatChartPeekOpen, setChatChartPeekOpen] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const castVersionRef = useRef(0);
  const isComposingRef = useRef(false);

  useEffect(() => {
    try {
      const draft = window.sessionStorage.getItem("ziwei_chat_input_draft");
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
  async function applyChart(nextForm: FormState, collapseOnFinish = true) {
    const version = ++castVersionRef.current;
    try {
      const nextChart = await createChart(nextForm);
      if (version !== castVersionRef.current) return;
      const soulIndex = nextChart.palaces.findIndex(
        (palace) => palace.earthlyBranch === nextChart.earthlyBranchOfSoulPalace,
      );
      setChart(nextChart);
      setSelectedIndex(soulIndex >= 0 ? soulIndex : 0);
      setCompanionChart(null);
      setChartDirty(false);
      setError("");
      saveSharedBirth(nextForm);
      if (collapseOnFinish) {
        setPanelCollapsed(true);
      }
      const draft = loadChatDraft("ziwei");
      if (draft && draft.fingerprint === ziweiDraftFingerprint(nextForm, false) && draft.messages.length) {
        setActiveChatThreadId(draft.threadId);
        setChatMessages(draft.messages);
        setChatNotice("已恢复本机保存的对话；继续提问将使用当前命盘。");
      } else {
        if (draft) clearChatDraft("ziwei");
        setActiveChatThreadId(null);
        setChatMessages([]);
        setChatNotice("");
      }
    } catch (cause) {
      if (version !== castVersionRef.current) return;
      setError(cause instanceof Error ? cause.message : "排盘失败，请检查出生信息");
    }
  }

  function updateCompanionForm<K extends keyof FormState>(key: K, value: FormState[K]) {
    setCompanionForm((current) => ({ ...current, [key]: value }));
    setCompanionChart(null);
    setSynastryError("");
  }

  function updateBirthPlace(value: string, companion = false) {
    const matched = findCityLongitude(value);
    if (companion) {
      setCompanionForm((current) => ({ ...current, birthPlace: value, ...(matched ? { longitude: String(matched.longitude) } : {}) }));
      setCompanionChart(null);
      setSynastryError("");
      return;
    }
    setForm((current) => ({ ...current, birthPlace: value, ...(matched ? { longitude: String(matched.longitude) } : {}) }));
    setChartDirty(true);
    setSaveStatus("");
  }

  async function buildSynastry() {
    if (!isVip) {
      setVipSynastryModalOpen(true);
      return;
    }
    if (!chart) {
      setSynastryError("请先生成甲方命盘。");
      return;
    }
    const version = ++castVersionRef.current;
    try {
      const nextCompanion = await createChart(companionForm);
      if (version !== castVersionRef.current) return;
      setCompanionChart(nextCompanion);
      setSynastryFormCollapsed(true);
      setSynastryError("");
      window.setTimeout(() => document.getElementById("synastry-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    } catch (cause) {
      if (version !== castVersionRef.current) return;
      setSynastryError(cause instanceof Error ? cause.message : "乙方出生资料无法排盘");
    }
  }

  async function loadSavedCharts() {
    setChartsLoading(true);
    try {
      const response = await fetch("/api/charts?type=ziwei", { cache: "no-store" });
      if (!response.ok) throw new Error("无法读取命盘库");
      const payload = await response.json() as { charts?: SavedChart[] };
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

  async function loadShares() {
    try {
      const response = await fetch("/api/charts/share", { cache: "no-store" });
      if (!response.ok) return;
      const payload = await response.json() as { shares?: SharedChart[] };
      setShares(payload.shares ?? []);
    } catch {
      // Keep the library usable when shares are unavailable.
    }
  }

  async function copySharePath(sharePath: string, label = "") {
    const url = `${window.location.origin}${sharePath}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareNotice(label ? `「${label}」分享链接已复制，180 天后自动失效。` : "分享链接已复制。");
    } catch {
      setShareNotice(label ? `「${label}」分享链接：${url}` : `分享链接：${url}`);
    }
  }

  async function shareChart(item: SavedChart) {
    setShareWorking(item.id);
    setShareNotice("");
    try {
      const response = await fetch("/api/charts/share", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chartId: item.id }),
      });
      const payload = await response.json() as { share?: SharedChart; error?: string };
      if (!response.ok || !payload.share) throw new Error(payload.error || "分享创建失败");
      setShares((current) => [payload.share as SharedChart, ...current.filter((share) => share.token !== payload.share?.token)]);
      await copySharePath(payload.share.sharePath, payload.share.label);
    } catch (cause) {
      setShareNotice(cause instanceof Error ? cause.message : "分享创建失败，请稍后再试。");
    } finally {
      setShareWorking("");
    }
  }

  async function revokeShare(token: string) {
    setShareWorking(token);
    setShareNotice("");
    try {
      const response = await fetch(`/api/charts/share?token=${encodeURIComponent(token)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("撤销失败");
      setShares((current) => current.filter((share) => share.token !== token));
      setShareNotice("分享已撤销，原链接立即失效。");
    } catch (cause) {
      setShareNotice(cause instanceof Error ? cause.message : "撤销失败，请稍后再试。");
    } finally {
      setShareWorking("");
    }
  }

  const [formTimeIndex, setFormTimeIndex] = useState(0);

  useEffect(() => {
    try { if (!window.localStorage.getItem("zhiwei-landing-seen")) setLandingOpen(true); } catch { /* storage unavailable */ }
  }, []);

  useEffect(() => {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    if (params?.get("new") === "1" || params?.get("chart")) return;
    const shared = loadSharedBirth();
    if (shared && shared.year && shared.month && shared.day) {
      setForm((current) => {
        if (current.year === "2000" && current.month === "8" && current.day === "18" && current.name === "我的命盘") {
          const next: FormState = {
            ...current,
            name: shared.name || current.name,
            calendar: shared.calendar || current.calendar,
            year: shared.year,
            month: shared.month,
            day: shared.day,
            hour: shared.hour,
            minute: shared.minute,
            gender: shared.gender || current.gender,
            isLeap: shared.isLeap ?? current.isLeap,
            trueSolar: shared.trueSolar ?? current.trueSolar,
            birthPlace: shared.birthPlace ?? current.birthPlace,
            longitude: shared.longitude ?? current.longitude,
            dayDivide: shared.dayDivide || current.dayDivide,
          };
          void applyChart(next);
          return next;
        }
        return current;
      });
    }
  }, []);

  const closeLanding = () => {
    setLandingOpen(false);
    try { window.localStorage.setItem("zhiwei-landing-seen", "1"); } catch { /* storage unavailable */ }
  };

  useEffect(() => {
    void loadIztro();
    const idle = typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback(() => { void loadLunar(); })
      : window.setTimeout(() => { void loadLunar(); }, 400);
    return () => {
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle as number);
      else window.clearTimeout(idle as number);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getTimeIndex(form).then((index) => {
      if (!cancelled) setFormTimeIndex(index);
    });
    return () => { cancelled = true; };
  }, [form]);

  useEffect(() => {
    const initialize = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      if (params.get("new") === "1") {
        const blank = { ...DEFAULT_FORM, name: "" };
        setForm(blank);
        setTargetDate(formatDateInput());
        setPanelCollapsed(false);
        void applyChart(blank, false);
      } else {
        try {
          const saved = window.localStorage.getItem("xuanshu-profile-v1");
          const initial = saved ? { ...DEFAULT_FORM, ...JSON.parse(saved) } as FormState : DEFAULT_FORM;
          setForm(initial);
          setTargetDate(formatDateInput());
          void applyChart(initial, !params.get("chart"));
        } catch {
          void applyChart(DEFAULT_FORM, !params.get("chart"));
        }
      }
      void loadSavedCharts();
      void loadShares();
    }, 0);
    return () => window.clearTimeout(initialize);
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("synastry") !== "1") return;
    setShowSynastry(true);
    const reveal = window.setTimeout(() => document.getElementById("synastry")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    return () => window.clearTimeout(reveal);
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
    if (!showSynastry) return;
    window.setTimeout(() => document.getElementById("synastry")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }, [showSynastry]);

  useEffect(() => {
    if (!mobileChartExpanded) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileChartExpanded(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileChartExpanded]);

  const horoscope = useMemo(() => {
    if (!chart) return null;
    try {
      return chart.horoscope(targetDate);
    } catch {
      return null;
    }
  }, [chart, targetDate]);

  const companionHoroscope = useMemo(() => {
    if (!companionChart) return null;
    try {
      return companionChart.horoscope(targetDate);
    } catch {
      return null;
    }
  }, [companionChart, targetDate]);

  const selectedPalace = chart?.palaces[selectedIndex] ?? null;
  const surrounded = useMemo(() => {
    if (!chart || !selectedPalace) return null;
    try {
      return chart.surroundedPalaces(selectedPalace.index);
    } catch {
      return null;
    }
  }, [chart, selectedPalace]);

  const getPalaceRelation = useCallback(
    (palaceIndex: number): "target" | "opposite" | "wealth" | "career" | null => {
      if (!showSanfang || !surrounded) return null;
      if (palaceIndex === surrounded.target.index) return "target";
      if (palaceIndex === surrounded.opposite.index) return "opposite";
      if (palaceIndex === surrounded.wealth.index) return "wealth";
      if (palaceIndex === surrounded.career.index) return "career";
      return null;
    },
    [showSanfang, surrounded],
  );

  const mutations = useMemo(() => {
    if (!chart) return [];
    return chart.palaces.flatMap((palace) =>
      allStars(palace)
        .filter((star) => star.mutagen)
        .map((star) => ({ star: star.name, mutagen: star.mutagen as string, palace: displayPalaceName(palace.name) })),
    );
  }, [chart]);

  const detectedPatterns = useMemo(() => {
    if (!chart) return [];
    return detectChartPatterns(chart.palaces, chart.earthlyBranchOfSoulPalace);
  }, [chart]);

  const synastryAnalysis = useMemo(() => {
    if (!chart || !companionChart) return null;
    return analyzeSynastry(chart, companionChart, horoscope, companionHoroscope);
  }, [chart, companionChart, horoscope, companionHoroscope]);

  const questionAnswer = useMemo(() => {
    if (!chart) return "";
    const topic = PALACE_TOPICS.find((item) => item.label === question);
    const preset = CHAT_PRESETS.find((item) => item.label === question);
    const palace = chart.palaces.find((item) => samePalaceName(item.name, topic?.palace ?? preset?.palace ?? questionPalaceName(question, selectedPalace?.name ?? "命宫")));
    if (!palace) return "当前命盘未找到对应宫位。";
    const majors = palace.majorStars;
    const mainNote = majors[0]
      ? starNote(majors[0].name).summary
      : "本宫为空宫，需要同时借看对宫主星，不能单宫下结论。";
    const mutagen = allStars(palace).find((star) => star.mutagen);
    const evidence = `${displayPalaceName(palace.name)}在${palace.heavenlyStem}${palace.earthlyBranch}，主星为${starNames(palace)}`;
    return `${evidence}。${mainNote}${mutagen ? ` 本宫同时见${mutagen.name}化${mutagen.mutagen}，是解读时需要优先观察的变量。` : " 本宫未见生年四化，需结合三方四正补充判断。"}`;
  }, [chart, question, selectedPalace]);

  function updateForm<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (key !== "name") setChartDirty(true);
    setSaveStatus("");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void applyChart(form);
  }

  async function saveChart() {
    if (chartDirty) {
      setSaveStatus("出生资料已修改，请先重新排盘");
      return;
    }
    try {
      await createChart(form);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "请先检查出生信息");
      return;
    }

    setChartsLoading(true);
    setSaveStatus("正在保存…");
    const targetSingleId = activeSavedId && activeSavedId === activeSynastrySavedId ? null : activeSavedId;
    try {
      const response = await fetch("/api/charts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: targetSingleId, label: form.name || "未命名命盘", form }),
      });
      const payload = await response.json() as { chart?: SavedChart; error?: string };
      if (!response.ok || !payload.chart) throw new Error(payload.error || "保存失败");
      const saved = payload.chart;
      setActiveSavedId(saved.id);
      setSavedCharts((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      window.localStorage.setItem("xuanshu-profile-v1", JSON.stringify(form));
      setSaveStatus(targetSingleId ? "命盘已更新" : "命盘已保存");
      window.setTimeout(() => setSaveStatus(""), 2600);
    } catch (cause) {
      setSaveStatus(cause instanceof Error ? cause.message : "保存失败，请稍后再试");
    } finally {
      setChartsLoading(false);
    }
  }

  async function saveSynastryChart() {
    if (!chart || !companionChart) {
      setSynastrySaveStatus("请先生成合盘后再保存档案");
      return;
    }
    try {
      await Promise.all([createChart(form), createChart(companionForm)]);
    } catch (cause) {
      setSynastrySaveStatus(cause instanceof Error ? cause.message : "请先检查双方出生资料");
      return;
    }

    setChartsLoading(true);
    setSynastrySaveStatus("正在保存合盘档案…");
    const synastryLabel = `${form.name || "甲方"} × ${companionForm.name || "乙方"}`;
    const payloadForm: SavedChartForm = {
      ...form,
      chartType: "ziwei",
      synastry: true,
      companion: { ...companionForm, chartType: "ziwei" },
    };
    try {
      const response = await fetch("/api/charts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: activeSynastrySavedId, label: synastryLabel, form: payloadForm }),
      });
      const payload = await response.json() as { chart?: SavedChart; error?: string };
      if (!response.ok || !payload.chart) throw new Error(payload.error || "保存合盘失败");
      const saved = payload.chart;
      setActiveSavedId(saved.id);
      setActiveSynastrySavedId(saved.id);
      setSavedCharts((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setSynastrySaveStatus(activeSynastrySavedId ? "合盘档案已更新" : "合盘档案已保存");
      window.setTimeout(() => setSynastrySaveStatus(""), 2800);
    } catch (cause) {
      setSynastrySaveStatus(cause instanceof Error ? cause.message : "保存失败，请稍后再试");
    } finally {
      setChartsLoading(false);
    }
  }

  async function openSavedChart(item: SavedChart) {
    if (item.form.synastry && item.form.companion) {
      const { synastry: _synastry, companion, ...primaryRaw } = item.form;
      void _synastry;
      const nextPrimary = { ...DEFAULT_FORM, ...primaryRaw, chartType: "ziwei" as const } as FormState;
      const nextCompanion = { ...DEFAULT_COMPANION_FORM, ...companion, chartType: "ziwei" as const } as FormState;
      setForm(nextPrimary);
      setCompanionForm(nextCompanion);
      setActiveSavedId(item.id);
      setActiveSynastrySavedId(item.id);
      setShowSynastry(true);
      setChatMessages([]);
      setChatNotice("");
      setSynastryError("");
      setSynastrySaveStatus("");
      setSaveStatus(`已打开合盘「${item.label}」`);
      const version = ++castVersionRef.current;
      try {
        const [nextChart, nextCompChart] = await Promise.all([
          createChart(nextPrimary),
          createChart(nextCompanion),
        ]);
        if (version !== castVersionRef.current) return;
        const soulIndex = nextChart.palaces.findIndex(
          (palace) => palace.earthlyBranch === nextChart.earthlyBranchOfSoulPalace,
        );
        setChart(nextChart);
        setSelectedIndex(soulIndex >= 0 ? soulIndex : 0);
        setCompanionChart(nextCompChart);
        setSynastryFormCollapsed(true);
        setChartDirty(false);
        setError("");
        setPanelCollapsed(true);
        window.setTimeout(() => document.getElementById("synastry-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      } catch (cause) {
        if (version !== castVersionRef.current) return;
        setSynastryError(cause instanceof Error ? cause.message : "合盘档案无法打开");
      }
      return;
    }

    const next = { ...DEFAULT_FORM, ...item.form, name: item.label } as FormState;
    setForm(next);
    setActiveSynastrySavedId(null);
    setSynastrySaveStatus("");
    void applyChart(next, true);
    setActiveSavedId(item.id);
    setChatMessages([]);
    setChatNotice("");
    setSaveStatus(`已打开「${item.label}」`);
    window.localStorage.setItem("xuanshu-profile-v1", JSON.stringify(next));
  }

  async function deleteSavedChart(item: SavedChart) {
    if (!window.confirm(`确定删除「${item.label}」吗？删除后无法恢复。`)) return;
    setChartsLoading(true);
    try {
      const response = await fetch(`/api/charts/${item.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("删除失败");
      setSavedCharts((current) => current.filter((chartItem) => chartItem.id !== item.id));
      if (activeSavedId === item.id) setActiveSavedId(null);
      if (activeSynastrySavedId === item.id) setActiveSynastrySavedId(null);
      setSaveStatus("命盘已删除");
    } catch {
      setSaveStatus("暂时无法删除，请稍后再试");
    } finally {
      setChartsLoading(false);
    }
  }

  function exportSavedCharts() {
    if (!savedCharts.length) return;
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), charts: savedCharts }, null, 2);
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `xuanshu-charts-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setSaveStatus("命盘资料已导出到本机");
  }

  async function clearSavedCharts() {
    if (!savedCharts.length || !window.confirm("确定清空当前命盘库中的全部命盘吗？此操作无法恢复。")) return;
    setChartsLoading(true);
    try {
      const response = await fetch("/api/charts?type=ziwei", { method: "DELETE" });
      if (!response.ok) throw new Error("清空失败");
      setSavedCharts([]);
      setActiveSavedId(null);
      setActiveSynastrySavedId(null);
      setSaveStatus("已清空全部命盘");
    } catch {
      setSaveStatus("暂时无法清空，请稍后再试");
    } finally {
      setChartsLoading(false);
    }
  }

  function startNewChart() {
    const next = { ...DEFAULT_FORM, name: "" };
    setForm(next);
    clearChatDraft("ziwei");
    try {
      window.localStorage.removeItem("xuanshu-profile-v1");
    } catch {}
    setPanelCollapsed(false);
    void applyChart(next, false);
    setActiveSavedId(null);
    setActiveSynastrySavedId(null);
    setSynastrySaveStatus("");
    setChatMessages([]);
    setChatNotice("");
    setSaveStatus("已新建空白命盘");
  }

  function chooseTopic(label: string, palaceName: string) {
    setQuestion(label);
  const index = chart?.palaces.findIndex((palace) => samePalaceName(palace.name, palaceName)) ?? -1;
    if (index >= 0) setSelectedIndex(index);
  }

  const selectPalace = useCallback((index: number) => {
    setSelectedIndex(index);
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 700px)").matches) {
      setPalaceDrawerOpen(true);
    }
  }, []);

  async function persistConversation(messages: ChatMessage[], title: string) {
    const threadId = activeChatThreadId;
    saveChatDraft({
      scope: "ziwei",
      fingerprint: ziweiDraftFingerprint(form, Boolean(companionChart && synastryAnalysis)),
      threadId,
      messages,
    });
    try {
      const payload = await persistChatHistory({ chartType: "ziwei", threadId, title, messages });
      if (payload.thread?.id) {
        setActiveChatThreadId(payload.thread.id);
        saveChatDraft({
          scope: "ziwei",
          fingerprint: ziweiDraftFingerprint(form, Boolean(companionChart && synastryAnalysis)),
          threadId: payload.thread.id,
          messages,
        });
      }
    } catch {
      setChatNotice((current) => current ? `${current}；历史记录保存失败` : "历史记录保存失败，请稍后重试。");
    }
  }

  function loadConversation(threadId: string, title: string, messages: ChatMessage[]) {
    setActiveChatThreadId(threadId);
    setChatMessages(messages);
    setQuestion(title);
    saveChatDraft({
      scope: "ziwei",
      fingerprint: ziweiDraftFingerprint(form, Boolean(companionChart && synastryAnalysis)),
      threadId,
      messages,
    });
    setChatNotice("已载入历史对话；继续提问将使用当前命盘。");
  }

  async function sendChat(rawQuestion: string) {
    const nextQuestion = rawQuestion.trim();
    if (!nextQuestion || !chart || chatLoading) return;
    const safety = checkChatSafety(nextQuestion);
    if (!safety.allowed) {
      setChatInput("");
      try { window.sessionStorage.removeItem("ziwei_chat_input_draft"); } catch {}
      setChatMessages((current) => [
        ...current,
        { role: "user", content: nextQuestion, mode: "guard" },
        { role: "assistant", content: safety.message, mode: "guard" },
      ]);
      setChatNotice(safety.notice);
      return;
    }
    const focusPalaceName = questionPalaceName(nextQuestion, selectedPalace?.name ?? "命宫");
    const aiFocusPalace = chart.palaces.find((palace) => samePalaceName(palace.name, focusPalaceName)) ?? selectedPalace;

    const userMessage: ChatMessage = { role: "user", content: nextQuestion };
    const history = [...chatMessages, userMessage]
      .filter((message) => message.content.trim() && message.mode !== "guard")
      .map(({ role, content }) => ({ role, content }));

    setChatInput("");
    try { window.sessionStorage.removeItem("ziwei_chat_input_draft"); } catch {}
    setChatNotice(analysisMode === "deep" ? "正在进行深度核对，回答会比普通解读稍慢…" : "正在整理盘面依据并连接 AI，请稍候…");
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
    const slowTimer = window.setTimeout(() => setChatNotice(analysisMode === "deep" ? "正在交叉核对盘面与知识条目，请继续等待，不要重复提交。" : "模型响应较慢，仍在等待，请不要重复提交。"), analysisMode === "deep" ? 14000 : 9000);
    const clientTimeoutSeconds = analysisMode === "deep" ? 130 : 80;
    const timeoutTimer = window.setTimeout(() => controller.abort(), clientTimeoutSeconds * 1000);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: history,
          chart: serializeChartForChat(chart, horoscope, targetDate, aiFocusPalace, detectedPatterns, companionChart, companionHoroscope, synastryAnalysis),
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
            // Ignore non-JSON keepalive lines from the streaming service.
          }
        }
        if (done) break;
      }

      if (!answer.trim()) throw new Error("Empty answer");
      await pacer.finish();
      setChatMessages((current) => current.map((message, index) => index === current.length - 1 ? { ...message, cacheHit } : message));
      setChatNotice(cacheHit
        ? `已复用相同命盘与问题的已有${analysisMode === "deep" ? "深度" : ""}解读，本次未调用模型`
        : analysisMode === "deep"
          ? `深度解读已完成（${depthSource === "dedicated" ? "专用深度模型" : "当前稳定模型"}）`
          : companionChart ? "本次由当前 AI 配置结合两张命盘与本地知识条目生成" : "本次由当前 AI 配置结合本地知识条目生成");
      await persistConversation([
        ...chatMessages.filter((message) => message.content.trim()),
        userMessage,
        { role: "assistant", content: answer, mode: "ai", cacheHit },
      ], nextQuestion);
    } catch (cause) {
      pacer.cancel();
      if (cause instanceof Error && cause.name === "AccountRequired") {
        setChatMessages((current) => {
          const updated = [...current];
          updated[updated.length - 1] = { role: "assistant", content: cause.message, mode: "ai" };
          return updated;
        });
        setChatNotice("登录后可继续问答，并同步已保存的命盘");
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
      const fallback = synastryAnalysis ? localSynastryFallback(synastryAnalysis) : localFallback(nextQuestion, chart);
      setChatMessages((current) => {
        const updated = [...current];
        updated[updated.length - 1] = { role: "assistant", content: fallback, mode: "local" };
        return updated;
      });
      await persistConversation([
        ...chatMessages.filter((message) => message.content.trim()),
        userMessage,
        { role: "assistant", content: fallback, mode: "local" },
      ], nextQuestion);
      const failedByApi = cause instanceof Error && cause.message !== "AI unavailable" && cause.message !== "Empty answer";
      setChatNotice(failedByTimeout
        ? `等待超过 ${clientTimeoutSeconds} 秒，已显示本地规则摘要；可稍后重试。`
        : failedByApi
          ? `${cause.message} 已显示本地规则摘要；可稍后重试。`
          : "AI 暂时不可用，已自动切换为本地规则摘要；可稍后重试。");
    } finally {
      window.clearTimeout(slowTimer);
      window.clearTimeout(timeoutTimer);
      abortControllerRef.current = null;
      setChatLoading(false);
    }
  }

  function askPreset(item: (typeof CHAT_PRESETS)[number]) {
    chooseTopic(item.label, item.palace);
    void sendChat(item.question);
  }

  return (
    <main className="app-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="知微首页">
          <span className="seal">知</span>
          <span><strong>知微</strong></span>
        </a>
        <div className="header-actions">
          <div className="header-product-nav" aria-label="命理工具与全站导航">
            <a className="header-mode-link active" href="#top" aria-current="page">紫微</a>
            <Link className="header-mode-link" href="/bazi">八字</Link>
            <Link className="header-mode-link" href="/zhouyi">周易</Link>
            <button type="button" className={`header-synastry-button${showSynastry ? " active" : ""}`} onClick={() => { if (!isVip) { setVipSynastryModalOpen(true); return; } setShowSynastry((current) => !current); }} aria-expanded={showSynastry} aria-controls="synastry" title="双人紫微合盘（VIP 专享）">合盘</button>
            <i className="header-nav-divider" aria-hidden="true" />
            <Link className="header-mode-link header-desktop-nav-link" href="/chemistry">合契</Link>
            <Link className="header-mode-link header-desktop-nav-link" href="/cases">档案</Link>
            <Link className="header-mode-link header-desktop-nav-link" href="/academy">学堂</Link>
            <Link className="header-mode-link header-desktop-nav-link" href="/play">雅趣</Link>
            <Link className="header-mode-link header-desktop-nav-link" href="/vip">会员</Link>
          </div>
          <VipFeatureStrip />
          <div className="header-tools"><ThemeToggle /><button type="button" className="landing-trigger" onClick={() => setLandingOpen(true)} aria-label="了解知微" title="了解知微"><span aria-hidden="true">卷</span></button><AnnouncementPanel /><FeedbackPanel /><AccountPanel /></div>
        </div>
      </header>

      <nav className="mobile-section-nav" aria-label="本页快捷导航">
        <a href="#chart">命盘</a>
        <a href="#saved" onClick={() => setPanelCollapsed(false)}>我的命盘</a>
        <a href="#chat">问盘</a>
        <a href="#evidence">依据</a>
        <a href="#about">说明</a>
        <Link href="/chemistry">合契</Link>
        <Link href="/cases?tab=timeline">手账</Link>
        <Link href="/cases">档案</Link>
        <Link href="/academy">学堂</Link>
        <Link href="/play">雅趣</Link>
        <Link href="/vip">会员</Link>
      </nav>

      <section className={`workspace ${panelCollapsed ? "is-panel-collapsed" : ""}`} id="top">
        <aside className="birth-panel">
          <div className="birth-panel-head">
            <div>
              <span className="eyebrow"><span>紫微</span>十二宫排盘</span>
              <h1>排盘</h1>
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
          <p className="intro">输入出生时间与真太阳时，核对十二宫星曜与生年四化，再针对具体事项问盘。</p>

          <form onSubmit={handleSubmit}>
            <label className="field full-field">
              <span>命盘称呼 <em>选填</em></span>
              <input value={form.name} onChange={(event) => updateForm("name", event.target.value)} placeholder="例如：示例命盘、我的命盘" />
            </label>

            <div className="calendar-row">
              <div className="segmented" aria-label="历法选择">
                <button type="button" className={form.calendar === "solar" ? "active" : ""} onClick={() => updateForm("calendar", "solar")}>公历</button>
                <button type="button" className={form.calendar === "lunar" ? "active" : ""} onClick={() => updateForm("calendar", "lunar")}>农历</button>
              </div>
              <button type="button" className="now-btn" onClick={fillCurrentTime} title="一键填入当前年月日时分">此刻时间</button>
            </div>

            <fieldset className="date-fieldset">
              <legend>{form.calendar === "solar" ? "公历出生日期" : "农历出生日期"}</legend>
              <label><input inputMode="numeric" value={form.year} onChange={(event) => updateForm("year", event.target.value)} aria-label="出生年份" /><span>年</span></label>
              <label><input inputMode="numeric" value={form.month} onChange={(event) => updateForm("month", event.target.value)} aria-label="出生月份" /><span>月</span></label>
              <label><input inputMode="numeric" value={form.day} onChange={(event) => updateForm("day", event.target.value)} aria-label="出生日期" /><span>日</span></label>
            </fieldset>

            {form.calendar === "lunar" && (
              <label className="check-row"><input type="checkbox" checked={form.isLeap} onChange={(event) => updateForm("isLeap", event.target.checked)} /><span>这是闰月</span></label>
            )}

            <div className="two-fields">
              <label className="field"><span>出生时</span><input type="number" min="0" max="23" value={form.hour} onChange={(event) => updateForm("hour", event.target.value)} /></label>
              <label className="field"><span>分钟</span><input type="number" min="0" max="59" value={form.minute} onChange={(event) => updateForm("minute", event.target.value)} /></label>
            </div>
            <div className="time-reading">换算：{TIME_LABELS[formTimeIndex]}</div>

            <div className={`true-solar-panel ${form.trueSolar ? "active" : ""}`}>
              <label className="check-row true-solar-toggle"><input type="checkbox" checked={form.trueSolar} onChange={(event) => updateForm("trueSolar", event.target.checked)} /><span><b>出生地真太阳时校正</b><small>按出生地经度修正出生时间</small></span></label>
              {form.trueSolar && <div className="true-solar-fields"><label className="field"><span>出生地 <em>选城市自动带入经度</em></span><input list="city-longitude-options" value={form.birthPlace} onChange={(event) => updateBirthPlace(event.target.value)} placeholder="例如：成都" /></label><label className="field longitude"><span>出生地经度（东经）</span><input type="number" step="0.01" min="73" max="135" value={form.longitude} onChange={(event) => updateForm("longitude", event.target.value)} /></label><small className="true-solar-help">选择城市会自动填写中心经度；其他地区可手动填写。换算仅在当前设备完成。</small></div>}
            </div>

            <div className="gender-row">
              <span>性别</span>
              <div className="segmented compact">
                <button type="button" className={form.gender === "男" ? "active" : ""} onClick={() => updateForm("gender", "男")}>男</button>
                <button type="button" className={form.gender === "女" ? "active" : ""} onClick={() => updateForm("gender", "女")}>女</button>
              </div>
            </div>

            <details className="advanced">
              <summary>排盘口径与校正 <span>高级</span></summary>
              <div className="advanced-body">
                <label className="select-field"><span>安星方法</span><select value={form.algorithm} onChange={(event) => updateForm("algorithm", event.target.value as FormState["algorithm"])}><option value="default">通行安星法</option><option value="zhongzhou">中州派安星法</option></select></label>
                <label className="select-field"><span>换年分界</span><select value={form.yearDivide} onChange={(event) => updateForm("yearDivide", event.target.value as FormState["yearDivide"])}><option value="normal">正月初一</option><option value="exact">立春</option></select></label>
                <label className="select-field"><span>晚子时</span><select value={form.dayDivide} onChange={(event) => updateForm("dayDivide", event.target.value as FormState["dayDivide"])}><option value="current">计入当日</option><option value="forward">计入次日</option></select></label>
                <label className="check-row"><input type="checkbox" checked={form.fixLeap} onChange={(event) => updateForm("fixLeap", event.target.checked)} /><span>闰月十五日前后校正</span></label>
              </div>
            </details>

            <p className="error-message" aria-live="polite">{error}</p>
            {chartDirty && <p className="form-dirty-note" role="status">出生资料已修改，点击“重新排盘”后才会应用。</p>}
            <div className="form-actions">
              <button className="primary-button" type="submit">重新排盘 <span>→</span></button>
              <button className="save-button" type="button" onClick={() => void saveChart()} disabled={chartsLoading}>保存命盘</button>
            </div>
            <p className="privacy-note"><i>✓</i> 保存后可以在这里找回。{saveStatus && <strong>{saveStatus}</strong>}</p>
          </form>

          <section className="saved-library" id="saved" aria-label="我的命盘">
            <div className="saved-library-head">
              <div><span>我的命盘</span><strong>{savedCharts.length} / 30</strong></div>
              <div className="saved-actions"><button type="button" onClick={startNewChart}>＋ 新建</button><button type="button" onClick={exportSavedCharts} disabled={!savedCharts.length}>导出</button><button type="button" onClick={() => void clearSavedCharts()} disabled={!savedCharts.length}>清空</button></div>
            </div>
            {chartsLoading && savedCharts.length === 0 ? (
              <p className="saved-empty">正在读取云端命盘…</p>
            ) : savedCharts.length === 0 ? (
              <p className="saved-empty">还没有保存的命盘。保存后会显示在这里。</p>
            ) : (
              <div className="saved-list">
                {savedCharts.map((item) => (
                  <article className={activeSavedId === item.id ? "active" : ""} key={item.id}>
                    <button type="button" className="saved-open" onClick={() => void openSavedChart(item)}>
                      <span>
                        {item.form.synastry && <em className="saved-synastry-tag">合盘</em>}
                        {item.label}
                      </span>
                      <small>
                        {item.form.synastry && item.form.companion
                          ? `紫微合盘 · ${item.form.year}.${item.form.month}.${item.form.day} × ${item.form.companion.year}.${item.form.companion.month}.${item.form.companion.day}`
                          : `${item.form.calendar === "solar" ? "公历" : "农历"} · ${item.form.year}.${item.form.month}.${item.form.day} · ${item.form.gender}`}
                      </small>
                    </button>
                    {!item.form.synastry && <button type="button" className="saved-share" onClick={() => void shareChart(item)} disabled={shareWorking === item.id} aria-label={`分享${item.label}`} title="生成分享链接">链</button>}
                    <button type="button" className="saved-delete" onClick={() => void deleteSavedChart(item)} aria-label={`删除${item.label}`}>×</button>
                  </article>
                ))}
              </div>
            )}
            {shares.length > 0 && (
              <div className="saved-shares">
                <span>分享链接 · 任何人可只读查看，不显示账号信息</span>
                {shares.map((share) => (
                  <div className="saved-shares-row" key={share.token}>
                    <div><strong>{share.label}</strong><small>{share.viewCount} 次查看 · {new Date(share.expiresAt).toLocaleDateString("zh-CN")} 失效</small></div>
                    <button type="button" onClick={() => void copySharePath(share.sharePath)}>复制</button>
                    <button type="button" onClick={() => void revokeShare(share.token)} disabled={shareWorking === share.token}>撤销</button>
                  </div>
                ))}
              </div>
            )}
            {shareNotice && <p className="saved-shares-notice" role="status">{shareNotice}</p>}
            <p>登录后可在其他设备同步；未登录时仍保存在当前浏览器。</p>
          </section>
        </aside>

        <section className="chart-stage" id="chart">
          {panelCollapsed && (
            <PanelCollapseBar
              kicker="当前命盘"
              title={form.name || "未命名命盘"}
              summary={chart ? `${chart.solarDate} · ${chart.gender}` : "正在排盘"}
              editLabel="编辑资料 / 排盘"
              switchLabel="切换命盘"
              items={savedCharts.map((item) => ({
                id: item.id,
                label: item.form.synastry ? `[合盘] ${item.label}` : item.label,
                meta: item.form.synastry && item.form.companion
                  ? `紫微合盘 · ${item.form.year}.${item.form.month}.${item.form.day} × ${item.form.companion.year}.${item.form.companion.month}.${item.form.companion.day}`
                  : `${item.form.calendar === "solar" ? "公历" : "农历"} · ${item.form.year}.${item.form.month}.${item.form.day} · ${item.form.gender}`,
              }))}
              activeId={activeSavedId}
              onExpand={() => setPanelCollapsed(false)}
              onSelect={(id) => {
                const found = savedCharts.find((item) => item.id === id);
                if (found) void openSavedChart(found);
              }}
              onManage={() => {
                setPanelCollapsed(false);
                window.setTimeout(() => document.getElementById("saved")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
              }}
              onNew={startNewChart}
            />
          )}
          <div className="chart-toolbar">
            <div>
              <span className="section-kicker">命盘</span>
              <h2>{form.name || "我的命盘"}<small>{chart ? `${chart.solarDate} · ${chart.gender}` : "正在排盘"}</small></h2>
            </div>
            <div className="chart-toolbar-actions">
              <div className="scope-switch" aria-label="命盘层级">
                <button type="button" className={scope === "natal" ? "active" : ""} onClick={() => setScope("natal")}>本命</button>
                <button type="button" className={scope === "yearly" ? "active" : ""} onClick={() => setScope("yearly")}>运限</button>
              </div>
              <button
                type="button"
                className="chart-reset-btn"
                onClick={startNewChart}
                title="清空当前表盘信息，新建空白命盘"
              >
                清空
              </button>
              <button
                type="button"
                className="chart-export-btn"
                onClick={() => setPosterOpen(true)}
                title="生成并导出高清命盘海报长图"
                disabled={!chart}
              >
                导出海报 📷
              </button>
              <Link
                href="/bazi"
                className="chart-cross-btn"
                onClick={() => saveSharedBirth(form)}
                title="使用当前生辰查看八字排盘"
              >
                看八字 ↗
              </Link>
              <button
                type="button"
                className="chart-zoom-toggle"
                onClick={() => setMobileChartExpanded(true)}
                aria-haspopup="dialog"
                aria-controls="mobile-chart-viewer"
              >
                放大看盘
              </button>
            </div>
          </div>

          {scope === "yearly" && (
            <div className="time-toolbar">
              <label><span>查看日期</span><input type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} /></label>
              <div className="time-pills">
                <span>大限 · {horoscope?.decadal.name ?? "—"}</span>
                <span>流年 · {horoscope?.yearly.name ?? "—"}</span>
                <span>虚岁 · {horoscope?.age.nominalAge ?? "—"}</span>
              </div>
            </div>
          )}

          {mobileChartExpanded && <button className="chart-zoom-backdrop" type="button" onClick={() => setMobileChartExpanded(false)} aria-label="关闭放大命盘" />}
          <div className={`chart-scroll${mobileChartExpanded ? " is-mobile-expanded" : ""}`} id={mobileChartExpanded ? "mobile-chart-viewer" : undefined} role={mobileChartExpanded ? "dialog" : undefined} aria-label={mobileChartExpanded ? "放大命盘" : undefined} aria-modal={mobileChartExpanded || undefined}>
            {mobileChartExpanded && <div className="chart-zoom-bar"><span>左右滑动查看完整命盘</span><button type="button" onClick={() => setMobileChartExpanded(false)}>收起</button></div>}
            <div className="ziwei-grid" aria-label="紫微斗数十二宫命盘">
              {showSanfang && surrounded && (() => {
                const pt = BRANCH_CENTER[surrounded.target.earthlyBranch];
                const po = BRANCH_CENTER[surrounded.opposite.earthlyBranch];
                const pw = BRANCH_CENTER[surrounded.wealth.earthlyBranch];
                const pc = BRANCH_CENTER[surrounded.career.earthlyBranch];
                if (!pt || !po || !pw || !pc) return null;
                return (
                  <svg className="sanfang-svg-overlay" viewBox="0 0 400 400" aria-hidden="true">
                    <polygon
                      points={`${pt.x},${pt.y} ${pw.x},${pw.y} ${pc.x},${pc.y}`}
                      className="sanfang-polygon"
                    />
                    <line
                      x1={pt.x} y1={pt.y}
                      x2={po.x} y2={po.y}
                      className="sanfang-opposite-line"
                    />
                    <circle cx={pt.x} cy={pt.y} r="3.2" className="sanfang-ring ring-target" />
                    <circle cx={pt.x} cy={pt.y} r="1.3" className="sanfang-dot dot-target" />
                    <circle cx={po.x} cy={po.y} r="3.0" className="sanfang-ring ring-opposite" />
                    <circle cx={po.x} cy={po.y} r="1.2" className="sanfang-dot dot-opposite" />
                    <circle cx={pw.x} cy={pw.y} r="3.0" className="sanfang-ring ring-wealth" />
                    <circle cx={pw.x} cy={pw.y} r="1.2" className="sanfang-dot dot-wealth" />
                    <circle cx={pc.x} cy={pc.y} r="3.0" className="sanfang-ring ring-career" />
                    <circle cx={pc.x} cy={pc.y} r="1.2" className="sanfang-dot dot-career" />
                  </svg>
                );
              })()}
              {chart?.palaces.map((palace) => (
                <PalaceCell
                  key={`${palace.index}-${palace.name}`}
                  palace={palace}
                  selected={selectedIndex === palace.index}
                  onSelect={selectPalace}
                  scope={scope}
                  horoscope={horoscope}
                  relation={getPalaceRelation(palace.index)}
                />
              ))}
              <div className="chart-center">
                {chart ? (
                  <div className="center-data-wrap">
                    <div className="center-data">
                      <p><span>农历</span>{chart.lunarDate}</p>
                      <p><span>四柱</span>{chart.chineseDate}</p>
                      <p><span>时辰</span>{chart.time} · {chart.timeRange}</p>
                      <p className="center-time-basis"><span>校时</span>{chart.timeBasis}</p>
                      <div className="center-tags"><b>{chart.fiveElementsClass}</b><b>命主·{chart.soul}</b><b>身主·{chart.body}</b></div>
                    </div>
                  </div>
                ) : <p className="loading-copy">正在生成命盘…</p>}
                <span className="rule-version">规则集 ZW-2026.08.1</span>
              </div>
            </div>
          </div>

          <div className="legend">
            <span><i className="legend-major" /> 主星</span>
            <span><i className="legend-minor" /> 辅星</span>
            <span><i className="legend-adjective" /> 杂曜</span>
            <span><i className="legend-mutagen" /> 生年四化</span>
            <span><i className="legend-year" /> 流年命宫</span>
            <button
              type="button"
              className={`sanfang-toggle-button ${showSanfang ? "active" : ""}`}
              onClick={() => setShowSanfang((current) => !current)}
              aria-pressed={showSanfang}
            >
              <i>{showSanfang ? "✓" : ""}</i> 三方四正
            </button>
            <small id="chart-guide">点选宫位，下方查看详细依据与星曜</small>
          </div>

          <div className="palace-quick-nav" aria-label="十二宫位快速切换">
            <span className="palace-quick-label">快速选宫</span>
            <div className="palace-quick-scroll">
              {chart?.palaces.map((p) => {
                const isSelected = selectedIndex === p.index;
                return (
                  <button
                    key={`quick-${p.index}`}
                    type="button"
                    className={`palace-quick-chip ${isSelected ? "active" : ""}`}
                    onClick={() => selectPalace(p.index)}
                  >
                    {displayPalaceName(p.name)}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedPalace && (
            <div className="selected-palace-bar">
              <div className="selected-palace-main">
                <div className="selected-palace-title-wrap">
                  <span className="selected-palace-kicker">当前聚焦</span>
                  <h4 className="selected-palace-name">
                    {displayPalaceName(selectedPalace.name)}
                    <small>{selectedPalace.heavenlyStem}{selectedPalace.earthlyBranch}</small>
                    {selectedPalace.isBodyPalace && <span className="body-palace-badge">身宫</span>}
                  </h4>
                </div>
                <div className="selected-palace-summary">
                  <p>
                    <b>本宫主星：</b>{selectedPalace.majorStars.length ? selectedPalace.majorStars.map((s) => `${s.name}${s.brightness ? ` (${s.brightness})` : ""}${s.mutagen ? ` · 化${s.mutagen}` : ""}`).join("、") : "空宫（借对宫主星参看）"}
                  </p>
                  {surrounded && (
                    <p className="selected-palace-sanfang-text">
                      <b>三方四正：</b>
                      <span>对宫 · {surrounded.opposite.name}</span>
                      <span className="dot-sep">·</span>
                      <span>财帛 · {surrounded.wealth.name}</span>
                      <span className="dot-sep">·</span>
                      <span>官禄 · {surrounded.career.name}</span>
                    </p>
                  )}
                </div>
              </div>
              <div className="selected-palace-actions">
                <button
                  type="button"
                  className="palace-ask-btn"
                  onClick={() => {
                    const palaceName = displayPalaceName(selectedPalace.name);
                    const stars = selectedPalace.majorStars.map((s) => s.name).join("、") || "空宫";
                    const query = `请详细分析我的${palaceName}（主星：${stars}，落${selectedPalace.earthlyBranch}），并结合三方四正与四化给出指导建议。`;
                    void sendChat(query);
                    document.getElementById("chat")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  disabled={chatLoading}
                  title="向 AI 咨询此宫位"
                >
                  <span>问此宫</span> ↗
                </button>
                <button
                  type="button"
                  className="palace-detail-link"
                  onClick={() => setPalaceDrawerOpen(true)}
                  title="查看宫位星曜详解"
                >
                  <span>详解</span> ↗
                </button>
              </div>
            </div>
          )}

      {showSynastry && <section className={`synastry-section${synastryFormCollapsed && synastryAnalysis ? " is-form-collapsed" : ""}`} id="synastry" aria-labelledby="synastry-title">
        <button type="button" className="synastry-close" onClick={() => setShowSynastry(false)} aria-label="收起合盘">收起</button>
        <div className="synastry-heading">
          <h2 id="synastry-title">合盘</h2>
        </div>
        {synastryFormCollapsed && synastryAnalysis ? (
          <div className="synastry-collapsed-bar">
            <div>
              <span>合盘排盘已折叠</span>
              <strong>{form.name || "甲方"} × {companionForm.name || "乙方"}（{companionForm.year}.{companionForm.month}.{companionForm.day} · {companionForm.gender}）</strong>
            </div>
            <button type="button" onClick={() => setSynastryFormCollapsed(false)}>展开修改资料 ▾</button>
          </div>
        ) : (
        <div className="synastry-card">
          <div className="synastry-card-head">
            <div><span>乙方出生资料</span><strong>{chart ? `甲方 · ${form.name || "未命名"}` : "请先完成甲方排盘"}</strong></div>
            <div className="synastry-head-tools">
              {synastryAnalysis && (
                <button type="button" onClick={() => setSynastryFormCollapsed(true)}>折叠排盘 ▴</button>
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
                    setCompanionForm({ ...DEFAULT_COMPANION_FORM, ...singleRaw, name: picked.label });
                    setCompanionChart(null);
                    setActiveSynastrySavedId(null);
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
              <button type="button" onClick={() => setCompanionForm((current) => ({ ...current, algorithm: form.algorithm, yearDivide: form.yearDivide, dayDivide: form.dayDivide, fixLeap: form.fixLeap, trueSolar: form.trueSolar, birthPlace: form.birthPlace, longitude: form.longitude }))}>沿用甲方口径</button>
            </div>
          </div>
          <label className="field full-field"><span>命盘称呼 <em>选填</em></span><input value={companionForm.name} onChange={(event) => updateCompanionForm("name", event.target.value)} placeholder="例如：乙方" /></label>
          <div className="segmented" aria-label="乙方历法选择"><button type="button" className={companionForm.calendar === "solar" ? "active" : ""} onClick={() => updateCompanionForm("calendar", "solar")}>公历</button><button type="button" className={companionForm.calendar === "lunar" ? "active" : ""} onClick={() => updateCompanionForm("calendar", "lunar")}>农历</button></div>
          <fieldset className="date-fieldset"><legend>{companionForm.calendar === "solar" ? "公历出生日期" : "农历出生日期"}</legend><label><input inputMode="numeric" value={companionForm.year} onChange={(event) => updateCompanionForm("year", event.target.value)} aria-label="乙方出生年份" /><span>年</span></label><label><input inputMode="numeric" value={companionForm.month} onChange={(event) => updateCompanionForm("month", event.target.value)} aria-label="乙方出生月份" /><span>月</span></label><label><input inputMode="numeric" value={companionForm.day} onChange={(event) => updateCompanionForm("day", event.target.value)} aria-label="乙方出生日期" /><span>日</span></label></fieldset>
          {companionForm.calendar === "lunar" && <label className="check-row"><input type="checkbox" checked={companionForm.isLeap} onChange={(event) => updateCompanionForm("isLeap", event.target.checked)} /><span>这是闰月</span></label>}
          <div className="two-fields"><label className="field"><span>出生时</span><input type="number" min="0" max="23" value={companionForm.hour} onChange={(event) => updateCompanionForm("hour", event.target.value)} /></label><label className="field"><span>分钟</span><input type="number" min="0" max="59" value={companionForm.minute} onChange={(event) => updateCompanionForm("minute", event.target.value)} /></label></div>
          <div className={`true-solar-panel ${companionForm.trueSolar ? "active" : ""}`}><label className="check-row true-solar-toggle"><input type="checkbox" checked={companionForm.trueSolar} onChange={(event) => updateCompanionForm("trueSolar", event.target.checked)} /><span><b>出生地真太阳时校正</b><small>按乙方出生地经度修正出生时间</small></span></label>{companionForm.trueSolar && <div className="true-solar-fields"><label className="field"><span>出生地 <em>选城市自动带入经度</em></span><input list="city-longitude-options" value={companionForm.birthPlace} onChange={(event) => updateBirthPlace(event.target.value, true)} placeholder="例如：成都" /></label><label className="field longitude"><span>出生地经度（东经）</span><input type="number" step="0.01" min="73" max="135" value={companionForm.longitude} onChange={(event) => updateCompanionForm("longitude", event.target.value)} /></label><small className="true-solar-help">城市匹配只在当前设备完成；时辰交界仍建议复核。</small></div>}</div>
          <div className="gender-row"><span>性别</span><div className="segmented compact"><button type="button" className={companionForm.gender === "男" ? "active" : ""} onClick={() => updateCompanionForm("gender", "男")}>男</button><button type="button" className={companionForm.gender === "女" ? "active" : ""} onClick={() => updateCompanionForm("gender", "女")}>女</button></div></div>
          <details className="advanced"><summary>乙方排盘口径 <span>高级</span></summary><div className="advanced-body"><label className="select-field"><span>安星方法</span><select value={companionForm.algorithm} onChange={(event) => updateCompanionForm("algorithm", event.target.value as FormState["algorithm"])}><option value="default">通行安星法</option><option value="zhongzhou">中州派安星法</option></select></label><label className="select-field"><span>换年分界</span><select value={companionForm.yearDivide} onChange={(event) => updateCompanionForm("yearDivide", event.target.value as FormState["yearDivide"])}><option value="normal">正月初一</option><option value="exact">立春</option></select></label><label className="select-field"><span>晚子时</span><select value={companionForm.dayDivide} onChange={(event) => updateCompanionForm("dayDivide", event.target.value as FormState["dayDivide"])}><option value="current">计入当日</option><option value="forward">计入次日</option></select></label><label className="check-row"><input type="checkbox" checked={companionForm.fixLeap} onChange={(event) => updateCompanionForm("fixLeap", event.target.checked)} /><span>闰月十五日前后校正</span></label></div></details>
          {synastryError && <p className="error-message" aria-live="polite">{synastryError}</p>}
          <button className="primary-button synastry-submit" type="button" onClick={buildSynastry}>开始看合盘 <span>→</span></button>
          <small className="synastry-privacy">排好后，下方问盘会自动带上两张命盘；可保存为合盘档案，随时在「我的命盘」与「档案」页重新打开。</small>
        </div>
        )}
        {synastryAnalysis && <div className="synastry-result" id="synastry-result"><div className="synastry-result-head"><div><span>合盘 · 相处重点</span><h3>{form.name || "甲方"} × {companionForm.name || "乙方"}</h3></div><div className="synastry-result-actions"><button type="button" onClick={() => setSynastryFormCollapsed((current) => !current)}>{synastryFormCollapsed ? "修改乙方资料 ▾" : "折叠排盘 ▴"}</button><button type="button" className="synastry-save-btn" onClick={() => void saveSynastryChart()} disabled={chartsLoading}>{activeSynastrySavedId ? "更新合盘档案" : "保存合盘档案"}</button><b>本命与运限同看</b></div></div>{synastrySaveStatus && <p className="synastry-save-notice" role="status">{synastrySaveStatus}</p>}<div className="synastry-highlights">{synastryAnalysis.highlights.map((item) => <p key={item}>↳ {item}</p>)}</div><div className="synastry-timing"><div className="synastry-timing-head"><span>双方当前运限</span><small>按上方查看日期 {targetDate} 计算</small></div><div className="synastry-timing-grid">{synastryAnalysis.timing.map((item) => <article key={item.label}><strong>{item.label}</strong><span>虚岁 {item.nominalAge ?? "—"}</span><p><b>大限</b>{item.decadal} · {item.decadalPalace}</p><p><b>流年</b>{item.yearly} · {item.yearlyPalace}</p></article>)}</div></div><div className="synastry-axis-grid">{synastryAnalysis.axes.map((axis) => <article key={axis.title}><span>{axis.title}</span><h4>甲方 · {axis.leftStars}</h4><h4>乙方 · {axis.rightStars}</h4><p>{axis.reading}</p><small>{axis.leftName} ↔ {axis.rightName}</small></article>)}</div><div className="synastry-companion-chart"><div className="synastry-timing-head"><span>乙方命盘与运限</span><small>同一日期下显示乙方流年命宫与大限区间</small></div><div className="synastry-mini-grid">{companionChart.palaces.map((palace) => { const isDecadal = companionHoroscope?.decadal.index === palace.index; const isYearly = companionHoroscope?.yearly.index === palace.index; return <article key={`${palace.index}-${palace.name}`} className={`${isDecadal ? "decadal" : ""} ${isYearly ? "yearly" : ""}`}><div><strong>{palace.name}</strong><small>{palace.heavenlyStem}{palace.earthlyBranch}</small></div><p>{starNames(palace)}</p><span>大限 {palace.decadal.range[0]}–{palace.decadal.range[1]} 岁</span>{isDecadal && <b>当前大限</b>}{isYearly && <em>当前流年</em>}</article>; })}</div></div><p className="synastry-caveat">{synastryAnalysis.caveat}</p><button type="button" className="synastry-chat-link" onClick={() => document.getElementById("chat")?.scrollIntoView({ behavior: "smooth", block: "start" })}>继续问这两张盘 <span>↓</span></button></div>}
      </section>}

          <div className="question-panel" id="chat">
            <div className="question-tabs">
              <span>问题</span>
              {CHAT_PRESETS.map((item) => (
                <button key={item.label} type="button" className={question === item.label ? "active" : ""} onClick={() => askPreset(item)} disabled={chatLoading}>
                  <i>{item.mark}</i>{item.label}
                </button>
              ))}
              <small>点一下就能提问，也可以直接输入自己的问题。</small>
            </div>
            <div className={`chat-card${chatMessages.length === 0 ? " is-empty" : ""}`}>
              <div className="chat-head">
                <div className="chat-head-title">
                  <div className="chat-head-heading">
                    <h3>问盘</h3>
                    <AiCompanionPet
                      context="ziwei"
                      loading={chatLoading}
                      messageCount={chatMessages.length}
                      variant="compact"
                      onSuggestPrompt={(prompt) => { void sendChat(prompt); }}
                    />
                  </div>
                   <small className="chat-context">{companionChart ? "当前合盘 · 双方本命与运限" : `当前命盘 · ${displayPalaceName(selectedPalace?.name ?? "命宫")}`}</small>
                </div>
                <ChatHeadControls
                  chartType="ziwei"
                  activeThreadId={activeChatThreadId}
                  disabled={chatLoading}
                  isVip={isVip}
                  analysisMode={analysisMode}
                  onChangeAnalysisMode={(mode) => {
                    setAnalysisMode(mode);
                    setActiveChatThreadId(null);
                    setChatMessages([]);
                    setChatNotice("");
                    clearChatDraft("ziwei");
                  }}
                  aiProfile={aiProfile}
                  onChangeAiProfile={setAiProfile}
                  onLoadHistory={(thread, messages) => loadConversation(thread.id, thread.title, messages as ChatMessage[])}
                  onNewChat={() => {
                    setActiveChatThreadId(null);
                    setChatMessages([]);
                    setChatNotice("");
                    clearChatDraft("ziwei");
                  }}
                />
              </div>

              <div className="chat-messages" aria-live="polite">
                {chatMessages.length === 0 ? (
                  <div className="chat-empty">
                    <AiCompanionPet
                      context="ziwei"
                      loading={chatLoading}
                      messageCount={chatMessages.length}
                      variant="empty"
                      onSuggestPrompt={(prompt) => { void sendChat(prompt); }}
                    />
                    {companionChart && <p>已经加载两张命盘，可以问问彼此怎么相处、合作和沟通。</p>}
                    <div className="local-preview">
                      <span>先看一眼 · {question}</span>
                      <p>{questionAnswer}</p>
                    </div>
                    {detectedPatterns.length > 0 && (
                      <div className="pattern-preview">
                        <span>盘上可参考的格局</span>
                        <div>{detectedPatterns.slice(0, 5).map((pattern) => <b key={pattern.name}>{pattern.name}</b>)}</div>
                        <small>这里只作提示，AI 还会结合成立条件和四化一起看。</small>
                      </div>
                    )}
                    {selectedPalace && (
                      <button
                        type="button"
                        className="chat-preset-target-btn"
                        onClick={() => {
                          const pName = displayPalaceName(selectedPalace.name);
                          const stars = selectedPalace.majorStars.map((s) => s.name).join("、") || "空宫";
                          void sendChat(`请重点分析我的${pName}（落${selectedPalace.earthlyBranch}，主星：${stars}），并结合三方四正与生年四化说明对我的影响。`);
                        }}
                        disabled={chatLoading}
                      >
                        <i>问</i> 结合当前聚焦的【{displayPalaceName(selectedPalace.name)}】向 AI 提问 <span>→</span>
                      </button>
                    )}
                  </div>
                ) : chatMessages.map((message, index) => (
                  <article className={`chat-bubble ${message.role}`} key={`${message.role}-${index}`}>
                    <div className="chat-bubble-header">
                      <span>{message.role === "user" ? "你" : message.mode === "guard" ? "知微提示" : message.mode === "local" ? "本地规则" : analysisMode === "deep" ? "知微 · 深度解读" : "知微解读"}</span>
                      {message.role === "assistant" && message.content && !(chatLoading && index === chatMessages.length - 1) && (
                        <div className="chat-bubble-actions">
                          {message.mode !== "guard" && (
                            <SaveToTimelineButton
                              category="ziwei"
                              question={chatMessages.slice(0, index).reverse().find((m) => m.role === "user")?.content ?? "紫微问盘"}
                              answer={message.content}
                              chartLabel={`${form.name.trim() || "紫微命盘"}${selectedPalace ? ` · ${displayPalaceName(selectedPalace.name)}` : ""}`}
                            />
                          )}
                          <CopyButton text={message.content} />
                        </div>
                      )}
                    </div>
                    <div>
                      {message.role === "assistant" ? (
                        <FormattedAiAnswer
                          value={message.content || (chatLoading && index === chatMessages.length - 1 ? "正在核对命盘与知识条目…" : "")}
                          chartType="ziwei"
                          streaming={chatLoading && index === chatMessages.length - 1}
                        />
                      ) : (
                        message.content || (chatLoading && index === chatMessages.length - 1 ? "正在核对命盘与知识条目…" : "")
                      )}
                      {message.role === "assistant" && message.cacheHit && <small className="chat-cache-badge">命中缓存 · 本次未调用模型</small>}
                      {message.role === "assistant" && message.mode === "ai" && message.content && !(chatLoading && index === chatMessages.length - 1) && (
                        <>
                          <AiAnswerDisclaimer />
                          {!isVip && analysisMode === "standard" && (
                            <div className="chat-deep-tip">
                              <span>💎 深度解读可调用专用模型交叉核对大限流年细节</span>
                              <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("zhiwei:open-vip"))}>升级 VIP ↗</button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </article>
                ))}
                <div ref={chatEndRef} />
              </div>

              <div className="chat-composer-dock">
                {selectedPalace && (
                  <div className={`chat-context-bar${chatChartPeekOpen ? " is-open" : ""}`}>
                    <button
                      type="button"
                      className="chat-context-toggle"
                      onClick={() => setChatChartPeekOpen((open) => !open)}
                      aria-expanded={chatChartPeekOpen}
                    >
                      <span className="chat-context-summary">
                        <b>{companionChart ? "合盘" : `${displayPalaceName(selectedPalace.name)} · ${selectedPalace.heavenlyStem}${selectedPalace.earthlyBranch}`}</b>
                        <em>
                          {companionChart
                            ? `${form.name || "甲方"} × ${companionForm.name || "乙方"}`
                            : selectedPalace.majorStars.length
                              ? selectedPalace.majorStars.map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ""}${s.mutagen ? `·化${s.mutagen}` : ""}`).join("、")
                              : surrounded?.opposite.majorStars.length
                                ? `空宫（借对宫：${surrounded.opposite.majorStars.map((s) => s.name).join("、")}）`
                                : "空宫"}
                        </em>
                      </span>
                      <span className="chat-context-action">{chatChartPeekOpen ? "收起 ▾" : "看盘 ▴"}</span>
                    </button>
                    {chatChartPeekOpen && chart && (
                      <div className="chat-context-drawer">
                        <div className="chat-peek-palaces" role="tablist" aria-label="切换参考宫位">
                          {chart.palaces.map((p) => (
                            <button
                              key={`peek-${p.index}`}
                              type="button"
                              role="tab"
                              aria-selected={selectedIndex === p.index}
                              className={selectedIndex === p.index ? "active" : ""}
                              onClick={() => setSelectedIndex(p.index)}
                            >
                              {displayPalaceName(p.name)}
                            </button>
                          ))}
                        </div>
                        <div className="chat-peek-detail">
                          <p>
                            <strong>{displayPalaceName(selectedPalace.name)}（{selectedPalace.heavenlyStem}{selectedPalace.earthlyBranch}{selectedPalace.isBodyPalace ? " · 身宫" : ""}）</strong>
                            <span>大限 {selectedPalace.decadal.range[0]}–{selectedPalace.decadal.range[1]} 岁</span>
                          </p>
                          <p><b>主星：</b>{selectedPalace.majorStars.length ? selectedPalace.majorStars.map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ""}${s.mutagen ? `·化${s.mutagen}` : ""}`).join("、") : "空宫（借对宫主星参看）"}</p>
                          {selectedPalace.minorStars.length > 0 && (
                            <p><b>辅煞：</b>{selectedPalace.minorStars.map((s) => `${s.name}${s.mutagen ? `·化${s.mutagen}` : ""}`).join("、")}</p>
                          )}
                          {surrounded && (
                            <p><b>三方四正：</b>对宫 {displayPalaceName(surrounded.opposite.name)}（{starNames(surrounded.opposite)}） · 财帛 {displayPalaceName(surrounded.wealth.name)} · 官禄 {displayPalaceName(surrounded.career.name)}</p>
                          )}
                        </div>
                        <div className="chat-peek-actions">
                          <button
                            type="button"
                            className="chat-peek-ask-btn"
                            disabled={chatLoading}
                            onClick={() => {
                              const pName = displayPalaceName(selectedPalace.name);
                              const stars = selectedPalace.majorStars.map((s) => s.name).join("、") || "空宫";
                              setChatChartPeekOpen(false);
                              void sendChat(`请重点分析我的${pName}（落${selectedPalace.earthlyBranch}，主星：${stars}），并结合三方四正与生年四化说明现实影响。`);
                            }}
                          >
                            问此宫 ↗
                          </button>
                          <button
                            type="button"
                            className="chat-peek-full-btn"
                            onClick={() => {
                              setChatChartPeekOpen(false);
                              if (typeof window !== "undefined" && window.matchMedia("(max-width: 700px)").matches) {
                                setMobileChartExpanded(true);
                              } else {
                                document.getElementById("chart")?.scrollIntoView({ behavior: "smooth", block: "start" });
                              }
                            }}
                          >
                            查看完整星盘 ↑
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="chat-quick-chips" aria-label="快捷问题">
                  {CHAT_PRESETS.map((item) => (
                    <button
                      key={`chip-${item.label}`}
                      type="button"
                      className={question === item.label ? "active" : ""}
                      onClick={() => askPreset(item)}
                      disabled={chatLoading}
                    >
                      <i>{item.mark}</i>{item.label}
                    </button>
                  ))}
                </div>

                <div className="chat-composer">
                  <div className="chat-input-wrap"><textarea
                      value={chatInput}
                      onChange={(event) => {
                        const val = event.target.value;
                        const composing = isComposingRef.current || Boolean((event.nativeEvent as InputEvent | undefined)?.isComposing);
                        setChatInput(val);
                        resizeChatComposer(event.currentTarget, undefined, { composing });
                        try { window.sessionStorage.setItem("ziwei_chat_input_draft", val); } catch {}
                      }}
                      onCompositionStart={() => { isComposingRef.current = true; }}
                      onCompositionEnd={(event) => {
                        isComposingRef.current = false;
                        const val = event.currentTarget.value;
                        setChatInput(val);
                        resizeChatComposer(event.currentTarget);
                        try { window.sessionStorage.setItem("ziwei_chat_input_draft", val); } catch {}
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          if (isComposingRef.current || event.nativeEvent.isComposing || event.keyCode === 229) {
                            return;
                          }
                          event.preventDefault();
                          void sendChat(chatInput);
                        }
                      }}
                      placeholder="问问命格、事业、感情或近期运势…"
                      rows={1}
                      maxLength={500}
                      disabled={!chart || chatLoading}
                      aria-label="输入命盘问题"
                      ref={chatInputRef}
                    />{chatInput.length > 0 && <small>{Array.from(chatInput).length} / 500</small>}</div>
                  {chatLoading ? (
                    <button type="button" className="chat-stop-btn" onClick={stopGenerating} title="停止 AI 解读生成">
                      停止<span>⏹</span>
                    </button>
                  ) : (
                    <button type="button" onClick={() => void sendChat(chatInput)} disabled={!chart || !chatInput.trim()}>
                      发送<span>↗</span>
                    </button>
                  )}
                </div>
                <div className="chat-meta">
                  <span>{chatNotice || "AI 模式只发送命盘摘要与问题，不发送姓名"}</span>
                  {!chatLoading && chatMessages[chatMessages.length - 1]?.mode === "local" && chatNotice.includes("可稍后重试") && <button type="button" onClick={() => void sendChat([...chatMessages].reverse().find((message) => message.role === "user")?.content ?? "")}>重试 AI</button>}
                  {chatMessages.length > 0 && <button type="button" onClick={() => { setActiveChatThreadId(null); setChatMessages([]); setChatNotice(""); clearChatDraft("ziwei"); try { window.sessionStorage.removeItem("ziwei_chat_input_draft"); } catch {} }} disabled={chatLoading}>清空对话</button>}
                </div>
              </div>
              <p className="chat-disclaimer">传统文化研究与自我观察用途。健康、法律、投资及重要人生决定请以专业意见与现实信息为准。</p>
            </div>
          </div>
        </section>
      </section>

      <section className="evidence-section" id="evidence">
        <div className="evidence-heading">
          <h2>解读</h2>
        </div>

        <div className="palace-inspector">
          {selectedPalace && (
            <>
              <div className="inspector-head">
                <span className="inspector-branch">{selectedPalace.heavenlyStem}<b>{selectedPalace.earthlyBranch}</b></span>
                <div><span>当前宫位</span><h3>{selectedPalace.name}{selectedPalace.isBodyPalace ? " · 身宫" : ""}</h3></div>
                <button type="button" onClick={() => selectPalace(chart?.palaces.findIndex((palace) => palace.earthlyBranch === chart.earthlyBranchOfSoulPalace) ?? 0)}>回到命宫</button>
              </div>
              <div className="inspector-grid">
                <article>
                  <span className="article-number">01</span><h4>本宫主星</h4>
                  <p className="evidence-value">{starNames(selectedPalace)}</p>
                  <p>{selectedPalace.majorStars[0] ? starNote(selectedPalace.majorStars[0].name).summary : "空宫不等于没有作用，通常借对宫主星并结合三方一起判断。"}</p>
                </article>
                <article>
                  <span className="article-number">02</span><h4>三方四正</h4>
                  <p className="evidence-value">{surrounded ? [surrounded.target, surrounded.wealth, surrounded.career, surrounded.opposite].map((item) => item.name).join(" · ") : "—"}</p>
                  <p>{surrounded ? `合看主星：${[surrounded.target, surrounded.wealth, surrounded.career, surrounded.opposite].flatMap((item) => item.majorStars.map((star) => star.name)).join("、") || "无主星"}。` : "选择宫位后生成三方关系。"}</p>
                </article>
                <article>
                  <span className="article-number">03</span><h4>生年四化</h4>
                  <p className="evidence-value">{allStars(selectedPalace).filter((star) => star.mutagen).map((star) => `${star.name}化${star.mutagen}`).join(" · ") || "本宫无四化"}</p>
                  <p>全盘四化：{mutations.map((item) => `${item.star}化${item.mutagen}入${item.palace}`).join("；") || "—"}。</p>
                </article>
              </div>
              <div className="palace-star-catalog">
                <article>
                  <span>主星</span>
                  <div>{selectedPalace.majorStars.length ? selectedPalace.majorStars.map((star) => <b key={star.name}>{star.name}{star.brightness && <small data-brightness={star.brightness}>{star.brightness}</small>}{star.mutagen && <i>化{star.mutagen}</i>}</b>) : <em>空宫，借对宫主星参看</em>}</div>
                </article>
                <article>
                  <span>辅星</span>
                  <div>{selectedPalace.minorStars.length ? selectedPalace.minorStars.map((star) => <b key={star.name}>{star.name}{star.brightness && <small data-brightness={star.brightness}>{star.brightness}</small>}{star.mutagen && <i>化{star.mutagen}</i>}</b>) : <em>本宫无辅星</em>}</div>
                </article>
                <article>
                  <span>杂曜</span>
                  <div>{selectedPalace.adjectiveStars.length ? selectedPalace.adjectiveStars.map((star) => <b key={star.name}>{star.name}{star.mutagen && <i>化{star.mutagen}</i>}</b>) : <em>本宫无杂曜</em>}</div>
                </article>
                <article className="palace-twelve-gods">
                  <span>十二神</span>
                  <div><b>长生 · {selectedPalace.changsheng12}</b><b>博士 · {selectedPalace.boshi12}</b><b>将前 · {selectedPalace.jiangqian12}</b><b>岁前 · {selectedPalace.suiqian12}</b></div>
                </article>
              </div>
              <div className="star-readings">
                <div className="star-readings-title">
                  <div><span className="article-number">主星详解</span><h4>逐星说明</h4></div>
                  <small>先看星曜本义，再看落宫、亮度和四化怎样修正。</small>
                </div>
                {selectedPalace.majorStars.length > 0
                  ? selectedPalace.majorStars.map((star) => <StarReadingCard key={`major-${star.name}`} star={star} palace={selectedPalace} />)
                  : <p className="star-reading-empty">本宫没有主星，先借对宫主星，再结合三方四正和四化一起看。</p>}
              </div>
            </>
          )}
        </div>

      </section>

      <footer id="about">
        <div className="footer-brand"><span className="seal small">知</span><div><strong>知微</strong><small>紫微斗数</small></div></div>
        <p>紫微斗数流派众多。本产品以《天纪》倪派框架为主、通行三合派为补充，并保留安星法、换年及子时口径，确保同一张盘可复现、可核对。<strong className="footer-privacy">隐私说明：排盘计算在本地完成，不会自动上传您的生辰信息。</strong></p>
      </footer>
      <datalist id="city-longitude-options">{CITY_LONGITUDES.map((city) => <option key={city.name} value={city.name}>{formatLongitude(city.longitude)}</option>)}</datalist>
      <LandingOverlay open={landingOpen} onClose={closeLanding} />
      <PalaceDetailDrawer
        open={palaceDrawerOpen}
        onClose={() => setPalaceDrawerOpen(false)}
        palace={selectedPalace as any}
        surrounded={surrounded as any}
        scope={scope}
        horoscope={horoscope}
        mutations={mutations}
        onAskAi={(palaceName, prompt) => {
          setPalaceDrawerOpen(false);
          void sendChat(prompt);
          document.getElementById("chat")?.scrollIntoView({ behavior: "smooth" });
        }}
      />
      {posterOpen && chart && (
        <ChartPosterModal
          chart={chart}
          form={form}
          isVip={isVip}
          onClose={() => setPosterOpen(false)}
        />
      )}
      <VipSynastryModal
        open={vipSynastryModalOpen}
        onClose={() => setVipSynastryModalOpen(false)}
        chartType="ziwei"
      />
      <MobileAiFloatButton targetId="chat" ariaLabel="智能解盘问答" title="向 AI 咨询当前命盘" />
    </main>
  );
}
