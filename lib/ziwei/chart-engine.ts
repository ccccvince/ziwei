import { astro } from "iztro";
import { Lunar, Solar } from "lunar-typescript";
import {
  calculateTrueSolarTime,
  formatSolarDateOnly,
  trueSolarDescription,
  type SolarDateParts,
  type TrueSolarTime,
} from "../true-solar-time.ts";

export type ZiweiForm = {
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

export type EngineStar = {
  name: string;
  type: string;
  scope: string;
  brightness?: string;
  mutagen?: string;
};

export type EnginePalace = {
  index: number;
  name: string;
  isBodyPalace: boolean;
  heavenlyStem: string;
  earthlyBranch: string;
  majorStars: EngineStar[];
  minorStars: EngineStar[];
  adjectiveStars: EngineStar[];
  decadal: {
    range: [number, number];
    heavenlyStem: string;
    earthlyBranch: string;
  };
  ages: number[];
};

export type EngineChart = {
  gender: string;
  solarDate: string;
  lunarDate: string;
  chineseDate: string;
  time: string;
  timeRange: string;
  timeBasis: string;
  fiveElementsClass: string;
  soul: string;
  body: string;
  palaces: EnginePalace[];
};

export const GRID_POSITION: Record<string, { gridColumn: number; gridRow: number }> = {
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

function datePartsFromSolar(solar: Solar): SolarDateParts {
  return {
    year: solar.getYear(),
    month: solar.getMonth(),
    day: solar.getDay(),
    hour: solar.getHour(),
    minute: solar.getMinute(),
  };
}

function inputSolarParts(form: ZiweiForm) {
  const year = Number(form.year);
  const month = Number(form.month);
  const day = Number(form.day);
  const hour = Number(form.hour);
  const minute = Number(form.minute);
  if (![year, month, day, hour, minute].every(Number.isFinite)) {
    return { year: 2000, month: 1, day: 1, hour: 12, minute: 0 };
  }
  if (form.calendar === "lunar") {
    const lunarMonth = form.isLeap ? -month : month;
    return datePartsFromSolar(Lunar.fromYmdHms(year, lunarMonth, day, hour, minute, 0).getSolar());
  }
  return { year, month, day, hour, minute };
}

function trueSolarDetails(form: ZiweiForm): { local: SolarDateParts; corrected: SolarDateParts; trueSolar: TrueSolarTime | null } {
  const local = inputSolarParts(form);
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

export function createChart(form: ZiweiForm): EngineChart {
  const year = Number(form.year);
  const month = Number(form.month);
  const day = Number(form.day);
  const hour = Number(form.hour);
  const minute = Number(form.minute);

  if (!year || year < 1900 || year > 2099) throw new Error("年份请填写 1900–2099");
  if (!month || month < 1 || month > 12) throw new Error("月份请填写 1–12");
  if (!day || day < 1 || day > 31) throw new Error("日期格式不正确");
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) throw new Error("时间格式不正确");

  astro.config({
    algorithm: form.algorithm,
    yearDivide: form.yearDivide,
    horoscopeDivide: form.yearDivide,
    dayDivide: form.dayDivide,
    ageDivide: "normal",
  });

  const details = trueSolarDetails(form);
  const timeIndex = timeIndexFromMinutes(details.corrected.hour * 60 + details.corrected.minute);
  let result: unknown;
  if (form.trueSolar) {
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

  const chart = result as EngineChart;
  return {
    ...chart,
    timeBasis: details.trueSolar ? trueSolarDescription(details.trueSolar, form.longitude) : "北京时间（东八区）",
  };
}

export function allStars(palace: EnginePalace) {
  return [...palace.majorStars, ...palace.minorStars, ...palace.adjectiveStars];
}
