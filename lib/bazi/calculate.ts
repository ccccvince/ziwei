import { Lunar, Solar } from "lunar-typescript";
import {
  calculateTrueSolarTime,
  formatSolarDate,
  trueSolarDescription,
  type SolarDateParts,
  type TrueSolarTime,
} from "../true-solar-time.ts";

export type BaziForm = {
  chartType: "bazi";
  name: string;
  calendar: "solar" | "lunar";
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  gender: "男" | "女";
  isLeap: boolean;
  trueSolar: boolean;
  birthPlace: string;
  longitude: string;
  dayDivide: "current" | "forward";
};

export type BaziPillar = {
  key: "year" | "month" | "day" | "time";
  label: string;
  gan: string;
  zhi: string;
  ganElement: string;
  zhiElement: string;
  tenGod: string;
  hiddenStems: string[];
  hiddenElements: string[];
  hiddenTenGods: string[];
  naYin: string;
  growthStage: string;
  xunKong: string;
};

export type BaziLuckItem = {
  ganZhi: string;
  startAge: number;
  endAge: number;
  startYear: number;
  endYear: number;
};

export type BaziYearItem = {
  year: number;
  ganZhi: string;
  stemTenGod: string;
  branchTenGod: string;
  relations: string[];
};

export type BaziChart = {
  mode: "八字";
  gender: "男" | "女";
  birthYear: number;
  nominalAge: number;
  localDate: string;
  solarDate: string;
  lunarDate: string;
  correctedTime: string;
  pillars: BaziPillar[];
  dayMaster: { gan: string; yinYang: string; element: string };
  monthCommand: { zhi: string; season: string; element: string };
  elements: Array<{ name: string; value: number; percent: number }>;
  relations: string[];
  luck: {
    direction: "顺排" | "逆排";
    startText: string;
    startDate: string;
    items: BaziLuckItem[];
  };
  targetYear: {
    year: number;
    ganZhi: string;
    activeLuck: BaziLuckItem | null;
    relations: string[];
    activeLuckAnalysis: {
      ganZhi: string;
      startAge: number;
      endAge: number;
      startYear: number;
      endYear: number;
      stemTenGod: string;
      branchTenGod: string;
      relations: string[];
    } | null;
    nextThreeYears: BaziYearItem[];
  };
};

export type BaziSynastryAxis = {
  title: string;
  left: string;
  right: string;
  evidence: string;
  reading: string;
};

export type BaziSynastry = {
  mode: "八字合盘";
  axes: BaziSynastryAxis[];
  highlights: string[];
  crossRelations: string[];
  caveat: string;
};

const STEM_ELEMENTS: Record<string, string> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};

const STEM_YIN_YANG: Record<string, string> = {
  甲: "阳", 乙: "阴", 丙: "阳", 丁: "阴", 戊: "阳", 己: "阴", 庚: "阳", 辛: "阴", 壬: "阳", 癸: "阴",
};

const BRANCH_ELEMENTS: Record<string, string> = {
  子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
};

const BRANCH_MAIN_STEM: Record<string, string> = {
  子: "癸", 丑: "己", 寅: "甲", 卯: "乙", 辰: "戊", 巳: "丙",
  午: "丁", 未: "己", 申: "庚", 酉: "辛", 戌: "戊", 亥: "壬",
};

const ELEMENT_CYCLE = ["木", "火", "土", "金", "水"] as const;

export function tenGodOf(dayStem: string, targetStem: string): string {
  const dayEl = STEM_ELEMENTS[dayStem];
  const targetEl = STEM_ELEMENTS[targetStem];
  const dayIdx = ELEMENT_CYCLE.indexOf(dayEl as typeof ELEMENT_CYCLE[number]);
  const targetIdx = ELEMENT_CYCLE.indexOf(targetEl as typeof ELEMENT_CYCLE[number]);
  if (dayIdx < 0 || targetIdx < 0) return "";
  const sameParity = STEM_YIN_YANG[dayStem] === STEM_YIN_YANG[targetStem];
  const diff = (targetIdx - dayIdx + 5) % 5;
  if (diff === 0) return sameParity ? "比肩" : "劫财";
  if (diff === 1) return sameParity ? "食神" : "伤官";
  if (diff === 2) return sameParity ? "偏财" : "正财";
  if (diff === 3) return sameParity ? "七杀" : "正官";
  return sameParity ? "偏印" : "正印";
}

