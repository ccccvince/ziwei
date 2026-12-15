import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  calculateChemistryCard,
  decodeChemistryInvite,
  encodeChemistryInvite,
} from "../lib/chemistry.ts";
import { cleanAiExcerpt, getDateGanzhiMeta, isValidEventDate } from "../lib/timeline.ts";

const databaseDirectory = mkdtempSync(join(tmpdir(), "zhiwei-timeline-"));
process.env.SQLITE_PATH = join(databaseDirectory, "timeline.db");

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("timeline-chemistry-test", `${process.pid}-${Date.now()}`);
const { default: worker } = await import(workerUrl.href);
const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };

function request(path, init = {}) {
  return worker.fetch(new Request(`http://localhost${path}`, init), env, context);
}

test("timeline helper validates dates and computes GanZhi + lunar metadata", () => {
  assert.equal(isValidEventDate("2026-06-21"), true);
  assert.equal(isValidEventDate("2026-02-30"), false);
  assert.equal(isValidEventDate("invalid"), false);

  const meta = getDateGanzhiMeta("2026-06-21");
  assert.ok(meta);
  assert.equal(meta.year, 2026);
  assert.equal(meta.yearGanZhi, "丙午年");
  assert.match(meta.monthGanZhi, /月$/);
  assert.match(meta.dayGanZhi, /日$/);
  assert.match(meta.lunarLabel, /^农历/);
  assert.equal(meta.solarTerm, "夏至");
});

test("chemistry engine computes authentic Bazi + Ziwei card for known and unknown hours", () => {
  const left = {
    name: "林青",
    calendar: "solar",
    year: "1996",
    month: "3",
    day: "21",
    hour: "9",
    minute: "0",
    gender: "女",
  };
  const right = {
    name: "陈屿",
    calendar: "solar",
    year: "1994",
    month: "11",
    day: "14",
    hour: "19",
    minute: "0",
    gender: "男",
  };

  const partner = calculateChemistryCard(left, right, "partner");
  assert.equal(partner.relation, "partner");
  assert.ok(partner.archetypeTitle.length >= 4);
  assert.equal(partner.dimensions.length, 4);
  for (const dim of partner.dimensions) {
    assert.ok(dim.value >= 36 && dim.value <= 96, `dimension ${dim.key} out of range: ${dim.value}`);
    assert.ok(dim.summary.length > 5);
  }
  assert.ok(partner.highlights.length >= 2);
  assert.ok(partner.pitfalls.length >= 2);
  assert.ok(partner.tips.length >= 2);
  assert.match(partner.left.ziweiStarLabel, /^命宫 /);
  assert.match(partner.right.ziweiStarLabel, /^命宫 /);

  const workUnknownHour = calculateChemistryCard(
    { ...left, unknownHour: true },
    { ...right, unknownHour: true },
    "work",
  );
  assert.equal(workUnknownHour.relation, "work");
  assert.equal(workUnknownHour.left.hourKnown, false);
  assert.match(workUnknownHour.left.ziweiStarLabel, /未填时辰/);
  assert.notEqual(workUnknownHour.tips[0], partner.tips[0]);
});

test("chemistry invite codec roundtrips Chinese nicknames and rejects tampered tokens", () => {
  const token = encodeChemistryInvite({
    v: 1,
    relation: "friend",
    hideBirth: true,
    ref: "ZW8888",
    person: {
      name: "玄鸟小伙伴",
      calendar: "lunar",
      year: "1998",
      month: "8",
      day: "15",
      hour: "14",
      minute: "0",
      unknownHour: false,
      gender: "女",
    },
  });
  const decoded = decodeChemistryInvite(token);
  assert.ok(decoded);
  assert.equal(decoded.relation, "friend");
  assert.equal(decoded.hideBirth, true);
  assert.equal(decoded.ref, "ZW8888");
  assert.equal(decoded.person.name, "玄鸟小伙伴");
  assert.equal(decoded.person.calendar, "lunar");
  assert.equal(decoded.person.year, "1998");
  assert.equal(decoded.person.gender, "女");

  assert.equal(decodeChemistryInvite("not-valid-base64!!!"), null);
  assert.equal(decodeChemistryInvite(""), null);
});

test("server-renders /chemistry and /cases timeline switcher", async () => {
  const chemRes = await request("/chemistry", { headers: { accept: "text/html" } });
  assert.equal(chemRes.status, 200);
  const chemHtml = await chemRes.text();
  assert.match(chemHtml, /相处化学反应卡/);
  assert.match(chemHtml, /生成相处化学反应卡/);
  assert.match(chemHtml, /试试示例组合/);

  const casesRes = await request("/cases", { headers: { accept: "text/html" } });
  assert.equal(casesRes.status, 200);
  const casesHtml = await casesRes.text();
  assert.match(casesHtml, /人生时间轴手账/);
  assert.match(casesHtml, /我的命盘/);
});

