import assert from "node:assert/strict";
import test from "node:test";
import {
  AI_COOLDOWN_FAILURES,
  AI_COOLDOWN_MS,
  AiFailoverError,
  buildAiRequest,
  createAiHeaders,
  extractAiTextDelta,
  extractAiTokenUsage,
  fetchAiWithFailover,
  fetchAiWithRetry,
  isReasoningPriorityGateway,
  normalizeAiStream,
  orderCandidatesByCooldown,
  recordCandidateFailure,
  recordCandidateSuccess,
  resolveAiEndpoint,
  safeProviderError,
} from "../lib/server/ai-provider.ts";

const baseConfig = {
  protocol: "openai",
  authMode: "auto",
  baseUrl: "https://api.example.com/v1",
  model: "example-model",
  apiKey: "secret-value",
};

test("resolves base URLs and preserves full custom endpoints", () => {
  assert.equal(resolveAiEndpoint(baseConfig), "https://api.example.com/v1/chat/completions");
  assert.equal(
    resolveAiEndpoint({
      protocol: "openai",
      baseUrl: "https://example.openai.azure.com/openai/deployments/main/chat/completions?api-version=2025-04-01-preview",
    }),
    "https://example.openai.azure.com/openai/deployments/main/chat/completions?api-version=2025-04-01-preview",
  );
  assert.equal(
    resolveAiEndpoint({ protocol: "anthropic", baseUrl: "https://api.example.com/anthropic" }),
    "https://api.example.com/anthropic/v1/messages",
  );
  assert.equal(
    resolveAiEndpoint({ protocol: "openai-responses", baseUrl: "https://api.openai.com/v1" }),
    "https://api.openai.com/v1/responses",
  );
  assert.equal(
    resolveAiEndpoint({ protocol: "openai", baseUrl: "https://api.stepfun.com/v1" }),
    "https://api.stepfun.com/v1/chat/completions",
  );
  assert.equal(
    resolveAiEndpoint({ protocol: "openai", baseUrl: "https://integrate.api.nvidia.com/v1" }),
    "https://integrate.api.nvidia.com/v1/chat/completions",
  );
  assert.equal(
    resolveAiEndpoint({ protocol: "openai", baseUrl: "https://integrate.api.nvidia.com/v1/chat/completions" }),
    "https://integrate.api.nvidia.com/v1/chat/completions",
  );
});

test("supports automatic and custom authentication headers", () => {
  const automatic = createAiHeaders(baseConfig);
  assert.equal(automatic.get("authorization"), "Bearer secret-value");

  const azure = createAiHeaders({ ...baseConfig, authMode: "api-key" });
  assert.equal(azure.get("api-key"), "secret-value");
  assert.equal(azure.get("authorization"), null);

  const anthropic = createAiHeaders({ ...baseConfig, protocol: "anthropic", authMode: "auto" });
  assert.equal(anthropic.get("x-api-key"), "secret-value");
  assert.equal(anthropic.get("anthropic-version"), "2023-06-01");

  const keyless = createAiHeaders({ ...baseConfig, authMode: "none", apiKey: "" });
  assert.equal(keyless.get("authorization"), null);
});

