import assert from "node:assert/strict";
import test from "node:test";
import { createTextPacer, extractClientTextDelta, resizeChatComposer, scrollChatToBottom } from "../lib/client/stream-text.ts";

test("reads normalized and legacy AI stream events", () => {
  assert.equal(extractClientTextDelta({ type: "text_delta", delta: "知微" }), "知微");
  assert.equal(extractClientTextDelta({ type: "content_block_delta", delta: { text: "旧格式" } }), "旧格式");
  assert.equal(extractClientTextDelta({ choices: [{ delta: { content: "兼容格式" } }] }), "兼容格式");
});

test("reveals streamed AI text over multiple small updates", async () => {
  const updates = [];
  const pacer = createTextPacer((text) => updates.push(text), {
    intervalMs: 1,
    normalStep: 1,
    mediumStep: 1,
    catchUpStep: 1,
  });

  pacer.push("知微回答");
  const completed = await pacer.finish();

  assert.equal(completed, "知微回答");
  assert.deepEqual(updates, ["知", "知微", "知微回", "知微回答"]);
});

test("scrollChatToBottom scrolls chat container on desktop and streams smoothly on mobile", () => {
  const calls = [];
  const container = { scrollHeight: 480, scrollTop: 0 };
  const el = {
    closest: (selector) => (selector === ".chat-messages" ? container : null),
    scrollIntoView: (opts) => calls.push(opts),
  };

  // No messages and not streaming -> no-op
  scrollChatToBottom(el, false, false);
  assert.equal(calls.length, 0);
  assert.equal(container.scrollTop, 0);

  // Mobile with messages but not streaming -> does not jump viewport
  const prevWindow = globalThis.window;
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  try {
    scrollChatToBottom(el, false, true);
    assert.equal(calls.length, 0);

    // Mobile while streaming -> scrollIntoView called
    scrollChatToBottom(el, true, false);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0], { behavior: "smooth", block: "nearest" });

    // Desktop (>= 821px) -> scrolls internal .chat-messages container directly
    globalThis.window = { matchMedia: () => ({ matches: true }) };
    scrollChatToBottom(el, false, true);
    assert.equal(container.scrollTop, 480);
    assert.equal(calls.length, 1);
  } finally {
    globalThis.window = prevWindow;
  }

  scrollChatToBottom(null, true, true);
  assert.equal(calls.length, 1);
});

test("resizeChatComposer auto-grows textarea between minHeight and maxHeight and enables scroll beyond cap", () => {
  const makeArea = (scrollHeight, value = "测试问题") => ({
    rows: 2,
    value,
    scrollHeight,
    style: { height: "", overflowY: "" },
  });

  // Empty textarea stays at compact minHeight even if placeholder wraps
  const emptyArea = makeArea(96, "");
  resizeChatComposer(emptyArea);
  assert.equal(emptyArea.style.height, "36px");
  assert.equal(emptyArea.style.overflowY, "hidden");

  const shortArea = makeArea(32);
  resizeChatComposer(shortArea);
  assert.equal(shortArea.style.height, "36px");
  assert.equal(shortArea.style.overflowY, "hidden");

  const multiLineArea = makeArea(96);
  resizeChatComposer(multiLineArea);
  assert.equal(multiLineArea.style.height, "96px");
  assert.equal(multiLineArea.style.overflowY, "hidden");

  const longArea = makeArea(220);
  resizeChatComposer(longArea, 136);
  assert.equal(longArea.style.height, "136px");
  assert.equal(longArea.style.overflowY, "auto");

  // During IME composition: never collapses height to 0px and only grows upward
  const heightHistory = [];
  const composingArea = {
    rows: 1,
    value: "wo zai shuru",
    scrollHeight: 92,
    style: {
      _height: "68px",
      overflowY: "hidden",
      get height() { return this._height; },
      set height(value) { heightHistory.push(value); this._height = value; },
    },
  };
  resizeChatComposer(composingArea, 136, { composing: true });
  assert.deepEqual(heightHistory, ["92px"]);
  assert.equal(composingArea.style.height, "92px");
  assert.equal(composingArea.style.overflowY, "hidden");

  // Respects tighter CSS minHeight/maxHeight when present so overflow-y never clips last line
  const prevWindow = globalThis.window;
  globalThis.window = { getComputedStyle: () => ({ minHeight: "34px", maxHeight: "112px" }) };
  try {
    const mobileEmpty = makeArea(88, "");
    resizeChatComposer(mobileEmpty, 136);
    assert.equal(mobileEmpty.style.height, "34px");
    assert.equal(mobileEmpty.style.overflowY, "hidden");

    const mobileArea = makeArea(120);
    resizeChatComposer(mobileArea, 136);
    assert.equal(mobileArea.style.height, "112px");
    assert.equal(mobileArea.style.overflowY, "auto");
  } finally {
    globalThis.window = prevWindow;
  }
});
