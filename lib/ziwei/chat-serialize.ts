import { displayPalaceName, samePalaceName } from "./palace-names.ts";
import { detectChartPatterns, type DetectedPattern } from "./patterns.ts";

export type SerializableStar = {
  name: string;
  brightness?: string;
  mutagen?: string;
};

export type SerializablePalace = {
  index: number;
  name: string;
  isBodyPalace: boolean;
  heavenlyStem: string;
  earthlyBranch: string;
  majorStars: SerializableStar[];
  minorStars: SerializableStar[];
  adjectiveStars: SerializableStar[];
  decadal: {
    range: [number, number];
    heavenlyStem: string;
    earthlyBranch: string;
  };
  ages: number[];
};

export type SerializableHoroscopeItem = {
  index: number;
  name: string;
  heavenlyStem?: string;
  earthlyBranch?: string;
  palaceNames: string[];
  mutagen: string[];
};

export type SerializableHoroscope = {
  solarDate?: string;
  lunarDate?: string;
  decadal: SerializableHoroscopeItem;
  age?: { nominalAge?: number };
  yearly: SerializableHoroscopeItem;
};

export type SerializableSurround = {
  target: SerializablePalace;
  opposite: SerializablePalace;
  wealth: SerializablePalace;
  career: SerializablePalace;
};

export type SerializableChart = {
  gender: string;
  solarDate: string;
  lunarDate: string;
  chineseDate: string;
  time: string;
  timeRange: string;
  timeBasis: string;
  zodiac?: string;
  earthlyBranchOfSoulPalace: string;
  earthlyBranchOfBodyPalace: string;
  soul: string;
  body: string;
  fiveElementsClass: string;
  palaces: SerializablePalace[];
  surroundedPalaces?: (index: number) => SerializableSurround;
};

const MUTAGEN_LABELS = ["禄", "权", "科", "忌"] as const;

// 十天干四化表（用于大限时间线推算四化落宫）
const STEM_MUTAGENS: Record<string, [string, string, string, string]> = {
  甲: ["廉贞", "破军", "武曲", "太阳"],
  乙: ["天机", "天梁", "紫微", "太阴"],
  丙: ["天同", "天机", "文昌", "廉贞"],
  丁: ["太阴", "天同", "天机", "巨门"],
  戊: ["贪狼", "太阴", "右弼", "天机"],
  己: ["武曲", "贪狼", "天梁", "文曲"],
  庚: ["太阳", "武曲", "太阴", "天同"],
  辛: ["巨门", "太阳", "文曲", "文昌"],
  壬: ["天梁", "紫微", "左辅", "武曲"],
  癸: ["破军", "巨门", "太阴", "贪狼"],
};

const BRANCH_ORDER = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"] as const;

export function normalizeBrightnessLabel(value?: string) {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return "";
  if (trimmed === "不") return "不得地";
  return trimmed;
}

export function questionPalaceName(question: string, fallback = "命宫") {
  const explicitMatch = question.match(/(命宫|兄弟宫|夫妻宫|子女宫|财帛宫|疾厄宫|迁移宫|交友宫|朋友宫|仆役宫|官禄宫|事业宫|田宅宫|福德宫|父母宫)/);
  if (explicitMatch) {
    const matched = explicitMatch[1];
    if (matched === "命宫") return "命宫";
    if (matched === "交友宫" || matched === "朋友宫" || matched === "仆役宫") return "朋友";
    if (matched === "事业宫" || matched === "官禄宫") return "官禄";
    return matched.replace(/宫$/, "");
  }
  if (/命主|画像|前事|定盘|我是谁|什么样的人/.test(question)) return "命宫";
  if (/整体|命格|性格|自我|人生方向/.test(question)) return "命宫";
  if (/事业|工作|职业|创业|公职|升职/.test(question)) return "官禄";
  if (/财|收入|赚钱|投资|资源/.test(question)) return "财帛";
  if (/感情|婚姻|伴侣|夫妻|恋爱/.test(question)) return "夫妻";
  if (/外地|迁移|出国|换城市|平台/.test(question)) return "迁移";
  if (/健康|身体|疾病|压力/.test(question)) return "疾厄";
  if (/兄弟|姐妹|手足|同辈/.test(question)) return "兄弟";
  if (/子女|孩子|亲子|作品|创作/.test(question)) return "子女";
  if (/朋友|人脉|合作|同事|下属/.test(question)) return "朋友";
  if (/田宅|房产|房子|居住|家庭环境/.test(question)) return "田宅";
  if (/福德|内心|情绪|休息|精神状态/.test(question)) return "福德";
  if (/父母|长辈|师长|学习资源/.test(question)) return "父母";
  return fallback;
}

