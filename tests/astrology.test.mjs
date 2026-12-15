import assert from "node:assert/strict";
import test from "node:test";
import { findAstroCity, searchAstroCities } from "../lib/astrology/cities.ts";
import {
  buildAiPromptPackage,
  buildAstroMarkdown,
  calculateAstroSynastry,
  calculateNatalChart,
  calculateTransitChart,
  calculateTransitTimeline,
  decodeAstroShare,
  encodeAstroShare,
  normalizeDeg,
} from "../lib/astrology/engine.ts";
import { buildQuickReadingCards, explainAngle, explainHouse, explainPlanetPlacement } from "../lib/astrology/interpretations.ts";

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("astro-test", `${process.pid}-${Date.now()}`);
const { default: worker } = await import(workerUrl.href);
const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };

function request(path, init = {}) {
  return worker.fetch(new Request(`http://localhost${path}`, init), env, context);
}

test("offline astrology city search resolves Chinese & global coordinates accurately", () => {
  const bj = findAstroCity("北京市");
  assert.ok(bj);
  assert.equal(bj.name, "北京");
  assert.ok(Math.abs(bj.lat - 39.9042) < 0.05);
  assert.ok(Math.abs(bj.lon - 116.4074) < 0.05);
  assert.equal(bj.tzOffset, 8);

  const ny = findAstroCity("NYC");
  assert.ok(ny);
  assert.equal(ny.name, "纽约");
  assert.equal(ny.tzOffset, -5);

  const list = searchAstroCities("四川", 6);
  assert.ok(list.some((c) => c.name === "成都"));
});

test("natal chart ephemeris accuracy: planets, angles, 5 house systems, dignities and sidereal", () => {
  // Reference date: 1990-05-20 14:00 UTC+8 Beijing (39.9042N, 116.4074E)
  const base = {
    name: "精度基准盘",
    year: 1990,
    month: 5,
    day: 20,
    hour: 14,
    minute: 0,
    tzOffset: 8,
    lat: 39.9042,
    lon: 116.4074,
    placeName: "北京",
  };
  const chart = calculateNatalChart(base);

  const sun = chart.planets.find((p) => p.id === "sun");
  const moon = chart.planets.find((p) => p.id === "moon");
  const jupiter = chart.planets.find((p) => p.id === "jupiter");
  const saturn = chart.planets.find((p) => p.id === "saturn");
  const pluto = chart.planets.find((p) => p.id === "pluto");
  const northNode = chart.planets.find((p) => p.id === "northNode");
  const chiron = chart.planets.find((p) => p.id === "chiron");

  assert.ok(sun && moon && jupiter && saturn && pluto && northNode && chiron);
  // Sun near 28°58' Taurus (58.97°)
  assert.equal(sun.sign.id, "taurus");
  assert.ok(Math.abs(sun.longitude - 58.97) < 0.05);
  // Moon near 29°41' Pisces (359.69°)
  assert.equal(moon.sign.id, "pisces");
  assert.ok(Math.abs(moon.longitude - 359.69) < 0.05);
  // Classical essential dignities in May 1990
  assert.equal(jupiter.sign.id, "cancer");
  assert.equal(jupiter.dignity, "exaltation");
  assert.equal(saturn.sign.id, "capricorn");
  assert.equal(saturn.dignity, "domicile");
  assert.equal(saturn.retrograde, true);
  assert.equal(pluto.sign.id, "scorpio");
  assert.equal(pluto.dignity, "domicile");
  // North Node near 10° Aquarius, Chiron in Cancer (~13.8°)
  assert.equal(northNode.sign.id, "aquarius");
  assert.equal(chiron.sign.id, "cancer");
  assert.ok(chiron.degreeInSign > 12 && chiron.degreeInSign < 16);

  // Day chart (Sun in H9 above horizon), ASC in Virgo (~25°), MC in Gemini (~24.5°)
  assert.equal(chart.sect, "day");
  assert.equal(chart.angles.asc.sign.id, "virgo");
  assert.equal(chart.angles.mc.sign.id, "gemini");
  assert.equal(chart.houses.length, 12);

  // All 5 house systems yield valid 12 monotonically ordered cusps around the 360° circle
  for (const hs of ["placidus", "whole_sign", "equal", "porphyry", "koch"]) {
    const c = calculateNatalChart({ ...base, houseSystem: hs });
    let totalSpan = 0;
    for (let i = 0; i < 12; i++) {
      const span = normalizeDeg(c.houses[(i + 1) % 12].longitude - c.houses[i].longitude);
      assert.ok(span > 5 && span < 80, `${hs} house ${i + 1} span invalid: ${span}`);
      totalSpan += span;
    }
    assert.ok(Math.abs(totalSpan - 360) < 0.05, `${hs} total span = ${totalSpan}`);
  }

  // Sidereal Lahiri shifts tropical longitude backwards by ~23.7° in 1990
  const sidereal = calculateNatalChart({ ...base, zodiac: "sidereal" });
  const sidSun = sidereal.planets.find((p) => p.id === "sun");
  assert.ok(sidSun);
  assert.ok(sidereal.ayanamsa > 23.5 && sidereal.ayanamsa < 24.0);
  assert.ok(Math.abs(normalizeDeg(sun.longitude - sidSun.longitude) - sidereal.ayanamsa) < 0.02);

  // Stellium detected in Capricorn / House 4 (Saturn + Uranus + Neptune)
  assert.ok(chart.patterns.some((p) => p.type === "stellium" && p.name.includes("摩羯")));

  // Interpretations & exports build cleanly
  const cards = buildQuickReadingCards(chart);
  assert.ok(cards.length >= 5);
  assert.ok(explainPlanetPlacement(sun).body.length > 20);
  assert.ok(explainAngle("asc", chart).body.length > 20);
  assert.ok(explainHouse(chart.houses[9], chart).body.length > 20);
  assert.match(buildAstroMarkdown(chart), /太阳/);
  assert.match(buildAiPromptPackage(chart, "classical"), /古典/);
});