test("builds request bodies for all supported API formats", async () => {
  const messages = [{ role: "user", content: "你好" }];
  const chat = buildAiRequest(baseConfig, "系统提示", messages, { stream: true, maxTokens: 1800 });
  const chatBody = JSON.parse(chat.init.body);
  assert.deepEqual(chatBody.messages[0], { role: "system", content: "系统提示" });
  assert.equal(chatBody.max_tokens, 1800);

  const anthropic = buildAiRequest({ ...baseConfig, protocol: "anthropic" }, "系统提示", messages, { stream: true, maxTokens: 1800 });
  const anthropicBody = JSON.parse(anthropic.init.body);
  assert.equal(anthropicBody.system, "系统提示");
  assert.equal("thinking" in anthropicBody, false);

  const deepSeek = buildAiRequest({ ...baseConfig, protocol: "anthropic", baseUrl: "https://api.deepseek.com/anthropic", model: "deepseek-v4-flash" }, "系统提示", messages, { stream: true, maxTokens: 1800 });
  const deepSeekBody = JSON.parse(deepSeek.init.body);
  assert.deepEqual(deepSeekBody.thinking, { type: "disabled" });

  const responses = buildAiRequest({ ...baseConfig, protocol: "openai-responses" }, "系统提示", messages, { stream: true, maxTokens: 1800 });
  const responsesBody = JSON.parse(responses.init.body);
  assert.equal(responsesBody.instructions, "系统提示");
  assert.deepEqual(responsesBody.input, messages);
  assert.equal(responsesBody.max_output_tokens, 1800);

  const deepResponses = buildAiRequest({ ...baseConfig, protocol: "openai-responses", baseUrl: "https://api.openai.com/v1", model: "gpt-5.6-terra" }, "系统提示", messages, { stream: true, maxTokens: 3200, reasoningEffort: "medium" });
  const deepResponsesBody = JSON.parse(deepResponses.init.body);
  assert.deepEqual(deepResponsesBody.reasoning, { effort: "medium" });

  const stepFun = buildAiRequest({ ...baseConfig, baseUrl: "https://api.stepfun.ai/step_plan/v1", model: "step-3.7-flash" }, "系统提示", messages, { stream: true, maxTokens: 512 });
  assert.equal(JSON.parse(stepFun.init.body).reasoning_effort, "low");
  const stepFive = buildAiRequest({ ...baseConfig, baseUrl: "https://api.stepfun.ai/step_plan/v1", model: "step-5-preview" }, "系统提示", messages, { stream: true, maxTokens: 1800 });
  assert.equal(JSON.parse(stepFive.init.body).max_tokens, 4096);
  const deepStepFive = buildAiRequest({ ...baseConfig, baseUrl: "https://api.stepfun.ai/step_plan/v1", model: "step-5-preview" }, "系统提示", messages, { stream: true, maxTokens: 3200, reasoningEffort: "medium" });
  assert.equal(JSON.parse(deepStepFive.init.body).max_tokens, 8192);
  const deepStepFun = buildAiRequest({ ...baseConfig, baseUrl: "https://api.stepfun.ai/step_plan/v1", model: "step-3.7-flash" }, "系统提示", messages, { stream: true, maxTokens: 3200, reasoningEffort: "medium" });
  assert.equal(JSON.parse(deepStepFun.init.body).reasoning_effort, "medium");

  const nvidiaStepFive = buildAiRequest(
    { ...baseConfig, authMode: "bearer", baseUrl: "https://integrate.api.nvidia.com/v1", model: "stepfun-ai/step-5-preview" },
    "系统提示",
    messages,
    { stream: false, maxTokens: 512 },
  );
  assert.equal(nvidiaStepFive.url, "https://integrate.api.nvidia.com/v1/chat/completions");
  assert.equal(nvidiaStepFive.init.headers.get("authorization"), "Bearer secret-value");
  assert.equal(nvidiaStepFive.init.headers.get("accept"), "application/json");
  const nvidiaBody = JSON.parse(nvidiaStepFive.init.body);
  assert.equal(nvidiaBody.model, "stepfun-ai/step-5-preview");
  assert.equal(nvidiaBody.stream, false);
  assert.equal(nvidiaBody.max_tokens, 4096);
  assert.equal(nvidiaBody.temperature, 0.5);
  assert.equal(nvidiaBody.top_p, 1);
  assert.equal("reasoning_effort" in nvidiaBody, false);

  const nvidiaDeepStream = buildAiRequest(
    { ...baseConfig, authMode: "bearer", baseUrl: "https://integrate.api.nvidia.com/v1", model: "stepfun-ai/step-5-preview" },
    "系统提示",
    messages,
    { stream: true, maxTokens: 3200, reasoningEffort: "medium" },
  );
  assert.equal(nvidiaDeepStream.init.headers.get("accept"), "text/event-stream");
  assert.equal(JSON.parse(nvidiaDeepStream.init.body).max_tokens, 8192);
  assert.equal(isReasoningPriorityGateway("https://integrate.api.nvidia.com/v1"), true);
});