function branchTenGodOf(dayStem: string, branch: string): string {
  const mainStem = BRANCH_MAIN_STEM[branch];
  return mainStem ? tenGodOf(dayStem, mainStem) : "";
}

const SEASONS: Record<string, string> = {
  寅: "初春", 卯: "仲春", 辰: "季春", 巳: "初夏", 午: "仲夏", 未: "季夏",
  申: "初秋", 酉: "仲秋", 戌: "季秋", 亥: "初冬", 子: "仲冬", 丑: "季冬",
};

const STEM_COMBINES: Record<string, string> = {
  己甲: "甲己合", 甲己: "甲己合", 庚乙: "乙庚合", 乙庚: "乙庚合", 辛丙: "丙辛合", 丙辛: "丙辛合",
  壬丁: "丁壬合", 丁壬: "丁壬合", 癸戊: "戊癸合", 戊癸: "戊癸合",
};

const BRANCH_RELATIONS: Record<string, string[]> = {
  子午: ["相冲"], 午子: ["相冲"], 丑未: ["相冲"], 未丑: ["相冲"], 寅申: ["相冲"], 申寅: ["相冲"],
  卯酉: ["相冲"], 酉卯: ["相冲"], 辰戌: ["相冲"], 戌辰: ["相冲"], 巳亥: ["相冲"], 亥巳: ["相冲"],
  子丑: ["六合"], 丑子: ["六合"], 寅亥: ["六合", "相破"], 亥寅: ["六合", "相破"], 卯戌: ["六合"], 戌卯: ["六合"],
  辰酉: ["六合"], 酉辰: ["六合"], 巳申: ["六合", "相破"], 申巳: ["六合", "相破"], 午未: ["六合"], 未午: ["六合"],
  子未: ["相害"], 未子: ["相害"], 丑午: ["相害"], 午丑: ["相害"], 寅巳: ["相害"], 巳寅: ["相害"],
  卯辰: ["相害"], 辰卯: ["相害"], 申亥: ["相害"], 亥申: ["相害"], 酉戌: ["相害"], 戌酉: ["相害"],
  子酉: ["相破"], 酉子: ["相破"], 丑辰: ["相破"], 辰丑: ["相破"], 卯午: ["相破"], 午卯: ["相破"], 未戌: ["相破"], 戌未: ["相破"],
  子卯: ["相刑"], 卯子: ["相刑"],
};

const TRINES = [
  { branches: ["申", "子", "辰"], label: "申子辰三合水局" },
  { branches: ["亥", "卯", "未"], label: "亥卯未三合木局" },
  { branches: ["寅", "午", "戌"], label: "寅午戌三合火局" },
  { branches: ["巳", "酉", "丑"], label: "巳酉丑三合金局" },
  { branches: ["寅", "卯", "辰"], label: "寅卯辰三会木方" },
  { branches: ["巳", "午", "未"], label: "巳午未三会火方" },
  { branches: ["申", "酉", "戌"], label: "申酉戌三会金方" },
  { branches: ["亥", "子", "丑"], label: "亥子丑三会水方" },
];

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function assertInteger(value: string, min: number, max: number, label: string) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) throw new Error(`${label}格式不正确`);
  return parsed;
}

function toClockSolar(form: BaziForm) {
  const year = assertInteger(form.year, 1900, 2099, "年份");
  const month = assertInteger(form.month, 1, 12, "月份");
  const day = assertInteger(form.day, 1, 31, "日期");
  const hour = assertInteger(form.hour, 0, 23, "小时");
  const minute = assertInteger(form.minute, 0, 59, "分钟");

  let solar: Solar;
  if (form.calendar === "lunar") {
    const lunarMonth = form.isLeap ? -month : month;
    solar = Lunar.fromYmdHms(year, lunarMonth, day, hour, minute, 0).getSolar();
  } else {
    solar = Solar.fromYmdHms(year, month, day, hour, minute, 0);
    if (solar.getYear() !== year || solar.getMonth() !== month || solar.getDay() !== day) throw new Error("公历日期不存在");
  }

  return solar;
}