test("transit bi-wheel, 90-day transit timeline, synastry and privacy share URL codec work end-to-end", () => {
  const personA = calculateNatalChart({
    name: "林青",
    year: 1996,
    month: 5,
    day: 20,
    hour: 14,
    minute: 0,
    tzOffset: 8,
    lat: 39.9042,
    lon: 116.4074,
    placeName: "北京",
  });
  const personB = calculateNatalChart({
    name: "陈屿",
    year: 1994,
    month: 11,
    day: 14,
    hour: 19,
    minute: 30,
    tzOffset: 8,
    lat: 31.2304,
    lon: 121.4737,
    placeName: "上海",
  });

  const transit = calculateTransitChart(personA, { year: 2026, month: 6, day: 15, hour: 12, minute: 0 });
  assert.equal(transit.transitInNatalHouses.length, 10);
  assert.ok(transit.crossAspects.every((a) => a.orb <= 3.5));

  const timeline = calculateTransitTimeline(personA, new Date("2026-06-01T00:00:00Z"), 90);
  assert.ok(timeline.length > 0);
  for (let i = 1; i < timeline.length; i++) {
    assert.ok(timeline[i].date >= timeline[i - 1].date);
  }

  const syn = calculateAstroSynastry(personA, personB);
  assert.equal(syn.bInAHouses.length, 10);
  assert.equal(syn.aInBHouses.length, 10);
  assert.ok(syn.crossAspects.length > 0);

  // Share codec roundtrip
  const token = encodeAstroShare(personA.input);
  const decoded = decodeAstroShare(token);
  assert.ok(decoded);
  assert.equal(decoded.name, "林青");
  assert.equal(decoded.year, 1996);
  assert.equal(decoded.placeName, "北京");
  assert.equal(decodeAstroShare("invalid!!!"), null);
});

test("server-renders /astrology with interactive wheel, modes and AI chat", async () => {
  const res = await request("/astrology", { headers: { accept: "text/html" } });
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /西方星盘/);
  assert.match(html, /本命星盘/);
  assert.match(html, /行运双盘/);
  assert.match(html, /双人比较合盘/);
  assert.match(html, /导出高清 PNG/);
  assert.match(html, /复制隐私分享链接/);
  assert.match(html, /针对这张星盘直接提问/);
});
