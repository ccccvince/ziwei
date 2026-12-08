import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

process.env.SQLITE_PATH = join(mkdtempSync(join(tmpdir(), "zhiwei-archive-")), "archive.db");
const { default: worker } = await import("../dist/server/index.js");
const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };
const request = (path, init = {}) => worker.fetch(new Request(`http://localhost${path}`, init), env, context);

test("archive combines both chart types, preserves birth settings and isolates deletion by visitor", async () => {
  const form = {
    chartType: "ziwei", name: "测试命盘", gender: "女", calendar: "lunar",
    year: "1995", month: "6", day: "18", hour: "14", minute: "25",
    isLeap: false, fixLeap: true, trueSolar: true, birthPlace: "上海", longitude: "121.47",
    algorithm: "zhongzhou", yearDivide: "exact", dayDivide: "forward",
  };
  const first = await request("/api/charts", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ label: "紫微测试", form }),
  });
  assert.equal(first.status, 200);
  const cookie = first.headers.get("set-cookie").split(";", 1)[0];
  const ziwei = (await first.json()).chart;
  const second = await request("/api/charts", {
    method: "POST", headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ label: "八字测试", form: { ...form, chartType: "bazi" } }),
  });
  assert.equal(second.status, 200);
  const bazi = (await second.json()).chart;
  const archive = await (await request("/api/charts", { headers: { cookie } })).json();
  assert.equal(archive.charts.length, 2);
  assert.deepEqual(new Set(archive.charts.map((chart) => chart.form.chartType)), new Set(["ziwei", "bazi"]));
  const restored = archive.charts.find((chart) => chart.id === ziwei.id);
  assert.equal(restored.form.trueSolar, true);
  assert.equal(restored.form.longitude, "121.47");
  assert.equal(restored.form.algorithm, "zhongzhou");
  assert.equal(restored.form.dayDivide, "forward");
  const filtered = await (await request("/api/charts?type=bazi", { headers: { cookie } })).json();
  assert.equal(filtered.charts.length, 1);
  assert.equal(filtered.charts[0].id, bazi.id);
  assert.equal((await request(`/api/charts/${ziwei.id}`, { method: "DELETE" })).status, 404);
  assert.equal((await request(`/api/charts/${ziwei.id}`, { method: "DELETE", headers: { cookie } })).status, 200);
  const remaining = await (await request("/api/charts", { headers: { cookie } })).json();
  assert.deepEqual(remaining.charts.map((chart) => chart.id), [bazi.id]);

  const zhouyiForm = {
    chartType: "zhouyi",
    name: "乾为天之姤",
    question: "测试项目进展如何？",
    method: "铜钱起卦",
    values: [9, 7, 7, 7, 7, 7],
    primaryNumber: 1,
    primaryName: "乾为天",
    changedNumber: 44,
    changedName: "天风姤",
    movingLines: [1],
    readingRule: "一爻动，以本卦初九爻辞为主。",
  };
  const third = await request("/api/charts", {
    method: "POST", headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ label: "周易测试", form: zhouyiForm }),
  });
  assert.equal(third.status, 200);
  const zhouyi = (await third.json()).chart;
  assert.equal(zhouyi.form.chartType, "zhouyi");
  assert.equal(zhouyi.form.primaryName, "乾为天");

  const zhouyiFiltered = await (await request("/api/charts?type=zhouyi", { headers: { cookie } })).json();
  assert.equal(zhouyiFiltered.charts.length, 1);
  assert.equal(zhouyiFiltered.charts[0].id, zhouyi.id);

  const clearZhouyi = await request("/api/charts?type=zhouyi", { method: "DELETE", headers: { cookie } });
  assert.equal(clearZhouyi.status, 200);
  const afterClear = await (await request("/api/charts?type=zhouyi", { headers: { cookie } })).json();
  assert.equal(afterClear.charts.length, 0);

  // Synastry archives (Ziwei & Bazi) preserve both primary and companion birth profiles
  const companion = {
    chartType: "ziwei", name: "乙方测试", gender: "男", calendar: "solar",
    year: "1993", month: "9", day: "10", hour: "8", minute: "15",
    isLeap: false, fixLeap: true, trueSolar: false, birthPlace: "北京", longitude: "116.4",
    algorithm: "default", yearDivide: "normal", dayDivide: "current",
  };
  const synastryRes = await request("/api/charts", {
    method: "POST", headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({
      label: "测试命盘 × 乙方测试",
      form: { ...form, chartType: "ziwei", synastry: true, companion },
    }),
  });
  assert.equal(synastryRes.status, 200);
  const savedSynastry = (await synastryRes.json()).chart;
  assert.equal(savedSynastry.label, "测试命盘 × 乙方测试");
  assert.equal(savedSynastry.form.synastry, true);
  assert.equal(savedSynastry.form.name, "测试命盘");
  assert.equal(savedSynastry.form.companion.name, "乙方测试");
  assert.equal(savedSynastry.form.companion.year, "1993");

  const baziSynastryRes = await request("/api/charts", {
    method: "POST", headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({
      form: { ...form, chartType: "bazi", name: "甲八字", synastry: true, companion: { ...companion, chartType: "bazi", name: "乙八字" } },
    }),
  });
  assert.equal(baziSynastryRes.status, 200);
  const savedBaziSynastry = (await baziSynastryRes.json()).chart;
  assert.equal(savedBaziSynastry.label, "甲八字 × 乙八字");
  assert.equal(savedBaziSynastry.form.synastry, true);

  const synastryList = await (await request("/api/charts?type=synastry", { headers: { cookie } })).json();
  assert.equal(synastryList.charts.length, 2);
  const ziweiList = await (await request("/api/charts?type=ziwei", { headers: { cookie } })).json();
  assert.ok(ziweiList.charts.some((c) => c.id === savedSynastry.id && c.form.synastry === true));
  const baziList = await (await request("/api/charts?type=bazi", { headers: { cookie } })).json();
  assert.ok(baziList.charts.some((c) => c.id === savedBaziSynastry.id && c.form.synastry === true));
});
