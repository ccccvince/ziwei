import assert from "node:assert/strict";
import test from "node:test";

function createLocalStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

globalThis.window = { localStorage: createLocalStorage() };

const { saveChatDraft, loadChatDraft, clearChatDraft, buildChatFingerprint } = await import("../lib/client/chat-memory.ts");

function userMessage(content) {
  return { role: "user", content };
}

function assistantMessage(content) {
  return { role: "assistant", content };
}

test("fingerprint is a stable JSON string", () => {
  assert.equal(buildChatFingerprint({ a: 1, b: "x" }), JSON.stringify({ a: 1, b: "x" }));
});

test("save rejects drafts without user messages", () => {
  const saved = saveChatDraft({
    scope: "ziwei",
    fingerprint: "fp-1",
    threadId: null,
    messages: [assistantMessage("only answer")],
  });
  assert.equal(saved, false);
  assert.equal(loadChatDraft("ziwei"), null);
});

test("draft round-trips and matches fingerprint", () => {
  const fingerprint = buildChatFingerprint({ dayMaster: "甲", year: 1990 });
  const saved = saveChatDraft({
    scope: "bazi",
    fingerprint,
    threadId: "thread-1",
    messages: [userMessage("问事业"), assistantMessage("日主甲木…")],
    extra: { targetYear: 2026 },
  });
  assert.equal(saved, true);

  const draft = loadChatDraft("bazi", fingerprint);
  assert.ok(draft);
  assert.equal(draft.threadId, "thread-1");
  assert.equal(draft.messages.length, 2);
  assert.equal(draft.messages[0].role, "user");
  assert.deepEqual(draft.extra, { targetYear: 2026 });

  assert.equal(loadChatDraft("bazi", "other-fingerprint"), null);
});

test("preserves user messages up to 500 chars and caps over-long content", () => {
  const exactly500 = "字".repeat(500);
  const over4000 = "答".repeat(4100);
  saveChatDraft({
    scope: "ziwei",
    fingerprint: "cap-test",
    threadId: null,
    messages: [userMessage(exactly500), assistantMessage(over4000)],
  });
  const draft = loadChatDraft("ziwei");
  assert.ok(draft);
  assert.equal(Array.from(draft.messages[0].content).length, 500);
  assert.equal(Array.from(draft.messages[1].content).length, 4000);
});

test("draft is truncated to last 40 messages and length caps", () => {
  const messages = [];
  for (let index = 0; index < 50; index += 1) {
    messages.push(userMessage(`问${index}`));
    messages.push(assistantMessage(`答${index}`));
  }
  saveChatDraft({ scope: "zhouyi", fingerprint: "fp", threadId: null, messages });
  const draft = loadChatDraft("zhouyi");
  assert.ok(draft);
  assert.equal(draft.messages.length, 40);
  assert.equal(draft.messages[0].content, "问30");
  assert.equal(draft.messages[39].content, "答49");
});

test("scopes are independent and clear removes only its slot", () => {
  saveChatDraft({
    scope: "ziwei",
    fingerprint: "a",
    threadId: null,
    messages: [userMessage("紫微")],
  });
  saveChatDraft({
    scope: "zhouyi",
    fingerprint: "b",
    threadId: null,
    messages: [userMessage("周易")],
  });

  clearChatDraft("ziwei");
  assert.equal(loadChatDraft("ziwei"), null);
  assert.ok(loadChatDraft("zhouyi"));
});

test("empty or corrupted storage returns null", () => {
  clearChatDraft("bazi");
  assert.equal(loadChatDraft("bazi"), null);

  window.localStorage.setItem("zhiwei-chat-draft:v1:bazi", "{not json");
  assert.equal(loadChatDraft("bazi"), null);

  window.localStorage.setItem("zhiwei-chat-draft:v1:bazi", JSON.stringify({ version: 2 }));
  assert.equal(loadChatDraft("bazi"), null);
});