test("extracts and normalizes text deltas from each provider format", async () => {
  assert.equal(extractAiTextDelta("anthropic", { type: "content_block_delta", delta: { text: "甲" } }), "甲");
  assert.equal(extractAiTextDelta("openai", { choices: [{ delta: { content: "乙" } }] }), "乙");
  assert.equal(extractAiTextDelta("openai", { choices: [{ message: { content: "丁" } }] }), "丁");
  assert.equal(extractAiTextDelta("openai-responses", { type: "response.output_text.delta", delta: "丙" }), "丙");

  const source = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"知"}}]}\n\ndata: {"choices":[{"delta":{"content":"微"}}]}\n\ndata: [DONE]\n\n'));
      controller.close();
    },
  });
  const output = await new Response(normalizeAiStream(source, "openai")).text();
  assert.match(output, /"delta":"知"/);
  assert.match(output, /"delta":"微"/);
  assert.match(output, /data: \[DONE\]/);
});

test("extracts provider token usage without storing message content", () => {
  assert.deepEqual(
    extractAiTokenUsage("anthropic", { type: "message_start", message: { usage: { input_tokens: 120, output_tokens: 0 } } }),
    { inputTokens: 120, outputTokens: 0 },
  );
  assert.deepEqual(
    extractAiTokenUsage("openai", { usage: { prompt_tokens: 80, completion_tokens: 20 } }),
    { inputTokens: 80, outputTokens: 20 },
  );
  assert.deepEqual(
    extractAiTokenUsage("openai-responses", { type: "response.completed", response: { usage: { input_tokens: 60, output_tokens: 15 } } }),
    { inputTokens: 60, outputTokens: 15 },
  );
});

