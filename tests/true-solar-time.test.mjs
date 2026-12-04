import assert from "node:assert/strict";
import test from "node:test";
import { calculateTrueSolarTime, equationOfTimeMinutes, formatSolarDate } from "../lib/true-solar-time.ts";

test("includes the date-dependent equation of time at the standard meridian", () => {
  const corrected = calculateTrueSolarTime({ year: 2026, month: 1, day: 1, hour: 0, minute: 0 }, 120);
  assert.equal(formatSolarDate(corrected), "2025-12-31 23:56");
  assert.ok(equationOfTimeMinutes(2026, 1, 1) < -3);
});

test("combines longitude correction with equation of time and crosses midnight safely", () => {
  const corrected = calculateTrueSolarTime({ year: 1990, month: 5, day: 20, hour: 0, minute: 0 }, "116.40");
  assert.equal(corrected.offsetMinutes, -11);
  assert.equal(formatSolarDate(corrected), "1990-05-19 23:49");
});

test("keeps the correction within the expected China longitude range", () => {
  const west = calculateTrueSolarTime({ year: 2026, month: 6, day: 15, hour: 12, minute: 0 }, 73);
  const east = calculateTrueSolarTime({ year: 2026, month: 6, day: 15, hour: 12, minute: 0 }, 135);
  assert.ok(west.offsetMinutes < -180);
  assert.ok(east.offsetMinutes > 50);
});