function solarParts(solar: Solar): SolarDateParts {
  return {
    year: solar.getYear(),
    month: solar.getMonth(),
    day: solar.getDay(),
    hour: solar.getHour(),
    minute: solar.getMinute(),
  };
}

function solarTimeDetails(form: BaziForm) {
  const localSolar = toClockSolar(form);
  if (!form.trueSolar) return { localSolar, solar: localSolar, trueSolar: null as TrueSolarTime | null };
  const trueSolar = calculateTrueSolarTime(solarParts(localSolar), form.longitude);
  const solar = Solar.fromYmdHms(trueSolar.year, trueSolar.month, trueSolar.day, trueSolar.hour, trueSolar.minute, 0);
  return { localSolar, solar, trueSolar };
}

function detectRelations(pillars: Array<{ label: string; gan: string; zhi: string }>) {
  const found = new Set<string>();
  for (let left = 0; left < pillars.length; left += 1) {
    for (let right = left + 1; right < pillars.length; right += 1) {
      const a = pillars[left];
      const b = pillars[right];
      const stemRelation = STEM_COMBINES[`${a.gan}${b.gan}`];
      if (stemRelation) found.add(`${a.label}干${a.gan}与${b.label}干${b.gan}：${stemRelation}`);
      const branchRelations = BRANCH_RELATIONS[`${a.zhi}${b.zhi}`] ?? [];
      for (const branchRelation of branchRelations) found.add(`${a.label}支${a.zhi}与${b.label}支${b.zhi}：${branchRelation}`);
      if (a.zhi === b.zhi && ["辰", "午", "酉", "亥"].includes(a.zhi)) found.add(`${a.label}支与${b.label}支：${a.zhi}${a.zhi}自刑`);
    }
  }
  const branches = pillars.map((item) => item.zhi);
  for (const trine of TRINES) {
    if (trine.branches.every((branch) => branches.includes(branch))) found.add(trine.label);
  }
  if (["寅", "巳", "申"].every((branch) => branches.includes(branch))) found.add("寅巳申三刑");
  if (["丑", "戌", "未"].every((branch) => branches.includes(branch))) found.add("丑戌未三刑");
  return [...found];
}

export function diffRelations(
  natalPillars: Array<{ label: string; gan: string; zhi: string }>,
  extraPillars: Array<{ label: string; gan: string; zhi: string }>,
) {
  const natalSet = new Set(detectRelations(natalPillars));
  return detectRelations([...natalPillars, ...extraPillars]).filter(
    (item) => !natalSet.has(item) && extraPillars.some((pillar) => item.includes(pillar.label)),
  );
}

function elementRelation(left: string, right: string) {
  if (left === right) return `同为${left}`;
  const generates: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
  const controls: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
  if (generates[left] === right) return `甲方${left}生乙方${right}`;
  if (generates[right] === left) return `乙方${right}生甲方${left}`;
  if (controls[left] === right) return `甲方${left}克乙方${right}`;
  if (controls[right] === left) return `乙方${right}克甲方${left}`;
  return `${left}与${right}`;
}

function topElements(chart: BaziChart) {
  return [...chart.elements].sort((left, right) => right.value - left.value).slice(0, 2).map((item) => item.name).join("、");
}

