import assert from "node:assert/strict";
import test from "node:test";
import { createAiCacheKey, createCachedAiStream } from "../lib/server/ai-cache-shared.ts";

test("creates the same cache key only for identical chart and conversation input", async () => {
  const messages = [{ role: "user", content: "今年工作需要调整吗？" }];
  const first = await createAiCacheKey("ziwei", '{"birth":"1990-05-20 13:00"}', messages);
  const same = await createAiCacheKey("ziwei", '{"birth":"1990-05-20 13:00"}', messages);
  const differentQuestion = await createAiCacheKey("ziwei", '{"birth":"1990-05-20 13:00"}', [{ role: "user", content: "今年财务需要调整吗？" }]);
  const differentChart = await createAiCacheKey("ziwei", '{"birth":"1990-05-20 15:00"}', messages);
  const deepMode = await createAiCacheKey("ziwei-deep-v1", '{"birth":"1990-05-20 13:00"}', messages);

  assert.equal(first, same);
  assert.notEqual(first, differentQuestion);
  assert.notEqual(first, differentChart);
  assert.notEqual(first, deepMode);
  assert.match(first, /^[0-9a-f]{64}$/);
});

test("returns a cached answer using the client streaming format", async () => {
  const output = await new Response(createCachedAiStream("已有解读")).text();
  assert.match(output, /"type":"text_delta"/);
  assert.match(output, /"delta":"已有解读"/);
  assert.match(output, /data: \[DONE\]/);
});
