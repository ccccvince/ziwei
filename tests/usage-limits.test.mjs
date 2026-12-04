import assert from "node:assert/strict";
import test from "node:test";
import { ANONYMOUS_AI_QUESTION_LIMIT } from "../lib/usage-limits.ts";

test("anonymous visitors receive thirty AI questions", () => {
  assert.equal(ANONYMOUS_AI_QUESTION_LIMIT, 30);
});
