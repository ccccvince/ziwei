import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeBrightnessLabel,
  questionPalaceName,
  serializeOneZiweiChart,
  serializeZiweiChartForChat,
} from "../lib/ziwei/chat-serialize.ts";

const BRANCHES = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"];
const PALACE_NAMES = ["命宫", "父母", "福德", "田宅", "官禄", "仆役", "迁移", "疾厄", "财帛", "子女", "夫妻", "兄弟"];

function makeSampleChart(options = {}) {
  const emptyLife = options.emptyLife ?? true;
  const palaces = BRANCHES.map((branch, index) => ({
    index,
    name: PALACE_NAMES[index],
    isBodyPalace: index === 4,
    heavenlyStem: ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸", "甲", "乙"][index],
    earthlyBranch: branch,
    majorStars: index === 0 && !emptyLife
      ? [{ name: "紫微", brightness: "庙" }]
      : index === 6
        ? [{ name: "天机", brightness: "不" }, { name: "天梁", brightness: "陷", mutagen: "权" }]
        : index === 8
          ? [{ name: "天府", brightness: "得" }]
          : index === 4
            ? [{ name: "天相", brightness: "利" }]
            : [],
    minorStars: index === 0 ? [{ name: "左辅" }] : [],
    adjectiveStars: index === 6 ? ["红鸾"] : [],
    decadal: {
      range: [index * 10 + 5, index * 10 + 14],
      heavenlyStem: "己",
      earthlyBranch: branch,
    },
    ages: [index + 1, index + 13, index + 25],
  }));

  return {
    gender: options.gender ?? "男",
    solarDate: "1995-5-20",
    lunarDate: "乙亥年四月廿一",
    chineseDate: "乙亥 辛巳 戊申 戊午",
    time: "午时",
    timeRange: "11:00~13:00",
    timeBasis: "真太阳时",
    zodiac: "猪",
    earthlyBranchOfSoulPalace: "寅",
    earthlyBranchOfBodyPalace: "午",
    soul: "破军",
    body: "天梁",
    fiveElementsClass: "木三局",
    palaces,
  };
}

test("normalizes brightness labels and infers question palace names", () => {
  assert.equal(normalizeBrightnessLabel(""), "");
  assert.equal(normalizeBrightnessLabel("   "), "");
  assert.equal(normalizeBrightnessLabel("不"), "不得地");
  assert.equal(normalizeBrightnessLabel("庙"), "庙");

  assert.equal(questionPalaceName("看看我父母宫的情况"), "父母");
  assert.equal(questionPalaceName("交友宫和合作运如何"), "朋友");
  assert.equal(questionPalaceName("帮我看看事业宫"), "官禄");
  assert.equal(questionPalaceName("请判断命主信息与前事特征"), "命宫");
  assert.equal(questionPalaceName("随便聊聊", "福德"), "福德");
});

test("serializes empty palace borrowing, mutagens, nativeSummary, decadalTimeline and currentTiming", () => {
  const chart = makeSampleChart({ emptyLife: true });
  const horoscope = {
    decadal: {
      index: 2,
      name: "大限",
      heavenlyStem: "丙",
      earthlyBranch: "辰",
      palaceNames: PALACE_NAMES,
      mutagen: ["天同", "天机", "文昌", "廉贞"],
    },
    age: { nominalAge: 32 },
    yearly: {
      index: 4,
      name: "流年",
      heavenlyStem: "丙",
      earthlyBranch: "午",
      palaceNames: PALACE_NAMES,
      mutagen: ["天同", "天机", "文昌", "廉贞"],
    },
  };

  const payload = JSON.parse(
    serializeOneZiweiChart(chart, horoscope, "2026-11-20", chart.palaces[0], []),
  );

  assert.equal(payload.nativeSummary.gender, "男");
  assert.equal(payload.nativeSummary.nominalAge, 32);
  assert.equal(payload.nativeSummary.lifePalace.borrowedMajorStars.length, 2);
  assert.equal(payload.nativeSummary.lifePalace.borrowedMajorStars[0].brightness, "不得地");

  const lifePalace = payload.palaces[0];
  assert.equal(lifePalace.borrowedMajorStars[0].name, "天机");
  assert.match(lifePalace.borrowNote, /空宫/);
  assert.equal(lifePalace.oppositePalace.name, "迁移");
  assert.deepEqual(lifePalace.trinePalaces.map((t) => t.role), ["财帛位", "官禄位"]);

  assert.ok(payload.natalFourMutagens.some((m) => m.star === "天梁" && m.mutagen === "权" && m.palace === "迁移"));
  assert.equal(payload.decadalTimeline.length, 7);
  assert.ok(payload.decadalTimeline.some((step) => step.status === "当前"));
  assert.ok(payload.decadalTimeline[0].fourMutagensSummary.includes("天梁化科入迁移"));

  assert.equal(payload.currentTiming.targetYear, 2026);
  assert.equal(payload.currentTiming.nominalAge, 32);
  assert.equal(payload.currentTiming.decadal.stemBranch, "丙辰");
  assert.deepEqual(payload.currentTiming.decadal.ageRange, [25, 34]);
  assert.equal(payload.currentTiming.decadal.scopePalaceMap.length, 12);
  assert.equal(payload.currentTiming.yearly.stemBranch, "丙午");
  assert.equal(payload.currentTiming.yearly.fourMutagens[1].palaceName, "迁移");
});

test("serializes dual charts with companion patterns in synastry mode", () => {
  const primaryChart = makeSampleChart({ emptyLife: false, gender: "男" });
  const companionChart = makeSampleChart({ emptyLife: true, gender: "女" });
  const synastry = { highlights: ["双方性格互补"], axes: [] };

  const raw = serializeZiweiChartForChat(
    primaryChart,
    null,
    "2026-11-20",
    primaryChart.palaces[0],
    [],
    companionChart,
    null,
    synastry,
  );
  const parsed = JSON.parse(raw);

  assert.equal(parsed.mode, "合盘");
  assert.equal(parsed.primary.nativeSummary.gender, "男");
  assert.equal(parsed.companion.nativeSummary.gender, "女");
  assert.ok(Array.isArray(parsed.companion.detectedPatterns));
  assert.deepEqual(parsed.synastry, synastry);
});
