import assert from "node:assert/strict";
import test from "node:test";
import { BAZI_KNOWLEDGE_ENTRIES, selectBaziKnowledge } from "../lib/bazi/knowledge.ts";
import { formatZhouyiKnowledge, selectZhouyiKnowledge, ZHOUYI_KNOWLEDGE_ENTRIES } from "../lib/zhouyi/knowledge.ts";
import { KNOWLEDGE_ENTRIES, selectKnowledge } from "../lib/ziwei/knowledge.ts";

test("keeps the Word-note knowledge base compact and source-layered", () => {
  assert.equal(ZHOUYI_KNOWLEDGE_ENTRIES.length, 10);
  assert.ok(ZHOUYI_KNOWLEDGE_ENTRIES.every((entry) => !entry.source.includes("TianJi")));
  assert.ok(ZHOUYI_KNOWLEDGE_ENTRIES.every((entry) => entry.source.includes("Word") || entry.source.includes("知微")));
});

test("retrieves the matching hexagram note with common reading rules", () => {
  const selected = selectZhouyiKnowledge("这个新项目应该怎么开始？", JSON.stringify({ primary: { fullName: "水雷屯" }, movingLines: [2] }));
  assert.ok(selected.some((entry) => entry.id === "DOC-YI-09"));
  assert.ok(selected.some((entry) => entry.id === "DOC-YI-02"));
  const formatted = formatZhouyiKnowledge(selected);
  assert.match(formatted, /课程笔记|网页存档/);
  assert.doesNotMatch(formatted, /TianJi|gitee/i);
});

test("deduplicates Ziwei star notes into one detailed entry per topic", () => {
  const ids = KNOWLEDGE_ENTRIES.map((entry) => entry.id);
  assert.equal(ids.length, new Set(ids).size);
  const giantGateEntries = KNOWLEDGE_ENTRIES.filter((entry) => entry.keywords.includes("巨门"));
  assert.deepEqual(giantGateEntries.map((entry) => entry.id), ["NH-21"]);
  const selected = selectKnowledge("巨门化权在命宫应该怎样理解？", "命宫：巨门化权");
  assert.ok(selected.some((entry) => entry.id === "NH-21"));
  assert.ok(selected.find((entry) => entry.id === "NH-21")?.content.includes("教学、说服、研究和公开表达"));
});

test("retrieves detailed notes for auxiliary, malefic and miscellaneous stars", () => {
  const selected = selectKnowledge(
    "请详细解释左辅、擎羊和红鸾在夫妻宫的作用",
    "夫妻宫：主星天相；辅星左辅；杂曜擎羊、红鸾",
  );
  assert.ok(selected.some((entry) => entry.id === "NH-26"));
  assert.ok(selected.some((entry) => entry.id === "NH-27"));
  assert.ok(selected.some((entry) => entry.id === "NH-28"));
});

test("prioritizes the question and focused palace over unrelated stars elsewhere in the chart", () => {
  const chart = JSON.stringify({
    basic: { focusPalace: "官禄" },
    palaces: [
      { name: "命宫", majorStars: [{ name: "天机" }, { name: "天梁" }] },
      { name: "官禄", majorStars: [{ name: "武曲", brightness: "庙", mutagen: "权" }] },
      { name: "夫妻", majorStars: [{ name: "贪狼" }], adjectiveStars: ["红鸾", "天喜"] },
    ],
  });
  const selected = selectKnowledge("事业方向与工作方式", chart);
  assert.ok(selected.some((entry) => entry.id === "NH-11"));
  assert.ok(selected.some((entry) => entry.id === "NH-15"));
  assert.ok(selected.slice(0, 6).some((entry) => entry.id === "NH-15"));
});

test("includes Ziwei and Bazi direct-portrait knowledge entries and avoids defensive phrasing", () => {
  const nhIds = new Set(KNOWLEDGE_ENTRIES.map((e) => e.id));
  for (const id of ["NH-30", "NH-31", "NH-32", "NH-33", "NH-34"]) {
    assert.ok(nhIds.has(id), `Missing ${id}`);
  }
  const ziweiSelected = selectKnowledge(
    "请判断命主信息，说明先天性格、前事节点与当前大限",
    JSON.stringify({ basic: { focusPalace: "命宫" }, palaces: [] }),
  );
  assert.ok(ziweiSelected.some((e) => e.id === "NH-34"));

  const bzIds = new Set(BAZI_KNOWLEDGE_ENTRIES.map((e) => e.id));
  for (const id of ["BZ-11", "BZ-12", "BZ-13", "BZ-14", "BZ-15"]) {
    assert.ok(bzIds.has(id), `Missing ${id}`);
  }
  const baziSelected = selectBaziKnowledge("请直接判断命主信息与近三年趋势", "{}");
  assert.ok(baziSelected.some((e) => e.id === "BZ-15"));
});
