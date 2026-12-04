import assert from "node:assert/strict";
import test from "node:test";
import { analyzeBaziSynastry, calculateBazi, serializeBaziForChat, serializeBaziSynastryForChat } from "../lib/bazi/calculate.ts";

const baseForm = {
  chartType: "bazi",
  name: "校验样例",
  calendar: "solar",
  year: "1977",
  month: "9",
  day: "23",
  hour: "19",
  minute: "0",
  gender: "女",
  isLeap: false,
  trueSolar: false,
  longitude: "120",
  dayDivide: "current",
};

test("calculates a known four-pillar example and forward luck cycle", () => {
  const chart = calculateBazi(baseForm, 2026);
  assert.deepEqual(chart.pillars.map((pillar) => `${pillar.gan}${pillar.zhi}`), ["丁巳", "己酉", "癸未", "壬戌"]);
  assert.equal(chart.dayMaster.gan, "癸");
  assert.equal(chart.luck.direction, "顺排");
  assert.equal(chart.luck.items[0].ganZhi, "庚戌");
  assert.equal(chart.luck.items[0].startYear, 1982);
  assert.ok(chart.relations.includes("年柱干丁与时柱干壬：丁壬合"));
  assert.equal(chart.elements.reduce((sum, item) => sum + item.percent, 0), 100);
});

test("solar and lunar inputs resolve to the same chart", () => {
  const solarChart = calculateBazi(baseForm, 2026);
  const lunarChart = calculateBazi({ ...baseForm, calendar: "lunar", year: "1977", month: "8", day: "11" }, 2026);
  assert.deepEqual(lunarChart.pillars, solarChart.pillars);
  assert.equal(lunarChart.solarDate, solarChart.solarDate);
});

test("builds an evidence-based Bazi synastry without a compatibility score", () => {
  const primary = calculateBazi(baseForm, 2026);
  const companion = calculateBazi({
    ...baseForm,
    name: "乙方",
    year: "1992",
    month: "8",
    day: "18",
    hour: "10",
    gender: "男",
  }, 2026);
  const synastry = analyzeBaziSynastry(primary, companion);
  const payload = JSON.parse(serializeBaziSynastryForChat(primary, companion, synastry));

  assert.equal(synastry.mode, "八字合盘");
  assert.equal(synastry.axes.length, 5);
  assert.equal(Object.hasOwn(synastry, "score"), false);
  assert.match(synastry.caveat, /不提供匹配分数/);
  assert.equal(payload.mode, "八字合盘");
  assert.equal(payload.primary.mode, "八字");
  assert.equal(payload.companion.mode, "八字");
});

test("computes activeLuckAnalysis, nextThreeYears, nativeSummary and luckTimeline for AI chat", () => {
  const chart = calculateBazi(baseForm, 2026);
  assert.equal(chart.gender, "女");
  assert.equal(chart.birthYear, 1977);
  assert.equal(chart.nominalAge, 50);

  assert.ok(chart.targetYear.activeLuckAnalysis);
  assert.ok(chart.targetYear.activeLuckAnalysis.stemTenGod);
  assert.ok(chart.targetYear.activeLuckAnalysis.branchTenGod);
  assert.ok(Array.isArray(chart.targetYear.activeLuckAnalysis.relations));

  assert.equal(chart.targetYear.nextThreeYears.length, 3);
  assert.deepEqual(chart.targetYear.nextThreeYears.map((item) => item.year), [2026, 2027, 2028]);
  assert.ok(chart.targetYear.nextThreeYears.every((item) => item.stemTenGod && item.branchTenGod && Array.isArray(item.relations)));

  const chatPayload = JSON.parse(serializeBaziForChat(chart));
  assert.equal(chatPayload.gender, "女");
  assert.equal(chatPayload.nominalAge, 50);
  assert.ok(chatPayload.nativeSummary.dayMasterSupport.status === "得令" || chatPayload.nativeSummary.dayMasterSupport.status === "失令");
  assert.equal(chatPayload.nativeSummary.pillarDomains.length, 4);
  assert.ok(Array.isArray(chatPayload.luckTimeline));
  assert.ok(chatPayload.luckTimeline.some((item) => item.status === "当前"));
  assert.ok(chatPayload.luckTimeline.some((item) => item.status === "已过"));
  assert.ok(chatPayload.luckTimeline.some((item) => item.status === "未到"));
});
