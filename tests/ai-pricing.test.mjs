import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

const databaseDirectory = mkdtempSync(join(tmpdir(), "zhiwei-ai-pricing-"));
const dbPath = join(databaseDirectory, "ai-pricing.db");
process.env.SQLITE_PATH = dbPath;

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("ai-pricing-test", `${process.pid}-${Date.now()}`);
const { default: worker } = await import(workerUrl.href);
const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };

function request(path, init = {}) {
  return worker.fetch(new Request(`http://localhost${path}`, init), env, context);
}

test("admin AI USD cost accounting computes built-in, cached-savings, and custom model rates", async () => {
  // Initialize schema
  const initRes = await request("/api/admin/ai-pricing");
  assert.equal(initRes.status, 200);
  const initData = await initRes.json();
  assert.equal(initData.currency, "USD");

  const db = new DatabaseSync(dbPath);
  const now = Math.floor(Date.now() / 1000);
  const day = 24 * 60 * 60;

  // Insert real billable usage events:
  // 1) deepseek-chat (builtin: $0.28 / $0.42 per 1M): 1,000,000 in + 500,000 out => $0.28 + $0.21 = $0.49 (today)
  db.prepare(
    `INSERT INTO usage_events (id, user_id, event_type, category, success, input_tokens, output_tokens, token_estimated, cache_hit, ai_model, created_at)
     VALUES (?, 'u1', 'ai_question', '事业', 1, 1000000, 500000, 0, 0, 'deepseek-chat', ?)`,
  ).run(crypto.randomUUID(), now - 60);

  // 2) openai/gpt-5 (builtin: $1.25 / $10.00 per 1M): 200,000 in + 100,000 out => $0.25 + $1.00 = $1.25 (5 days ago)
  db.prepare(
    `INSERT INTO usage_events (id, user_id, event_type, category, success, input_tokens, output_tokens, token_estimated, cache_hit, ai_model, created_at)
     VALUES (?, 'u1', 'ai_question', '财务', 1, 200000, 100000, 0, 0, 'openai/gpt-5', ?)`,
  ).run(crypto.randomUUID(), now - 5 * day);

  // 3) custom-unmatched-model (fallback: $0.50 / $1.50 per 1M): 100,000 in + 100,000 out => $0.05 + $0.15 = $0.20 (20 days ago)
  db.prepare(
    `INSERT INTO usage_events (id, user_id, event_type, category, success, input_tokens, output_tokens, token_estimated, cache_hit, ai_model, created_at)
     VALUES (?, 'u1', 'ai_question', '关系', 1, 100000, 100000, 0, 0, 'my-relay-model-x', ?)`,
  ).run(crypto.randomUUID(), now - 20 * day);

  // 4) Cache hit row should not add to billable spend
  db.prepare(
    `INSERT INTO usage_events (id, user_id, event_type, category, success, input_tokens, output_tokens, token_estimated, cache_hit, ai_model, created_at)
     VALUES (?, 'u1', 'ai_question', '事业', 1, 0, 0, 0, 1, '缓存·deepseek-chat', ?)`,
  ).run(crypto.randomUUID(), now - 30);

  // 5) Response cache entry with 2 hits of deepseek-chat (500,000 in + 250,000 out each => 1M in + 500k out saved => $0.49 saved)
  db.prepare(
    `INSERT INTO ai_response_cache (cache_key, mode, response_text, model, input_tokens, output_tokens, hit_count, created_at, expires_at, last_hit_at)
     VALUES ('cache-key-1', 'ziwei-v6', 'cached answer text that is sufficiently long for test validation', 'deepseek-chat', 500000, 250000, 2, ?, ?, ?)`,
  ).run(now - 3600, now + 86400, now - 10);

  // Query status
  const statusRes = await request("/api/admin/status");
  assert.equal(statusRes.status, 200);
  const status = await statusRes.json();

  assert.equal(status.aiCost.currency, "USD");
  assert.equal(status.aiCost.totalCostUsd, 1.94); // 0.49 + 1.25 + 0.20
  assert.equal(status.aiCost.todayCostUsd, 0.49);
  assert.equal(status.aiCost.last7DaysCostUsd, 1.74); // 0.49 + 1.25
  assert.equal(status.aiCost.last30DaysCostUsd, 1.94);
  assert.equal(status.aiCost.savedCostUsd, 0.49);
  assert.equal(status.aiCost.billableQuestions, 3);
  assert.ok(status.aiCost.unmatchedModels.includes("my-relay-model-x"));

  const deepseekModel = status.tokenModels.find((m) => m.model === "deepseek-chat");
  assert.ok(deepseekModel);
  assert.equal(deepseekModel.pricingSource, "builtin");
  assert.equal(deepseekModel.totalCostUsd, 0.49);

  // Reject negative rate
  const badRes = await request("/api/admin/ai-pricing", {
    method: "PUT",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ model: "my-relay-model-x", inputUsdPer1M: -1, outputUsdPer1M: 2 }),
  });
  assert.equal(badRes.status, 400);

  // Set custom USD rate for my-relay-model-x: $2.00 in / $4.00 out => 100k in + 100k out = $0.20 + $0.40 = $0.60
  const putRes = await request("/api/admin/ai-pricing", {
    method: "PUT",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ model: "my-relay-model-x", inputUsdPer1M: 2.0, outputUsdPer1M: 4.0 }),
  });
  assert.equal(putRes.status, 200);
  const putData = await putRes.json();
  assert.equal(putData.ok, true);
  assert.equal(putData.saved.inputUsdPer1M, 2);
  assert.equal(putData.saved.outputUsdPer1M, 4);

  // Verify recalculated totals immediately reflect custom USD rate
  const updatedStatusRes = await request("/api/admin/status");
  assert.equal(updatedStatusRes.status, 200);
  const updatedStatus = await updatedStatusRes.json();
  assert.equal(updatedStatus.aiCost.totalCostUsd, 2.34); // 0.49 + 1.25 + 0.60
  assert.equal(updatedStatus.aiCost.unmatchedModels.length, 0);
  const customModel = updatedStatus.tokenModels.find((m) => m.model === "my-relay-model-x");
  assert.equal(customModel.pricingSource, "custom");
  assert.equal(customModel.totalCostUsd, 0.6);

  // Delete custom override and confirm reversion to fallback ($0.20 -> total $1.94)
  const delRes = await request("/api/admin/ai-pricing?model=my-relay-model-x", {
    method: "DELETE",
    headers: { origin: "http://localhost" },
  });
  assert.equal(delRes.status, 200);

  const revertedStatusRes = await request("/api/admin/status");
  const revertedStatus = await revertedStatusRes.json();
  assert.equal(revertedStatus.aiCost.totalCostUsd, 1.94);
  assert.ok(revertedStatus.aiCost.unmatchedModels.includes("my-relay-model-x"));

  // Verify calibrated official rates for active production models
  db.prepare(
    `INSERT INTO usage_events (id, user_id, event_type, category, success, input_tokens, output_tokens, token_estimated, cache_hit, ai_model, created_at)
     VALUES (?, 'u2', 'ai_question', '事业', 1, 1000000, 1000000, 0, 0, 'deepseek-v4-flash', ?),
            (?, 'u2', 'ai_question', '事业', 1, 1000000, 1000000, 0, 0, 'glm-5.3', ?),
            (?, 'u2', 'ai_question', '事业', 1, 1000000, 1000000, 0, 0, 'step-3.7-flash', ?)`,
  ).run(crypto.randomUUID(), now - 10, crypto.randomUUID(), now - 10, crypto.randomUUID(), now - 10);

  // Invalidate status cache via a no-op pricing reset
  await request("/api/admin/ai-pricing?model=noop-cache-bust", {
    method: "DELETE",
    headers: { origin: "http://localhost" },
  });
  const calibrated = await (await request("/api/admin/status")).json();
  const dsFlash = calibrated.tokenModels.find((m) => m.model === "deepseek-v4-flash");
  const glm53 = calibrated.tokenModels.find((m) => m.model === "glm-5.3");
  const step37 = calibrated.tokenModels.find((m) => m.model === "step-3.7-flash");
  assert.equal(dsFlash.inputUsdPer1M, 0.3);
  assert.equal(dsFlash.outputUsdPer1M, 1.2);
  assert.equal(dsFlash.totalCostUsd, 1.5);
  assert.equal(glm53.inputUsdPer1M, 1);
  assert.equal(glm53.outputUsdPer1M, 3.2);
  assert.equal(glm53.totalCostUsd, 4.2);
  assert.equal(step37.inputUsdPer1M, 0.2);
  assert.equal(step37.outputUsdPer1M, 1.15);
  assert.equal(step37.totalCostUsd, 1.35);
});