test("retries transient AI provider failures", async () => {
  const responses = [new Response("busy", { status: 529 }), new Response("ok", { status: 200 })];
  const result = await fetchAiWithRetry("https://api.example.com/v1/chat/completions", { method: "POST" }, {
    attempts: 3,
    baseDelayMs: 0,
    fetcher: async () => responses.shift(),
    wait: async () => {},
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.attempts, 2);
});

test("switches to the backup profile after the active provider keeps failing", async () => {
  const responses = [
    new Response("busy", { status: 529 }),
    new Response("still busy", { status: 529 }),
    new Response("backup ok", { status: 200 }),
  ];
  const urls = [];
  const result = await fetchAiWithFailover([
    { ...baseConfig, slot: "primary" },
    { ...baseConfig, slot: "backup", baseUrl: "https://backup.example.com/v1", model: "backup-model" },
  ], "系统提示", [{ role: "user", content: "测试" }], { stream: true, maxTokens: 32 }, {
    attempts: 2,
    baseDelayMs: 0,
    fetcher: async (url) => {
      urls.push(String(url));
      return responses.shift();
    },
    wait: async () => {},
  });
  assert.equal(result.config.slot, "backup");
  assert.deepEqual(result.triedSlots, ["primary", "backup"]);
  assert.deepEqual(urls, [
    "https://api.example.com/v1/chat/completions",
    "https://api.example.com/v1/chat/completions",
    "https://backup.example.com/v1/chat/completions",
  ]);
});

test("switches to the backup profile when a successful stream contains no text", async () => {
  const responses = [
    new Response(["data: [DONE]", "", ""].join("\n"), { status: 200 }),
    new Response(['data: {"choices":[{"delta":{"content":"备用回答"}}]}', "", "data: [DONE]", "", ""].join("\n"), { status: 200 }),
  ];
  const result = await fetchAiWithFailover([
    { ...baseConfig, slot: "primary" },
    { ...baseConfig, slot: "backup", baseUrl: "https://backup.example.com/v1", model: "backup-model" },
  ], "系统提示", [{ role: "user", content: "测试" }], {
    stream: true,
    maxTokens: 32,
    requireTextStream: true,
  }, {
    attempts: 1,
    baseDelayMs: 0,
    timeoutMs: 5000,
    fetcher: async () => responses.shift(),
    wait: async () => {},
  });
  assert.equal(result.config.slot, "backup");
  assert.deepEqual(result.triedSlots, ["primary", "backup"]);
  assert.match(await new Response(normalizeAiStream(result.response.body, "openai")).text(), /备用回答/);
});

test("uses a shorter budget for the primary before trying the backup", async () => {
  const observedTimeouts = [];
  const responses = [
    new Response("data: [DONE]\n\n", { status: 200 }),
    new Response(['data: {"choices":[{"delta":{"content":"备用回答"}}]}', "", "data: [DONE]", "", ""].join("\n"), { status: 200 }),
  ];
  const result = await fetchAiWithFailover([
    { ...baseConfig, slot: "primary" },
    { ...baseConfig, slot: "backup", baseUrl: "https://backup.example.com/v1", model: "backup-model" },
  ], "系统提示", [{ role: "user", content: "测试" }], {
    stream: true,
    maxTokens: 32,
    requireTextStream: true,
  }, {
    attempts: 1,
    timeoutMs: 45000,
    timeoutForCandidate: (_config, index) => index === 0 ? 18000 : 45000,
    baseDelayMs: 0,
    fetcher: async (_url, init) => {
      observedTimeouts.push(init.signal);
      return responses.shift();
    },
    wait: async () => {},
  });
  assert.equal(result.config.slot, "backup");
  assert.equal(observedTimeouts.length, 2);
});

test("reports exact usage after a normalized stream completes", async () => {
  let usage;
  let completedText = "";
  const source = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"知微"}}]}\n\ndata: {"choices":[],"usage":{"prompt_tokens":100,"completion_tokens":8}}\n\ndata: [DONE]\n\n'));
      controller.close();
    },
  });
  await new Response(normalizeAiStream(source, "openai", {
    estimatedInputTokens: 999,
    onComplete: (value) => { usage = value; },
    onTextComplete: (text) => { completedText = text; },
  })).text();
  assert.deepEqual(usage, { inputTokens: 100, outputTokens: 8, totalTokens: 108, estimated: false });
  assert.equal(completedText, "知微");
});

test("extracts sanitized error details and preserves them in AiFailoverError", async () => {
  const zhipuResp = new Response(JSON.stringify({
    error: { code: "1113", message: "余额不足或无可用资源包,请充值。" },
  }), { status: 429 });
  assert.equal(await safeProviderError(zhipuResp), "1113: 余额不足或无可用资源包,请充值。");

  const stringErrResp = new Response(JSON.stringify({ error: "invalid api key" }), { status: 401 });
  assert.equal(await safeProviderError(stringErrResp), "invalid api key");

  const htmlResp = new Response("<html>Bad Gateway</html>", { status: 502 });
  assert.equal(await safeProviderError(htmlResp), "");

  await assert.rejects(
    () => fetchAiWithFailover(
      [{ ...baseConfig, slot: "backup" }],
      "系统提示",
      [{ role: "user", content: "测试" }],
      { stream: true, maxTokens: 32 },
      {
        attempts: 1,
        baseDelayMs: 0,
        fetcher: async () => new Response(JSON.stringify({
          error: { code: "1113", message: "余额不足或无可用资源包,请充值。" },
        }), { status: 429 }),
        wait: async () => {},
      },
    ),
    (err) => err instanceof AiFailoverError && err.status === 429 && err.detail === "1113: 余额不足或无可用资源包,请充值。",
  );
});

