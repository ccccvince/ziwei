import assert from "node:assert/strict";
import test from "node:test";
import { ANONYMOUS_AI_QUESTION_LIMIT, STANDARD_ACCOUNT_AI_QUESTION_LIMIT } from "../lib/usage-limits.ts";

test("anonymous visitors and standard accounts each receive four total AI questions", () => {
  assert.equal(ANONYMOUS_AI_QUESTION_LIMIT, 4);
  assert.equal(STANDARD_ACCOUNT_AI_QUESTION_LIMIT, 4);
});