export function analyzeBaziSynastry(left: BaziChart, right: BaziChart): BaziSynastry {
  const leftDay = left.pillars.find((item) => item.key === "day")!;
  const rightDay = right.pillars.find((item) => item.key === "day")!;
  const directDayRelations = BRANCH_RELATIONS[`${leftDay.zhi}${rightDay.zhi}`] ?? [];
  const dayBranchEvidence = leftDay.zhi === rightDay.zhi
    ? `${leftDay.zhi}${rightDay.zhi}同支`
    : directDayRelations.length
      ? `${leftDay.zhi}与${rightDay.zhi}：${directDayRelations.join("、")}`
      : `${leftDay.zhi}与${rightDay.zhi}无直接六合、冲、刑、害、破`;

  const leftPillars = left.pillars.map((item) => ({ label: `甲方${item.label}`, gan: item.gan, zhi: item.zhi }));
  const rightPillars = right.pillars.map((item) => ({ label: `乙方${item.label}`, gan: item.gan, zhi: item.zhi }));
  const crossRelations: string[] = [];
  for (const a of leftPillars) {
    for (const b of rightPillars) {
      const stemRelation = STEM_COMBINES[`${a.gan}${b.gan}`];
      if (stemRelation) crossRelations.push(`${a.label}干${a.gan}与${b.label}干${b.gan}：${stemRelation}`);
      for (const relation of BRANCH_RELATIONS[`${a.zhi}${b.zhi}`] ?? []) {
        crossRelations.push(`${a.label}支${a.zhi}与${b.label}支${b.zhi}：${relation}`);
      }
    }
  }

  const leftLuck = left.targetYear.activeLuck?.ganZhi ?? "未进入所列大运";
  const rightLuck = right.targetYear.activeLuck?.ganZhi ?? "未进入所列大运";
  const axes: BaziSynastryAxis[] = [
    {
      title: "日主关系",
      left: `${left.dayMaster.yinYang}${left.dayMaster.element}${left.dayMaster.gan}`,
      right: `${right.dayMaster.yinYang}${right.dayMaster.element}${right.dayMaster.gan}`,
      evidence: elementRelation(left.dayMaster.element, right.dayMaster.element),
      reading: "先比较双方表达、行动和承压方式。五行生克只说明互动方向，不直接代表关系好坏。",
    },
    {
      title: "日支互动",
      left: `日支${leftDay.zhi}`,
      right: `日支${rightDay.zhi}`,
      evidence: dayBranchEvidence,
      reading: "日支可作为亲密相处的观察入口，还要结合双方日主、月令与整盘关系，不能单独判断婚姻结果。",
    },
    {
      title: "月令节奏",
      left: `${left.monthCommand.season}${left.monthCommand.zhi}月 · ${left.monthCommand.element}`,
      right: `${right.monthCommand.season}${right.monthCommand.zhi}月 · ${right.monthCommand.element}`,
      evidence: elementRelation(left.monthCommand.element, right.monthCommand.element),
      reading: "月令用于比较两人的生活节奏、环境适应和做事侧重点，差异需要落实到具体分工与沟通。",
    },
    {
      title: "五行结构",
      left: `字面较多：${topElements(left)}`,
      right: `字面较多：${topElements(right)}`,
      evidence: "仅比较字面与藏干权重",
      reading: "这里用于观察资源侧重是否相同或互补，不据此自动判断旺衰、喜用神或谁补谁。",
    },
    {
      title: "阶段节奏",
      left: `${left.targetYear.year}年 · ${leftLuck}大运`,
      right: `${right.targetYear.year}年 · ${rightLuck}大运`,
      evidence: `共同流年${left.targetYear.ganZhi}`,
      reading: "比较双方当前生活阶段是否同步。具体事件仍需分别检查流年与各自原局、大运的关系。",
    },
  ];

  return {
    mode: "八字合盘",
    axes,
    highlights: [
      `双方日主为${left.dayMaster.gan}${left.dayMaster.element}与${right.dayMaster.gan}${right.dayMaster.element}，先从${elementRelation(left.dayMaster.element, right.dayMaster.element)}理解互动方向。`,
      `双方日支为${leftDay.zhi}与${rightDay.zhi}；${dayBranchEvidence}。`,
      crossRelations.length ? `两张盘之间检出${crossRelations.length}条可核对的干支关系，需结合所在柱位逐条判断。` : "两张盘之间未检出直接天干五合或地支六合、冲、刑、害、破。",
    ],
    crossRelations: [...new Set(crossRelations)].slice(0, 16),
    caveat: "八字合盘用于比较互动方式与阶段节奏，不提供匹配分数，也不把关系结果说成必然。出生时间、节气交界、晚子时和地方时口径都会影响判断。",
  };
}

