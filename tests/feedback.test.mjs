import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const databaseDirectory = mkdtempSync(join(tmpdir(), "zhiwei-feedback-"));
process.env.SQLITE_PATH = join(databaseDirectory, "feedback.db");

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("feedback-test", `${process.pid}-${Date.now()}`);
const { default: worker } = await import(workerUrl.href);
const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };

function request(path, init = {}) {
  return worker.fetch(new Request(`http://localhost${path}`, init), env, context);
}

test("keeps user feedback private and tracks replies for both inboxes", async () => {
  const created = await request("/api/feedback", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ subject: "功能建议", content: "希望增加一个简洁的反馈入口。" }),
  });
  assert.equal(created.status, 201);
  const cookie = created.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
  const createdPayload = await created.json();
  assert.match(cookie, /^xuanshu_uid=/);
  assert.equal(createdPayload.threads.length, 1);
  const threadId = createdPayload.threadId;

  const userInbox = await request("/api/feedback", { headers: { cookie } });
  assert.equal(userInbox.status, 200);
  assert.equal((await userInbox.json()).messages[0].sender, "user");

  const adminInbox = await request("/api/admin/feedback");
  assert.equal(adminInbox.status, 200);
  const adminPayload = await adminInbox.json();
  assert.equal(adminPayload.threads[0].id, threadId);
  assert.equal(adminPayload.threads[0].unread, 1);

  const marked = await request("/api/admin/feedback", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ threadId, action: "mark-read" }),
  });
  assert.equal(marked.status, 200);
  assert.equal((await marked.json()).thread.unread, 0);

  const reply = await request("/api/admin/feedback", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ threadId, content: "已经收到，我们会评估这个建议。" }),
  });
  assert.equal(reply.status, 201);

  const repliedInbox = await request("/api/feedback", { headers: { cookie } });
  const repliedPayload = await repliedInbox.json();
  assert.equal(repliedPayload.threads[0].unread, 1);
  assert.equal(repliedPayload.messages.at(-1)?.sender, "admin");

  const readInbox = await request("/api/feedback?markRead=1", { headers: { cookie } });
  assert.equal((await readInbox.json()).threads[0].unread, 0);

  const closed = await request("/api/admin/feedback", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ threadId, action: "status", status: "closed" }),
  });
  assert.equal((await closed.json()).thread.status, "closed");

  const followUp = await request("/api/feedback", {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: "http://localhost" },
    body: JSON.stringify({ threadId, content: "再补充一条说明。" }),
  });
  assert.equal(followUp.status, 201);

  const reopened = await request(`/api/admin/feedback?id=${threadId}`);
  const reopenedPayload = await reopened.json();
  assert.equal(reopenedPayload.thread.status, "open");
  assert.equal(reopenedPayload.thread.unread, 1);
});
