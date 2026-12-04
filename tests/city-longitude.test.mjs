import assert from "node:assert/strict";
import test from "node:test";
import { findCityLongitude, formatLongitude } from "../lib/city-longitude.ts";

test("matches common city aliases without a network lookup", () => {
  assert.equal(findCityLongitude("成都")?.longitude, 104.07);
  assert.equal(findCityLongitude("北京市")?.longitude, 116.41);
  assert.equal(findCityLongitude("香港特别行政区")?.longitude, 114.17);
  assert.equal(findCityLongitude("未知县城"), null);
  assert.equal(formatLongitude(121.47), "东经121.47°");
});