test("places candidates into temporary cooldown after repeated failures and recovers automatically", async () => {
  const map = new Map();
  const primary = { ...baseConfig, slot: "primary", baseUrl: "https://primary.example.com/v1", model: "primary-model" };
  const backup = { ...baseConfig, slot: "backup", baseUrl: "https://backup.example.com/v1", model: "backup-model" };

  assert.equal(AI_COOLDOWN_FAILURES, 2);
  assert.equal(AI_COOLDOWN_MS, 180000);

  // First failure should NOT enter cooldown yet.
  recordCandidateFailure(primary, map, 1000);
  assert.deepEqual(orderCandidatesByCooldown([primary, backup], map, 1000).map((c) => c.slot), ["primary", "backup"]);

  // Second consecutive failure triggers cooldown -> backup is tried first.
  recordCandidateFailure(primary, map, 2000);
  assert.deepEqual(orderCandidatesByCooldown([primary, backup], map, 2000).map((c) => c.slot), ["backup", "primary"]);

  // Expires after 3 minutes.
  assert.deepEqual(orderCandidatesByCooldown([primary, backup], map, 2000 + AI_COOLDOWN_MS + 1).map((c) => c.slot), ["primary", "backup"]);

  // recordCandidateSuccess clears cooldown immediately.
  recordCandidateFailure(primary, map, 3000);
  recordCandidateFailure(primary, map, 4000);
  assert.deepEqual(orderCandidatesByCooldown([primary, backup], map, 4000).map((c) => c.slot), ["backup", "primary"]);
  recordCandidateSuccess(primary, map);
  assert.deepEqual(orderCandidatesByCooldown([primary, backup], map, 4000).map((c) => c.slot), ["primary", "backup"]);

  // End-to-end failover integration with cooldownStore & injected clock.
  let currentNow = 10000;
  const callOrder = [];
  const cooldownStore = new Map();
  const makeOk = (slot) => new Response(JSON.stringify({ choices: [{ message: { content: `${slot}-ok` } }] }), { status: 200 });
  const makeErr = () => new Response(JSON.stringify({ error: { message: "down" } }), { status: 503 });

  // Call 1 & Call 2 fail on primary -> succeeds on backup, puts primary into cooldown.
  for (let i = 0; i < 2; i += 1) {
    await fetchAiWithFailover([primary, backup], "sys", [{ role: "user", content: "q" }], {
      stream: false,
      maxTokens: 16,
    }, {
      attempts: 1,
      baseDelayMs: 0,
      cooldown: true,
      cooldownStore,
      now: () => currentNow,
      fetcher: async (url) => {
        callOrder.push(url);
        return url.includes("primary") ? makeErr() : makeOk("backup");
      },
      wait: async () => {},
    });
  }

  // Call 3 (within cooldown) hits backup directly without calling primary first.
  const res3 = await fetchAiWithFailover([primary, backup], "sys", [{ role: "user", content: "q" }], {
    stream: false,
    maxTokens: 16,
  }, {
    attempts: 1,
    baseDelayMs: 0,
    cooldown: true,
    cooldownStore,
    now: () => currentNow + 1000,
    fetcher: async (url) => {
      callOrder.push(url);
      return url.includes("backup") ? makeOk("backup") : makeErr();
    },
    wait: async () => {},
  });
  assert.deepEqual(res3.triedSlots, ["backup"]);

  // After cooldown window, primary is retried first and recovered on success.
  currentNow += AI_COOLDOWN_MS + 1000;
  const res4 = await fetchAiWithFailover([primary, backup], "sys", [{ role: "user", content: "q" }], {
    stream: false,
    maxTokens: 16,
  }, {
    attempts: 1,
    baseDelayMs: 0,
    cooldown: true,
    cooldownStore,
    now: () => currentNow,
    fetcher: async (url) => {
      callOrder.push(url);
      return url.includes("primary") ? makeOk("primary") : makeOk("backup");
    },
    wait: async () => {},
  });
  assert.deepEqual(res4.triedSlots, ["primary"]);
});