function serializeStar(star: SerializableStar) {
  return {
    name: star.name,
    brightness: normalizeBrightnessLabel(star.brightness),
    mutagen: star.mutagen || "",
  };
}

function findPalaceByOffset(palaces: SerializablePalace[], index: number, step: number) {
  const target = palaces.find((p) => p.index === index);
  if (!target) return null;
  const branchIdx = BRANCH_ORDER.indexOf(target.earthlyBranch as typeof BRANCH_ORDER[number]);
  if (branchIdx >= 0) {
    const nextBranch = BRANCH_ORDER[(branchIdx + step + 12) % 12];
    const byBranch = palaces.find((p) => p.earthlyBranch === nextBranch);
    if (byBranch) return byBranch;
  }
  const pos = palaces.findIndex((p) => p.index === index);
  return palaces[(pos + step + palaces.length) % palaces.length] ?? null;
}

function getSurroundPalaces(chart: SerializableChart, index: number) {
  if (chart.surroundedPalaces) {
    try {
      const s = chart.surroundedPalaces(index);
      if (s?.target && s?.opposite && s?.wealth && s?.career) return s;
    } catch {
      // Fallback to structural branch offset when serialized charts omit runtime methods.
    }
  }
  const target = chart.palaces.find((p) => p.index === index) ?? chart.palaces[0];
  const opposite = findPalaceByOffset(chart.palaces, index, 6) ?? target;
  const wealth = findPalaceByOffset(chart.palaces, index, 8) ?? target;
  const career = findPalaceByOffset(chart.palaces, index, 4) ?? target;
  return { target, opposite, wealth, career };
}

function findStarLocation(palaces: SerializablePalace[], starName: string) {
  for (const palace of palaces) {
    const inPalace = [...palace.majorStars, ...palace.minorStars, ...palace.adjectiveStars]
      .some((s) => s.name === starName);
    if (inPalace) return displayPalaceName(palace.name);
  }
  return "";
}

function buildFourMutagensList(palaces: SerializablePalace[], mutagenStars: string[]) {
  return mutagenStars.slice(0, 4).map((starName, idx) => {
    const label = MUTAGEN_LABELS[idx] ?? "";
    const palaceName = findStarLocation(palaces, starName);
    return {
      mutagen: label,
      star: starName,
      palaceName: palaceName || "未知宫位",
    };
  });
}

function formatTargetYear(targetDate: string, chartSolarDate: string) {
  const fromTarget = targetDate.match(/^(\d{4})/);
  if (fromTarget) return Number(fromTarget[1]);
  const fromSolar = chartSolarDate.match(/^(\d{4})/);
  if (fromSolar) return Number(fromSolar[1]);
  return new Date().getFullYear();
}

function birthYearFromSolar(solarDate: string) {
  const m = solarDate.match(/^(\d{4})/);
  return m ? Number(m[1]) : null;
}

function timingPalaceName(chart: SerializableChart, index: number) {
  return displayPalaceName(chart.palaces.find((palace) => palace.index === index)?.name ?? "未知宫位");
}

function buildScopePalaceMap(chart: SerializableChart, scopePalaceNames: string[]) {
  return chart.palaces.map((natalPalace, idx) => ({
    scopePalace: displayPalaceName(scopePalaceNames[natalPalace.index] ?? scopePalaceNames[idx] ?? ""),
    natalPalace: displayPalaceName(natalPalace.name),
    stemBranch: `${natalPalace.heavenlyStem}${natalPalace.earthlyBranch}`,
  })).filter((entry) => entry.scopePalace);
}

