import { Solar } from "lunar-typescript";

export type TimelineCategory = "ziwei" | "bazi" | "zhouyi" | "life";
export type TimelineVerdict = "watching" | "matched" | "partial" | "shifted";
export type TimelineMood = "calm" | "bright" | "turning" | "caution";

export type TimelineNote = {
  id: string;
  eventDate: string;
  category: TimelineCategory;
  chartId: string | null;
  chartLabel: string | null;
  sourceMessageId?: string | null;
  title: string;
  prediction: string;
  reality: string;
  verdict: TimelineVerdict;
  mood: TimelineMood;
  createdAt: string;
  updatedAt: string;
};

export type TimelineChatEntry = {
  id: string;
  sourceMessageId: string;
  threadId: string;
  threadTitle: string;
  eventDate: string;
  category: "ziwei" | "bazi" | "zhouyi";
  question: string;
  answer: string;
  createdAt: string;
};

export const TIMELINE_CATEGORY_META: Record<TimelineCategory, { label: string; badge: string; hint: string }> = {
  ziwei: { label: "紫微流年", badge: "紫", hint: "大限、流年、流月与宫位印证" },
  bazi: { label: "八字运势", badge: "八", hint: "大运、流年干支合冲与现实节点" },
  zhouyi: { label: "周易应验", badge: "易", hint: "起卦提示与后续事情发展对照" },
  life: { label: "人生手记", badge: "记", hint: "关键选择、心境转折与日常复盘" },
};

export const TIMELINE_VERDICT_META: Record<TimelineVerdict, { label: string; next: TimelineVerdict; tone: string }> = {
  watching: { label: "观察中", next: "matched", tone: "watching" },
  matched: { label: "已应验", next: "partial", tone: "matched" },
  partial: { label: "部分应验", next: "shifted", tone: "partial" },
  shifted: { label: "另有转机", next: "watching", tone: "shifted" },
};

export const TIMELINE_MOOD_META: Record<TimelineMood, { label: string; seal: string }> = {
  calm: { label: "心定", seal: "定" },
  bright: { label: "顺遂", seal: "畅" },
  turning: { label: "转折", seal: "变" },
  caution: { label: "警醒", seal: "慎" },
};

export const TIMELINE_TEMPLATES: Array<{
  label: string;
  category: TimelineCategory;
  title: string;
  prediction: string;
  mood: TimelineMood;
}> = [
  {
    label: "流年转折",
    category: "ziwei",
    title: "本年事业/方向的新拐点",
    prediction: "盘面提示今年宜先稳核心节奏，再择机主动换挡。",
    mood: "turning",
  },
  {
    label: "一卦应验",
    category: "zhouyi",
    title: "这次起卦的后续验证",
    prediction: "起卦提醒先看清关键变量，不宜仓促答应。",
    mood: "calm",
  },
  {
    label: "大运交接",
    category: "bazi",
    title: "换运 / 换月期间的真实体感",
    prediction: "干支流转期间精力与外部机会同步洗牌。",
    mood: "bright",
  },
  {
    label: "日常复盘",
    category: "life",
    title: "今天做了一个很重要的决定",
    prediction: "",
    mood: "calm",
  },
];

export type DateGanzhiMeta = {
  year: number;
  yearGanZhi: string;
  monthGanZhi: string;
  dayGanZhi: string;
  lunarLabel: string;
  solarTerm: string;
};

export function isValidEventDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const probe = new Date(Date.UTC(y, m - 1, d));
  return probe.getUTCFullYear() === y && probe.getUTCMonth() + 1 === m && probe.getUTCDate() === d;
}

export function getDateGanzhiMeta(eventDate: string): DateGanzhiMeta | null {
  if (!isValidEventDate(eventDate)) return null;
  const [y, m, d] = eventDate.split("-").map(Number);
  try {
    const solar = Solar.fromYmd(y, m, d);
    const lunar = solar.getLunar();
    const jieQi = lunar.getJieQi();
    return {
      year: y,
      yearGanZhi: `${lunar.getYearInGanZhiByLiChun()}年`,
      monthGanZhi: `${lunar.getMonthInGanZhiExact()}月`,
      dayGanZhi: `${lunar.getDayInGanZhi()}日`,
      lunarLabel: `农历${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
      solarTerm: jieQi || "",
    };
  } catch {
    return null;
  }
}

export function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function normalizeCategory(value: unknown): TimelineCategory {
  return value === "ziwei" || value === "bazi" || value === "zhouyi" || value === "life" ? value : "life";
}

export function normalizeVerdict(value: unknown): TimelineVerdict {
  return value === "watching" || value === "matched" || value === "partial" || value === "shifted" ? value : "watching";
}

export function normalizeMood(value: unknown): TimelineMood {
  return value === "calm" || value === "bright" || value === "turning" || value === "caution" ? value : "calm";
}

export function cleanAiExcerpt(markdown: string, maxChars = 480): string {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^[>\-*+]\s+/gm, "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const chars = Array.from(plain);
  if (chars.length <= maxChars) return plain;
  return `${chars.slice(0, maxChars - 1).join("").trimEnd()}…`;
}

export function shanghaiIsoDateFromUnix(unixSeconds: number): string {
  const shifted = new Date((Number(unixSeconds) + 8 * 3600) * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
