import assert from "node:assert/strict";
import test from "node:test";
import { getInitialLetter, groupByInitial } from "../lib/client/pinyin.ts";

test("Mobile App: pinyin first-letter extractor and A-Z grouping", () => {
  // English / Pinyin cases
  assert.equal(getInitialLetter("Alice"), "A");
  assert.equal(getInitialLetter("bj g"), "B");
  assert.equal(getInitialLetter("cyz"), "C");
  assert.equal(getInitialLetter("hjn"), "H");

  // Common Chinese surnames
  assert.equal(getInitialLetter("张三"), "Z");
  assert.equal(getInitialLetter("李四"), "L");
  assert.equal(getInitialLetter("王五"), "W");
  assert.equal(getInitialLetter("赵六"), "Z");
  assert.equal(getInitialLetter("陈七"), "C");

  // Special terms
  assert.equal(getInitialLetter("案例1"), "A");
  assert.equal(getInitialLetter("案例2"), "A");

  // Grouping
  const items = [
    { name: "案例1" },
    { name: "案例2" },
    { name: "bj g" },
    { name: "C" },
    { name: "cyz" },
    { name: "hjn" },
  ];
  const grouped = groupByInitial(items, (x) => x.name);
  assert.equal(grouped["A"].length, 2);
  assert.equal(grouped["B"].length, 1);
  assert.equal(grouped["C"].length, 2);
  assert.equal(grouped["H"].length, 1);
});

test("Mobile App: server-renders archive, account and learning routes", async () => {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("app-test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
  const context = { waitUntil() {}, passThroughOnException() {} };

  function fetchRoute(path) {
    return worker.fetch(new Request(`http://localhost${path}`), env, context);
  }

  // 1. Cases page
  const casesRes = await fetchRoute("/cases");
  assert.equal(casesRes.status, 200);
  const casesHtml = await casesRes.text();
  assert.ok(casesHtml.includes("我的命盘"));
  assert.ok(casesHtml.includes("搜索命盘"));

  // 2. Profile page
  const profileRes = await fetchRoute("/profile");
  assert.equal(profileRes.status, 200);
  const profileHtml = await profileRes.text();
  assert.ok(profileHtml.includes("帮助与设置"));
  assert.ok(profileHtml.includes("登录知微"));
  assert.ok(profileHtml.includes("学堂"));
  assert.ok(profileHtml.includes("我的"));
  assert.doesNotMatch(profileHtml, />记录<\/span>/);

  // 3. Academy page
  const academyRes = await fetchRoute("/academy");
  assert.equal(academyRes.status, 200);
  const academyHtml = await academyRes.text();
  assert.ok(academyHtml.includes("天纪精粹"));
  assert.ok(academyHtml.includes("知微学堂"));
});