export function serializeOneZiweiChart(
  chart: SerializableChart,
  horoscope: SerializableHoroscope | null,
  targetDate: string,
  focusPalace: SerializablePalace | null,
  patterns: DetectedPattern[],
) {
  const targetYear = formatTargetYear(targetDate, chart.solarDate);
  const birthYear = birthYearFromSolar(chart.solarDate);
  const nominalAge = horoscope?.age?.nominalAge ?? (birthYear ? Math.max(1, targetYear - birthYear + 1) : null);

  const palacesPayload = chart.palaces.map((palace) => {
    const surround = getSurroundPalaces(chart, palace.index);
    const isEmpty = palace.majorStars.length === 0;
    const oppositeMajorStars = surround.opposite.majorStars.map(serializeStar);

    return {
      index: palace.index,
      name: displayPalaceName(palace.name),
      stemBranch: `${palace.heavenlyStem}${palace.earthlyBranch}`,
      bodyPalace: palace.isBodyPalace,
      majorStars: palace.majorStars.map(serializeStar),
      minorStars: palace.minorStars.map(serializeStar),
      adjectiveStars: palace.adjectiveStars.map((star) => star.name),
      oppositePalace: {
        name: displayPalaceName(surround.opposite.name),
        stemBranch: `${surround.opposite.heavenlyStem}${surround.opposite.earthlyBranch}`,
        majorStars: oppositeMajorStars,
      },
      trinePalaces: [
        {
          role: "财帛位",
          name: displayPalaceName(surround.wealth.name),
          stemBranch: `${surround.wealth.heavenlyStem}${surround.wealth.earthlyBranch}`,
          majorStars: surround.wealth.majorStars.map(serializeStar),
        },
        {
          role: "官禄位",
          name: displayPalaceName(surround.career.name),
          stemBranch: `${surround.career.heavenlyStem}${surround.career.earthlyBranch}`,
          majorStars: surround.career.majorStars.map(serializeStar),
        },
      ],
      ...(isEmpty
        ? {
            borrowedMajorStars: oppositeMajorStars,
            borrowNote: "本宫为空宫，借对宫主星并结合三方四正参看。",
          }
        : {}),
      decadalRange: palace.decadal.range,
      ages: palace.ages,
    };
  });

  const natalFourMutagens = chart.palaces.flatMap((palace) =>
    [...palace.majorStars, ...palace.minorStars]
      .filter((star) => Boolean(star.mutagen))
      .map((star) => ({
        star: star.name,
        mutagen: star.mutagen as string,
        palace: displayPalaceName(palace.name),
        stemBranch: `${palace.heavenlyStem}${palace.earthlyBranch}`,
      })),
  );

  const lifePalace = chart.palaces.find((p) => samePalaceName(p.name, "命宫")) ?? chart.palaces[0];
  const bodyPalace = chart.palaces.find((p) => p.isBodyPalace) ?? lifePalace;
  const lifeSurround = getSurroundPalaces(chart, lifePalace.index);

  const nativeSummary = {
    gender: chart.gender,
    zodiac: chart.zodiac || "",
    nominalAge,
    fiveElementsClass: chart.fiveElementsClass,
    soul: chart.soul,
    body: chart.body,
    lifePalace: {
      name: displayPalaceName(lifePalace.name),
      stemBranch: `${lifePalace.heavenlyStem}${lifePalace.earthlyBranch}`,
      majorStars: lifePalace.majorStars.map(serializeStar),
      ...(lifePalace.majorStars.length === 0
        ? { borrowedMajorStars: lifeSurround.opposite.majorStars.map(serializeStar) }
        : {}),
      minorStars: lifePalace.minorStars.map((s) => s.name),
    },
    bodyPalace: {
      name: displayPalaceName(bodyPalace.name),
      stemBranch: `${bodyPalace.heavenlyStem}${bodyPalace.earthlyBranch}`,
      majorStars: bodyPalace.majorStars.map(serializeStar),
    },
  };

  const sortedDecadals = [...chart.palaces]
    .sort((a, b) => a.decadal.range[0] - b.decadal.range[0])
    .slice(0, 7);

  const decadalTimeline = sortedDecadals.map((palace, step) => {
    const [startAge, endAge] = palace.decadal.range;
    const stem = palace.decadal.heavenlyStem || palace.heavenlyStem;
    const branch = palace.decadal.earthlyBranch || palace.earthlyBranch;
    const stemMutagens = STEM_MUTAGENS[stem];
    const fourMutagensSummary = stemMutagens
      ? buildFourMutagensList(chart.palaces, stemMutagens)
          .map((item) => `${item.star}化${item.mutagen}入${item.palaceName}`)
          .join("、")
      : "";
    const status = nominalAge !== null
      ? nominalAge > endAge
        ? "已过"
        : nominalAge >= startAge
          ? "当前"
          : "未到"
      : "待核对";

    return {
      step: step + 1,
      range: `${startAge}-${endAge}岁`,
      ...(birthYear
        ? { yearRange: `${birthYear + startAge - 1}-${birthYear + endAge - 1}年` }
        : {}),
      stemBranch: `${stem}${branch}`,
      palaceName: displayPalaceName(palace.name),
      status,
      fourMutagensSummary,
    };
  });

  const decadalPalaceObj = horoscope
    ? chart.palaces.find((p) => p.index === horoscope.decadal.index)
    : undefined;
  const yearlyPalaceObj = horoscope
    ? chart.palaces.find((p) => p.index === horoscope.yearly.index)
    : undefined;

  const decadalStemBranch = horoscope?.decadal.heavenlyStem && horoscope?.decadal.earthlyBranch
    ? `${horoscope.decadal.heavenlyStem}${horoscope.decadal.earthlyBranch}`
    : decadalPalaceObj
      ? `${decadalPalaceObj.decadal.heavenlyStem || decadalPalaceObj.heavenlyStem}${decadalPalaceObj.decadal.earthlyBranch || decadalPalaceObj.earthlyBranch}`
      : "";

  const yearlyStemBranch = horoscope?.yearly.heavenlyStem && horoscope?.yearly.earthlyBranch
    ? `${horoscope.yearly.heavenlyStem}${horoscope.yearly.earthlyBranch}`
    : yearlyPalaceObj
      ? `${yearlyPalaceObj.heavenlyStem}${yearlyPalaceObj.earthlyBranch}`
      : "";

  return JSON.stringify({
    note: "以下为排盘引擎生成的结构化数据，不含用户姓名；星曜亮度已完整展开，空宫已附带借星信息。",
    basic: {
      gender: chart.gender,
      zodiac: chart.zodiac || "",
      solarDate: chart.solarDate,
      lunarDate: chart.lunarDate,
      timeBasis: chart.timeBasis,
      chineseDate: chart.chineseDate,
      time: `${chart.time} ${chart.timeRange}`,
      fiveElementsClass: chart.fiveElementsClass,
      soul: chart.soul,
      body: chart.body,
      soulPalaceBranch: chart.earthlyBranchOfSoulPalace,
      bodyPalaceBranch: chart.earthlyBranchOfBodyPalace,
      focusPalace: focusPalace ? displayPalaceName(focusPalace.name) : "命宫",
      focusPalaceStemBranch: focusPalace ? `${focusPalace.heavenlyStem}${focusPalace.earthlyBranch}` : "",
    },
    nativeSummary,
    natalFourMutagens,
    decadalTimeline,
    palaces: palacesPayload,
    currentTiming: horoscope ? {
      targetYear,
      nominalAge,
      decadal: {
        name: horoscope.decadal.name,
        stemBranch: decadalStemBranch,
        ageRange: decadalPalaceObj?.decadal.range ?? null,
        palaceIndex: horoscope.decadal.index,
        palaceName: displayPalaceName(timingPalaceName(chart, horoscope.decadal.index)),
        palaceNames: horoscope.decadal.palaceNames.map(displayPalaceName),
        scopePalaceMap: buildScopePalaceMap(chart, horoscope.decadal.palaceNames),
        mutagen: horoscope.decadal.mutagen,
        fourMutagens: buildFourMutagensList(chart.palaces, horoscope.decadal.mutagen),
      },
      yearly: {
        name: horoscope.yearly.name,
        stemBranch: yearlyStemBranch,
        palaceIndex: horoscope.yearly.index,
        palaceName: displayPalaceName(timingPalaceName(chart, horoscope.yearly.index)),
        palaceNames: horoscope.yearly.palaceNames.map(displayPalaceName),
        scopePalaceMap: buildScopePalaceMap(chart, horoscope.yearly.palaceNames),
        mutagen: horoscope.yearly.mutagen,
        fourMutagens: buildFourMutagensList(chart.palaces, horoscope.yearly.mutagen),
      },
    } : null,
    detectedPatterns: patterns,
  });
}

export function serializeZiweiChartForChat(
  chart: SerializableChart,
  horoscope: SerializableHoroscope | null,
  targetDate: string,
  focusPalace: SerializablePalace | null,
  patterns: DetectedPattern[],
  companionChart: SerializableChart | null = null,
  companionHoroscope: SerializableHoroscope | null = null,
  synastry: unknown = null,
) {
  const primary = JSON.parse(
    serializeOneZiweiChart(chart, horoscope, targetDate, focusPalace, patterns),
  ) as Record<string, unknown>;
  if (!companionChart || !synastry) return JSON.stringify(primary);
  const companionLife = companionChart.palaces.find((palace) => samePalaceName(palace.name, "命宫")) ?? companionChart.palaces[0];
  const companionPatterns = detectChartPatterns(companionChart.palaces, companionChart.earthlyBranchOfSoulPalace);
  const companion = JSON.parse(
    serializeOneZiweiChart(companionChart, companionHoroscope, targetDate, companionLife, companionPatterns),
  ) as Record<string, unknown>;
  return JSON.stringify({ mode: "合盘", primary, companion, synastry });
}
