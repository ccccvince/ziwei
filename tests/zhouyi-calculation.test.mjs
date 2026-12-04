import assert from "node:assert/strict";
import test from "node:test";
import {
  buildZhouyiFocusSummary,
  castZhouyi,
  deriveRelatedHexagrams,
  lineValueFromCoins,
  serializeZhouyiForChat,
} from "../lib/zhouyi/calculate.ts";

test("uses the explicit three-coin 6-9 convention", () => {
  assert.equal(lineValueFromCoins(["正", "正", "正"]), 9);
  assert.equal(lineValueFromCoins(["背", "背", "背"]), 6);
  assert.equal(lineValueFromCoins(["正", "正", "背"]), 8);
  assert.equal(lineValueFromCoins(["正", "背", "背"]), 7);
});

test("resolves lines from bottom to top in the King Wen sequence", () => {
  const result = castZhouyi([7, 8, 8, 8, 7, 8], "测试问题", "手动录入");
  assert.equal(result.primary.number, 3);
  assert.equal(result.primary.fullName, "水雷屯");
  assert.equal(result.primary.lower, "震");
  assert.equal(result.primary.upper, "坎");
  assert.deepEqual(result.movingLines, []);
  assert.equal(result.changed, null);
});

test("derives moving lines, changed hexagram and AI reference data", () => {
  const result = castZhouyi([9, 9, 9, 9, 9, 9], "六爻皆动", "铜钱起卦");
  const payload = JSON.parse(serializeZhouyiForChat(result));
  assert.equal(result.primary.fullName, "乾为天");
  assert.equal(result.changed?.fullName, "坤为地");
  assert.deepEqual(result.movingLines, [1, 2, 3, 4, 5, 6]);
  assert.match(result.readingRule, /用九/);
  assert.equal(payload.mode, "周易起卦");
  assert.equal(payload.primary.lineTexts.length, 6);
  assert.match(payload.note, /分开标注/);
});

test("maps all 64 yin-yang combinations to unique King Wen hexagrams", () => {
  const numbers = new Set();
  for (let code = 0; code < 64; code += 1) {
    const bits = code.toString(2).padStart(6, "0");
    const values = [...bits].map((bit) => bit === "1" ? 7 : 8);
    numbers.add(castZhouyi(values, "", "手动录入").primary.number);
  }
  assert.equal(numbers.size, 64);
  assert.deepEqual([...numbers].sort((left, right) => left - right), Array.from({ length: 64 }, (_, index) => index + 1));
});

test("derives mutual, opposite and reversed hexagrams and builds focus summaries", () => {
  const related = deriveRelatedHexagrams([7, 8, 8, 8, 7, 8]);
  assert.equal(related.mutual.fullName, "山地剥");
  assert.equal(related.opposite.fullName, "火风鼎");
  assert.equal(related.reversed.fullName, "山水蒙");

  const oneMoving = castZhouyi([7, 9, 8, 8, 7, 8], "测试一爻动", "手动录入");
  const focus = buildZhouyiFocusSummary(oneMoving);
  assert.equal(focus.focusTexts[0].source, "本卦动爻");
  assert.equal(focus.focusTexts[0].label, "第2爻");

  const payload = JSON.parse(serializeZhouyiForChat(oneMoving));
  assert.equal(payload.relatedHexagrams.mutual.fullName, "山雷颐");
  assert.equal(payload.focusSummary.focusTexts[0].label, "第2爻");
});
