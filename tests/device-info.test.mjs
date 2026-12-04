import test from "node:test";
import assert from "node:assert/strict";
import { describeDevice, maskIpAddress } from "../lib/server/device-info.ts";

test("keeps only a masked network prefix for admin diagnostics", () => {
  assert.equal(maskIpAddress("104.143.39.106"), "104.143.*.*");
  assert.equal(maskIpAddress("240e:3a1:42f0:1200::1"), "240e:3a1:42f0::***");
  assert.equal(maskIpAddress("not-an-ip"), "未识别");
});

test("summarizes common devices without storing the full user agent", () => {
  assert.equal(describeDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1"), "iPhone · Safari");
  assert.equal(describeDevice("Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/138.0 Mobile Safari/537.36"), "Android 手机 · Chrome");
  assert.equal(describeDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/138.0 Safari/537.36"), "Windows · Chrome");
});