function elementDistribution(pillars: BaziPillar[]) {
  const values: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const pillar of pillars) {
    values[pillar.ganElement] += 1;
    pillar.hiddenStems.forEach((stem, index) => {
      const weights = [0.6, 0.3, 0.1];
      values[STEM_ELEMENTS[stem]] += weights[index] ?? 0.1;
    });
  }
  const total = Object.values(values).reduce((sum, value) => sum + value, 0);
  const result = Object.entries(values).map(([name, value]) => ({
    name,
    value: Number(value.toFixed(1)),
    percent: Math.round((value / total) * 100),
  }));
  const difference = 100 - result.reduce((sum, item) => sum + item.percent, 0);
  if (difference) {
    const largest = result.reduce((best, item, index) => item.value > result[best].value ? index : best, 0);
    result[largest].percent += difference;
  }
  return result;
}

export function calculateBazi(form: BaziForm, targetYear = new Date().getFullYear()): BaziChart {
  const timeDetails = solarTimeDetails(form);
  const { localSolar, solar } = timeDetails;
  const lunar = solar.getLunar();
  const eightChar = lunar.getEightChar();
  eightChar.setSect(form.dayDivide === "forward" ? 1 : 2);

  const source = [
    { key: "year" as const, label: "年柱", gan: eightChar.getYearGan(), zhi: eightChar.getYearZhi(), tenGod: eightChar.getYearShiShenGan(), hidden: eightChar.getYearHideGan(), hiddenGods: eightChar.getYearShiShenZhi(), naYin: eightChar.getYearNaYin(), stage: eightChar.getYearDiShi(), kong: eightChar.getYearXunKong() },
    { key: "month" as const, label: "月柱", gan: eightChar.getMonthGan(), zhi: eightChar.getMonthZhi(), tenGod: eightChar.getMonthShiShenGan(), hidden: eightChar.getMonthHideGan(), hiddenGods: eightChar.getMonthShiShenZhi(), naYin: eightChar.getMonthNaYin(), stage: eightChar.getMonthDiShi(), kong: eightChar.getMonthXunKong() },
    { key: "day" as const, label: "日柱", gan: eightChar.getDayGan(), zhi: eightChar.getDayZhi(), tenGod: "日主", hidden: eightChar.getDayHideGan(), hiddenGods: eightChar.getDayShiShenZhi(), naYin: eightChar.getDayNaYin(), stage: eightChar.getDayDiShi(), kong: eightChar.getDayXunKong() },
    { key: "time" as const, label: "时柱", gan: eightChar.getTimeGan(), zhi: eightChar.getTimeZhi(), tenGod: eightChar.getTimeShiShenGan(), hidden: eightChar.getTimeHideGan(), hiddenGods: eightChar.getTimeShiShenZhi(), naYin: eightChar.getTimeNaYin(), stage: eightChar.getTimeDiShi(), kong: eightChar.getTimeXunKong() },
  ];

  const pillars: BaziPillar[] = source.map((item) => ({
    key: item.key,
    label: item.label,
    gan: item.gan,
    zhi: item.zhi,
    ganElement: STEM_ELEMENTS[item.gan],
    zhiElement: BRANCH_ELEMENTS[item.zhi],
    tenGod: item.tenGod,
    hiddenStems: item.hidden,
    hiddenElements: item.hidden.map((stem) => STEM_ELEMENTS[stem]),
    hiddenTenGods: item.hiddenGods,
    naYin: item.naYin,
    growthStage: item.stage,
    xunKong: item.kong,
  }));

  const birthYear = solar.getYear();
  const nominalAge = Math.max(1, targetYear - birthYear + 1);
  const dayStem = eightChar.getDayGan();
  const yun = eightChar.getYun(form.gender === "男" ? 1 : 0, 2);
  const luckItems = yun.getDaYun(10).slice(1).map((item) => ({
    ganZhi: item.getGanZhi(),
    startAge: item.getStartAge(),
    endAge: item.getEndAge(),
    startYear: item.getStartYear(),
    endYear: item.getEndYear(),
  }));
  const annualLunar = Solar.fromYmdHms(targetYear, 7, 1, 12, 0, 0).getLunar();
  const annualGanZhi = annualLunar.getYearInGanZhiByLiChun();
  const annualPillar = { label: `${targetYear}流年`, gan: annualGanZhi[0], zhi: annualGanZhi[1] };
  const natalRelationPillars = pillars.map((item) => ({ label: item.label, gan: item.gan, zhi: item.zhi }));
  const annualRelations = diffRelations(natalRelationPillars, [annualPillar]);

  const activeLuck = luckItems.find((item) => targetYear >= item.startYear && targetYear <= item.endYear) ?? null;
  const activeLuckPillar = activeLuck
    ? { label: `${activeLuck.ganZhi}大运`, gan: activeLuck.ganZhi[0], zhi: activeLuck.ganZhi[1] }
    : null;
  const activeLuckAnalysis = activeLuck && activeLuckPillar
    ? {
        ...activeLuck,
        stemTenGod: tenGodOf(dayStem, activeLuckPillar.gan),
        branchTenGod: branchTenGodOf(dayStem, activeLuckPillar.zhi),
        relations: diffRelations(natalRelationPillars, [activeLuckPillar]),
      }
    : null;

  const nextThreeYears: BaziYearItem[] = [0, 1, 2].map((offset) => {
    const year = targetYear + offset;
    const yearLunar = Solar.fromYmdHms(year, 7, 1, 12, 0, 0).getLunar();
    const ganZhi = yearLunar.getYearInGanZhiByLiChun();
    const yearPillar = { label: `${year}流年`, gan: ganZhi[0], zhi: ganZhi[1] };
    const luckForYear = luckItems.find((item) => year >= item.startYear && year <= item.endYear) ?? null;
    const extraPillars = luckForYear
      ? [{ label: `${luckForYear.ganZhi}大运`, gan: luckForYear.ganZhi[0], zhi: luckForYear.ganZhi[1] }, yearPillar]
      : [yearPillar];
    const relations = diffRelations(natalRelationPillars, extraPillars)
      .filter((item) => item.includes(`${year}流年`));
    if (luckForYear && luckForYear.ganZhi === ganZhi) {
      relations.unshift(`${year}流年与${luckForYear.ganZhi}大运岁运并临`);
    }
    return {
      year,
      ganZhi,
      stemTenGod: tenGodOf(dayStem, ganZhi[0]),
      branchTenGod: branchTenGodOf(dayStem, ganZhi[1]),
      relations,
    };
  });

  const startParts = [yun.getStartYear() ? `${yun.getStartYear()}年` : "", yun.getStartMonth() ? `${yun.getStartMonth()}个月` : "", yun.getStartDay() ? `${yun.getStartDay()}天` : ""].filter(Boolean);

  return {
    mode: "八字",
    gender: form.gender,
    birthYear,
    nominalAge,
    localDate: formatSolarDate(solarParts(localSolar)),
    solarDate: `${solar.toYmd()} ${pad(solar.getHour())}:${pad(solar.getMinute())}`,
    lunarDate: lunar.toString(),
    correctedTime: timeDetails.trueSolar ? trueSolarDescription(timeDetails.trueSolar, form.longitude) : "北京时间（东八区）",
    pillars,
    dayMaster: { gan: eightChar.getDayGan(), yinYang: STEM_YIN_YANG[eightChar.getDayGan()], element: STEM_ELEMENTS[eightChar.getDayGan()] },
    monthCommand: { zhi: eightChar.getMonthZhi(), season: SEASONS[eightChar.getMonthZhi()], element: BRANCH_ELEMENTS[eightChar.getMonthZhi()] },
    elements: elementDistribution(pillars),
    relations: detectRelations(natalRelationPillars),
    luck: {
      direction: yun.isForward() ? "顺排" : "逆排",
      startText: startParts.length ? `约${startParts.join("")}起运` : "出生后即起运",
      startDate: yun.getStartSolar().toYmd(),
      items: luckItems,
    },
    targetYear: {
      year: targetYear,
      ganZhi: annualGanZhi,
      activeLuck,
      relations: annualRelations,
      activeLuckAnalysis,
      nextThreeYears,
    },
  };
}