test("timeline API supports create, list, update verdict and delete with visitor isolation", async () => {
  const created = await request("/api/timeline", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({
      eventDate: "2026-06-21",
      category: "zhouyi",
      title: "夏至问项目走向",
      prediction: "得火天大有，提醒先稳住合作方再扩张",
      reality: "月底顺利拿到立项批复",
      verdict: "watching",
      mood: "bright",
    }),
  });
  assert.equal(created.status, 201);
  const cookie = created.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
  assert.match(cookie, /^xuanshu_uid=/);
  const createdData = await created.json();
  const noteId = createdData.note.id;
  assert.equal(createdData.note.eventDate, "2026-06-21");
  assert.equal(createdData.note.verdict, "watching");

  // Same visitor sees the note
  const listed = await request("/api/timeline", { headers: { cookie } });
  assert.equal(listed.status, 200);
  const listData = await listed.json();
  assert.equal(listData.notes.length, 1);
  assert.equal(listData.notes[0].title, "夏至问项目走向");

  // Another visitor does NOT see this note
  const otherList = await request("/api/timeline");
  assert.equal(otherList.status, 200);
  assert.equal((await otherList.json()).notes.length, 0);

  // Patch verdict & reality
  const patched = await request(`/api/timeline/${noteId}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: "http://localhost", cookie },
    body: JSON.stringify({ verdict: "matched", reality: "月底顺利拿到立项批复，印证准确" }),
  });
  assert.equal(patched.status, 200);
  const patchedData = await patched.json();
  assert.equal(patchedData.note.verdict, "matched");
  assert.match(patchedData.note.reality, /印证准确/);

  // Delete note
  const deleted = await request(`/api/timeline/${noteId}`, {
    method: "DELETE",
    headers: { origin: "http://localhost", cookie },
  });
  assert.equal(deleted.status, 200);

  const afterDelete = await request("/api/timeline", { headers: { cookie } });
  assert.equal((await afterDelete.json()).notes.length, 0);
});

test("timeline API merges logged-in AI chat Q&A history and deduplicates on promotion", async () => {
  assert.equal(cleanAiExcerpt("### 标题\n**重点**：先稳住节奏\n- 第一步", 50), "标题\n重点：先稳住节奏\n第一步");

  // Disable email verification for local test registration via admin API
  const regCfg = await request("/api/admin/registration-config", {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ inviteRequired: false, emailVerificationEnabled: false }),
  });
  assert.equal(regCfg.status, 200);

  const reg = await request("/api/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ username: "timeline_qa_user", password: "Password123!" }),
  });
  assert.equal(reg.status, 201);
  const authCookie = (reg.headers.getSetCookie?.() ?? [reg.headers.get("set-cookie") ?? ""])
    .map((c) => c.split(";", 1)[0])
    .filter(Boolean)
    .join("; ");

  // Save a chat conversation via /api/chat/history
  const savedChat = await request("/api/chat/history", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost", cookie: authCookie },
    body: JSON.stringify({
      chartType: "ziwei",
      title: "今年事业变动方向",
      messages: [
        { role: "user", content: "今年事业上适合主动跳槽还是先稳住？" },
        { role: "assistant", content: "**核心建议**：流年官禄有变动契机，但上半年更宜先打磨代表作再择机出手。", mode: "ai" },
      ],
    }),
  });
  assert.equal(savedChat.status, 200);

  // GET /api/timeline should automatically return the AI Q&A in chatEntries
  const tl1 = await request("/api/timeline", { headers: { cookie: authCookie } });
  assert.equal(tl1.status, 200);
  const tl1Data = await tl1.json();
  assert.equal(tl1Data.authenticated, true);
  assert.equal(tl1Data.notes.length, 0);
  assert.equal(tl1Data.chatEntries.length, 1);
  assert.equal(tl1Data.chatEntries[0].category, "ziwei");
  assert.match(tl1Data.chatEntries[0].question, /主动跳槽/);
  const srcMsgId = tl1Data.chatEntries[0].sourceMessageId;

  // Promote the AI Q&A to a formal journal note
  const promoted = await request("/api/timeline", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost", cookie: authCookie },
    body: JSON.stringify({
      eventDate: tl1Data.chatEntries[0].eventDate,
      category: "ziwei",
      sourceMessageId: srcMsgId,
      title: tl1Data.chatEntries[0].question,
      prediction: cleanAiExcerpt(tl1Data.chatEntries[0].answer),
      reality: "下半年确实拿到内部晋升，没急着跳是对的",
      verdict: "matched",
      mood: "bright",
    }),
  });
  assert.equal(promoted.status, 201);

  // Promoting the exact same sourceMessageId again deduplicates instead of creating a second row
  const promotedAgain = await request("/api/timeline", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost", cookie: authCookie },
    body: JSON.stringify({
      eventDate: tl1Data.chatEntries[0].eventDate,
      category: "ziwei",
      sourceMessageId: srcMsgId,
      title: tl1Data.chatEntries[0].question,
      prediction: cleanAiExcerpt(tl1Data.chatEntries[0].answer),
      reality: "更新复盘：晋升顺利落地",
      verdict: "matched",
      mood: "bright",
    }),
  });
  assert.equal(promotedAgain.status, 200);

  // GET /api/timeline now has 1 promoted note and 0 duplicate raw chatEntries
  const tl2 = await request("/api/timeline", { headers: { cookie: authCookie } });
  const tl2Data = await tl2.json();
  assert.equal(tl2Data.notes.length, 1);
  assert.equal(tl2Data.notes[0].verdict, "matched");
  assert.equal(tl2Data.chatEntries.length, 0);
});
