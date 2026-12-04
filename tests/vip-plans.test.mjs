import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_VIP_CONFIG, formatDailyCostYuan, formatPriceYuan } from "../lib/vip-plans.ts";

test("formats cent prices into clean yuan labels", () => {
  assert.equal(formatPriceYuan(690), "6.9");
  assert.equal(formatPriceYuan(6600), "66");
  assert.equal(formatPriceYuan(1990), "19.9");
  assert.equal(formatPriceYuan(695), "6.95");
  assert.equal(formatPriceYuan(0), "0");
});

test("computes rounded daily cost from plan cents", () => {
  assert.equal(formatDailyCostYuan(DEFAULT_VIP_CONFIG.monthPriceCents, 30), "0.23");
  assert.equal(formatDailyCostYuan(900, 30), "0.30");
});