function isSupportingElement(dayElement: string, targetElement: string) {
  const generates: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
  return dayElement === targetElement || generates[targetElement] === dayElement;
}

function baziChatPayload(chart: BaziChart) {
  const dayStem = chart.dayMaster.gan;
  const monthBranchTenGod = branchTenGodOf(dayStem, chart.monthCommand.zhi);
  const deLing = isSupportingElement(chart.dayMaster.element, chart.monthCommand.element);
  const rootedBranches = chart.pillars
    .filter((pillar) => pillar.hiddenElements.some((el) => isSupportingElement(chart.dayMaster.element, el)))
    .map((pillar) => `${pillar.label}${pillar.zhi}`);
  const revealedTenGods = chart.pillars
    .filter((pillar) => pillar.key !== "day")
    .map((pillar) => `${pillar.label}${pillar.gan}(${pillar.tenGod})`);

  const domainLabels: Record<BaziPillar["key"], string> = {
    year: "祖辈与早年",
    month: "父母、同辈与事业入口",
    day: "自身与伴侣",
    time: "子女、产出与晚年",
  };
  const pillarDomains = chart.pillars.map((pillar) => ({
    pillar: pillar.label,
    domain: domainLabels[pillar.key],
    ganZhi: `${pillar.gan}${pillar.zhi}`,
    stemTenGod: pillar.tenGod,
    branchMainTenGod: branchTenGodOf(dayStem, pillar.zhi),
  }));

  const nativeSummary = {
    gender: chart.gender,
    birthYear: chart.birthYear,
    nominalAge: chart.nominalAge,
    monthCommandTenGod: monthBranchTenGod,
    dayMasterSupport: {
      status: deLing ? "得令" : "失令",
      monthCommandElement: chart.monthCommand.element,
      rootedBranches,
      revealedTenGods,
    },
    pillarDomains,
  };

  const luckTimeline = chart.luck.items.map((item, idx) => ({
    step: idx + 1,
    ganZhi: item.ganZhi,
    startAge: item.startAge,
    endAge: item.endAge,
    startYear: item.startYear,
    endYear: item.endYear,
    stemTenGod: tenGodOf(dayStem, item.ganZhi[0]),
    branchTenGod: branchTenGodOf(dayStem, item.ganZhi[1]),
    status: chart.targetYear.year > item.endYear
      ? "已过"
      : chart.targetYear.year >= item.startYear
        ? "当前"
        : "未到",
  }));

  return {
    mode: chart.mode,
    gender: chart.gender,
    birthYear: chart.birthYear,
    nominalAge: chart.nominalAge,
    note: "以下为本地历法引擎生成的结构化四柱数据，不含用户姓名。五行数值仅为字面与藏干权重，不可直接替代月令、根气与透干判断。",
    calendar: { local: chart.localDate, solar: chart.solarDate, lunar: chart.lunarDate, timeBasis: chart.correctedTime },
    dayMaster: chart.dayMaster,
    monthCommand: chart.monthCommand,
    nativeSummary,
    pillars: chart.pillars,
    elementDistribution: chart.elements,
    natalRelations: chart.relations,
    luck: chart.luck,
    luckTimeline,
    targetYear: chart.targetYear,
  };
}

export function serializeBaziForChat(chart: BaziChart) {
  return JSON.stringify(baziChatPayload(chart));
}

export function serializeBaziSynastryForChat(primary: BaziChart, companion: BaziChart, synastry: BaziSynastry) {
  return JSON.stringify({
    mode: synastry.mode,
    note: "以下为两张八字的结构化排盘与交叉关系，不含命盘称呼。合盘不提供匹配分数。",
    primary: baziChatPayload(primary),
    companion: baziChatPayload(companion),
    synastry,
  });
}
