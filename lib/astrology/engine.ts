import * as Astronomy from "astronomy-engine";

export type ZodiacSystem = "tropical" | "sidereal";
export type HouseSystem = "placidus" | "whole_sign" | "equal" | "porphyry" | "koch";
export type OrbPreset = "tight" | "standard" | "wide";

export type PlanetId =
  | "sun"
  | "moon"
  | "mercury"
  | "venus"
  | "mars"
  | "jupiter"
  | "saturn"
  | "uranus"
  | "neptune"
  | "pluto"
  | "northNode"
  | "southNode"
  | "lilith"
  | "chiron"
  | "fortune";

export type AngleId = "asc" | "mc" | "dsc" | "ic";
export type ChartPointId = PlanetId | AngleId;

export type ElementKey = "fire" | "earth" | "air" | "water";
export type ModalityKey = "cardinal" | "fixed" | "mutable";
export type DignityStatus = "domicile" | "exaltation" | "detriment" | "fall" | "peregrine";
export type AspectType = "conjunction" | "sextile" | "square" | "trine" | "opposition" | "semisquare" | "sesquiquadrate" | "quincunx";

export type ZodiacSignInfo = {
  index: number;
  id: string;
  name: string;
  shortName: string;
  glyph: string;
  element: ElementKey;
  elementName: string;
  modality: ModalityKey;
  modalityName: string;
  traditionalRuler: PlanetId;
  modernRuler: PlanetId;
};

export type AstroInput = {
  name?: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  tzOffset: number; // hours east of UTC (e.g. 8)
  lat: number;
  lon: number;
  placeName?: string;
  zodiac?: ZodiacSystem;
  houseSystem?: HouseSystem;
  orbPreset?: OrbPreset;
  includeMinorAspects?: boolean;
  includeExtraPoints?: boolean; // chiron, lilith, fortune
};

export type PlanetPlacement = {
  id: PlanetId;
  name: string;
  glyph: string;
  category: "luminary" | "personal" | "social" | "outer" | "point";
  longitude: number; // 0..360
  latitude: number;
  speed: number; // deg/day
  retrograde: boolean;
  signIndex: number;
  sign: ZodiacSignInfo;
  degreeInSign: number; // 0..30
  formattedDegree: string; // e.g. 28°58'
  fullPosition: string; // e.g. 金牛座 28°58'
  house: number; // 1..12
  dignity: DignityStatus;
  dignityLabel: string;
  ruledHouses: number[]; // houses whose sign is ruled by this planet
};

export type HouseCusp = {
  house: number; // 1..12
  longitude: number;
  signIndex: number;
  sign: ZodiacSignInfo;
  degreeInSign: number;
  formattedDegree: string;
  rulerId: PlanetId;
  rulerName: string;
  rulerHouse: number; // flying star: house where this cusp's ruler lands
  planetsInHouse: PlanetId[];
};

export type AstroAspect = {
  id: string;
  pointA: ChartPointId;
  pointAName: string;
  pointAGlyph: string;
  pointB: ChartPointId;
  pointBName: string;
  pointBGlyph: string;
  type: AspectType;
  name: string;
  glyph: string;
  exactAngle: number;
  actualAngle: number;
  orb: number;
  orbFormatted: string;
  nature: "major_harmony" | "major_tension" | "major_fusion" | "minor";
  applying: boolean | null;
};

export type AspectPattern = {
  id: string;
  type: "grand_trine" | "t_square" | "grand_cross" | "yod" | "stellium";
  name: string;
  points: string[];
  summary: string;
};

export type MutualReception = {
  planetA: string;
  planetB: string;
  description: string;
};

export type NatalChart = {
  input: Required<Pick<AstroInput, "year" | "month" | "day" | "hour" | "minute" | "tzOffset" | "lat" | "lon" | "zodiac" | "houseSystem" | "orbPreset" | "includeMinorAspects" | "includeExtraPoints">> & {
    name: string;
    placeName: string;
  };
  utcIso: string;
  localLabel: string;
  ayanamsa: number;
  obliquity: number;
  lstDeg: number;
  sect: "day" | "night";
  sectLabel: string;
  houseSystemName: string;
  zodiacName: string;
  angles: {
    asc: { longitude: number; sign: ZodiacSignInfo; degreeInSign: number; formattedDegree: string; fullPosition: string };
    mc: { longitude: number; sign: ZodiacSignInfo; degreeInSign: number; formattedDegree: string; fullPosition: string };
    dsc: { longitude: number; sign: ZodiacSignInfo; degreeInSign: number; formattedDegree: string; fullPosition: string };
    ic: { longitude: number; sign: ZodiacSignInfo; degreeInSign: number; formattedDegree: string; fullPosition: string };
  };
  chartRuler: {
    traditional: PlanetPlacement;
    modern: PlanetPlacement;
  };
  planets: PlanetPlacement[];
  houses: HouseCusp[];
  aspects: AstroAspect[];
  patterns: AspectPattern[];
  receptions: MutualReception[];
  balance: {
    elements: Record<ElementKey, { label: string; count: number; percent: number; planets: string[] }>;
    modalities: Record<ModalityKey, { label: string; count: number; percent: number; planets: string[] }>;
    hemispheres: {
      north: number; // H1-H6
      south: number; // H7-H12
      east: number;  // H10-H12, H1-H3
      west: number;  // H4-H9
    };
  };
};

export type BiWheelAspect = AstroAspect & {
  outerRingLabel: string;
  innerRingLabel: string;
};

export type TransitEvent = {
  date: string; // YYYY-MM-DD
  transitPlanet: string;
  transitGlyph: string;
  aspectName: string;
  aspectGlyph: string;
  aspectType: AspectType;
  natalTarget: string;
  natalGlyph: string;
  orb: number;
  significance: "high" | "medium";
  note: string;
};

export type TransitResult = {
  natal: NatalChart;
  transit: NatalChart;
  transitDateLabel: string;
  crossAspects: BiWheelAspect[];
  transitInNatalHouses: Array<{
    planetId: PlanetId;
    planetName: string;
    glyph: string;
    signName: string;
    formattedDegree: string;
    natalHouse: number;
    retrograde: boolean;
  }>;
};

export type AstroSynastryResult = {
  personA: NatalChart;
  personB: NatalChart;
  crossAspects: BiWheelAspect[];
  bInAHouses: Array<{ planetName: string; glyph: string; signName: string; house: number }>;
  aInBHouses: Array<{ planetName: string; glyph: string; signName: string; house: number }>;
  highlights: string[];
};

export const ZODIAC_SIGNS: readonly ZodiacSignInfo[] = [
  { index: 0, id: "aries", name: "白羊座", shortName: "白羊", glyph: "♈", element: "fire", elementName: "火象", modality: "cardinal", modalityName: "开创", traditionalRuler: "mars", modernRuler: "mars" },
  { index: 1, id: "taurus", name: "金牛座", shortName: "金牛", glyph: "♉", element: "earth", elementName: "土象", modality: "fixed", modalityName: "固定", traditionalRuler: "venus", modernRuler: "venus" },
  { index: 2, id: "gemini", name: "双子座", shortName: "双子", glyph: "♊", element: "air", elementName: "风象", modality: "mutable", modalityName: "变动", traditionalRuler: "mercury", modernRuler: "mercury" },
  { index: 3, id: "cancer", name: "巨蟹座", shortName: "巨蟹", glyph: "♋", element: "water", elementName: "水象", modality: "cardinal", modalityName: "开创", traditionalRuler: "moon", modernRuler: "moon" },
  { index: 4, id: "leo", name: "狮子座", shortName: "狮子", glyph: "♌", element: "fire", elementName: "火象", modality: "fixed", modalityName: "固定", traditionalRuler: "sun", modernRuler: "sun" },
  { index: 5, id: "virgo", name: "处女座", shortName: "处女", glyph: "♍", element: "earth", elementName: "土象", modality: "mutable", modalityName: "变动", traditionalRuler: "mercury", modernRuler: "mercury" },
  { index: 6, id: "libra", name: "天秤座", shortName: "天秤", glyph: "♎", element: "air", elementName: "风象", modality: "cardinal", modalityName: "开创", traditionalRuler: "venus", modernRuler: "venus" },
  { index: 7, id: "scorpio", name: "天蝎座", shortName: "天蝎", glyph: "♏", element: "water", elementName: "水象", modality: "fixed", modalityName: "固定", traditionalRuler: "mars", modernRuler: "pluto" },
  { index: 8, id: "sagittarius", name: "射手座", shortName: "射手", glyph: "♐", element: "fire", elementName: "火象", modality: "mutable", modalityName: "变动", traditionalRuler: "jupiter", modernRuler: "jupiter" },
  { index: 9, id: "capricorn", name: "摩羯座", shortName: "摩羯", glyph: "♑", element: "earth", elementName: "土象", modality: "cardinal", modalityName: "开创", traditionalRuler: "saturn", modernRuler: "saturn" },
  { index: 10, id: "aquarius", name: "水瓶座", shortName: "水瓶", glyph: "♒", element: "air", elementName: "风象", modality: "fixed", modalityName: "固定", traditionalRuler: "saturn", modernRuler: "uranus" },
  { index: 11, id: "pisces", name: "双鱼座", shortName: "双鱼", glyph: "♓", element: "water", elementName: "水象", modality: "mutable", modalityName: "变动", traditionalRuler: "jupiter", modernRuler: "neptune" },
];

export const HOUSE_SYSTEM_LABELS: Record<HouseSystem, string> = {
  placidus: "普拉西度 (Placidus)",
  whole_sign: "整宫制 (Whole Sign)",
  equal: "等宫制 (Equal)",
  porphyry: "波菲利 (Porphyry)",
  koch: "科赫 (Koch)",
};

export const HOUSE_THEMES: readonly { house: number; name: string; keyword: string }[] = [
  { house: 1, name: "第一宫 · 命宫", keyword: "自我形象、外在气质与人生起点" },
  { house: 2, name: "第二宫 · 财帛", keyword: "个人资产、价值观与谋生方式" },
  { house: 3, name: "第三宫 · 交流", keyword: "思维表达、学习沟通与日常往来" },
  { house: 4, name: "第四宫 · 田宅", keyword: "原生家庭、内在安全感与根基" },
  { house: 5, name: "第五宫 · 创造", keyword: "恋爱悸动、创意表达与个人愉悦" },
  { house: 6, name: "第六宫 · 劳作", keyword: "日常秩序、工作习惯与作息状态" },
  { house: 7, name: "第七宫 · 伴侣", keyword: "亲密关系、契约合作与镜照互动" },
  { house: 8, name: "第八宫 · 转化", keyword: "深度信任、共享资源与心理蜕变" },
  { house: 9, name: "第九宫 · 远行", keyword: "高阶认知、哲学视野与远方探索" },
  { house: 10, name: "第十宫 · 事业", keyword: "社会角色、事业成就与公众声望" },
  { house: 11, name: "第十一宫 · 愿景", keyword: "社群同好、长期理想与人脉网络" },
  { house: 12, name: "第十二宫 · 潜意识", keyword: "独处沉淀、内在直觉与幕后积蓄" },
];

type PlanetMeta = {
  id: PlanetId;
  name: string;
  glyph: string;
  category: PlanetPlacement["category"];
  astroBody?: Astronomy.Body;
};

const PLANET_META: readonly PlanetMeta[] = [
  { id: "sun", name: "太阳", glyph: "☉", category: "luminary", astroBody: Astronomy.Body.Sun },
  { id: "moon", name: "月亮", glyph: "☽", category: "luminary", astroBody: Astronomy.Body.Moon },
  { id: "mercury", name: "水星", glyph: "☿", category: "personal", astroBody: Astronomy.Body.Mercury },
  { id: "venus", name: "金星", glyph: "♀", category: "personal", astroBody: Astronomy.Body.Venus },
  { id: "mars", name: "火星", glyph: "♂", category: "personal", astroBody: Astronomy.Body.Mars },
  { id: "jupiter", name: "木星", glyph: "♃", category: "social", astroBody: Astronomy.Body.Jupiter },
  { id: "saturn", name: "土星", glyph: "♄", category: "social", astroBody: Astronomy.Body.Saturn },
  { id: "uranus", name: "天王星", glyph: "♅", category: "outer", astroBody: Astronomy.Body.Uranus },
  { id: "neptune", name: "海王星", glyph: "♆", category: "outer", astroBody: Astronomy.Body.Neptune },
  { id: "pluto", name: "冥王星", glyph: "♇", category: "outer", astroBody: Astronomy.Body.Pluto },
  { id: "northNode", name: "北交点", glyph: "☊", category: "point" },
  { id: "southNode", name: "南交点", glyph: "☋", category: "point" },
  { id: "chiron", name: "凯龙星", glyph: "⚷", category: "point" },
  { id: "lilith", name: "莉莉丝", glyph: "⚸", category: "point" },
  { id: "fortune", name: "福点", glyph: "⊗", category: "point" },
];

const PLANET_META_MAP = Object.fromEntries(PLANET_META.map((p) => [p.id, p])) as Record<PlanetId, PlanetMeta>;

// Traditional essential dignities (sign indices 0..11)
const EXALTATION_SIGN: Partial<Record<PlanetId, number>> = {
  sun: 0,     // Aries
  moon: 1,    // Taurus
  mercury: 5, // Virgo
  venus: 11,  // Pisces
  mars: 9,    // Capricorn
  jupiter: 3, // Cancer
  saturn: 6,  // Libra
};

const DOMICILE_SIGNS: Partial<Record<PlanetId, number[]>> = {
  sun: [4],
  moon: [3],
  mercury: [2, 5],
  venus: [1, 6],
  mars: [0, 7],
  jupiter: [8, 11],
  saturn: [9, 10],
  uranus: [10],
  neptune: [11],
  pluto: [7],
};

const DIGNITY_LABELS: Record<DignityStatus, string> = {
  domicile: "入庙",
  exaltation: "入旺",
  detriment: "失势",
  fall: "落陷",
  peregrine: "游走",
};

type AspectSpec = {
  type: AspectType;
  name: string;
  glyph: string;
  angle: number;
  baseOrb: number;
  nature: AstroAspect["nature"];
  minor?: boolean;
};

const ASPECT_SPECS: readonly AspectSpec[] = [
  { type: "conjunction", name: "合相", glyph: "☌", angle: 0, baseOrb: 8, nature: "major_fusion" },
  { type: "opposition", name: "冲相", glyph: "☍", angle: 180, baseOrb: 8, nature: "major_tension" },
  { type: "trine", name: "三合", glyph: "△", angle: 120, baseOrb: 7, nature: "major_harmony" },
  { type: "square", name: "刑相", glyph: "□", angle: 90, baseOrb: 7, nature: "major_tension" },
  { type: "sextile", name: "六合", glyph: "⚹", angle: 60, baseOrb: 5, nature: "major_harmony" },
  { type: "quincunx", name: "梅花", glyph: "⚻", angle: 150, baseOrb: 2.5, nature: "minor", minor: true },
  { type: "semisquare", name: "半刑", glyph: "∠", angle: 45, baseOrb: 2, nature: "minor", minor: true },
  { type: "sesquiquadrate", name: "补八分", glyph: "⚼", angle: 135, baseOrb: 2, nature: "minor", minor: true },
];

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function shortestSignedDelta(toDeg: number, fromDeg: number): number {
  let diff = normalizeDeg(toDeg - fromDeg);
  if (diff >= 180) diff -= 360;
  return diff;
}

export function angularSeparation(a: number, b: number): number {
  return Math.abs(shortestSignedDelta(a, b));
}

export function formatDegMin(deg: number): string {
  const d = Math.floor(deg);
  let m = Math.round((deg - d) * 60);
  if (m === 60) return `${d + 1}°00'`;
  return `${d}°${String(m).padStart(2, "0")}'`;
}

export function makeUtcDateFromLocal(input: Pick<AstroInput, "year" | "month" | "day" | "hour" | "minute" | "tzOffset">): Date {
  const utcMs =
    Date.UTC(input.year, input.month - 1, input.day, input.hour, input.minute, 0, 0) -
    Math.round(input.tzOffset * 3600 * 1000);
  return new Date(utcMs);
}

/**
 * Lahiri Ayanamsa in degrees (standard Indian/sidereal offset relative to J2000).
 */
export function getLahiriAyanamsa(astroTime: Astronomy.AstroTime): number {
  const julianCenturies = astroTime.tt / 36525.0;
  return 23.853056 + 1.396971 * julianCenturies + 0.000308 * julianCenturies * julianCenturies;
}

/**
 * Compute true-of-date apparent tropical ecliptic longitude & latitude for major planets.
 */
function computeMajorPlanetEcliptic(body: Astronomy.Body, at: Astronomy.AstroTime): { lon: number; lat: number } {
  if (body === Astronomy.Body.Sun) {
    const pos = Astronomy.SunPosition(at);
    return { lon: normalizeDeg(pos.elon), lat: pos.elat };
  }
  if (body === Astronomy.Body.Moon) {
    const pos = Astronomy.EclipticGeoMoon(at);
    return { lon: normalizeDeg(pos.lon), lat: pos.lat };
  }
  const vec = Astronomy.GeoVector(body, at, true);
  const ecl = Astronomy.Ecliptic(vec);
  return { lon: normalizeDeg(ecl.elon), lat: ecl.elat };
}

/**
 * True North Lunar Node longitude (Meeus Astronomical Algorithms Ch. 47).
 */
function computeTrueNorthNode(at: Astronomy.AstroTime): number {
  const T = at.tt / 36525.0;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;

  const meanNode = normalizeDeg(
    125.0445479 - 1934.1362891 * T + 0.0020754 * T2 + T3 / 467441 - T4 / 60616000,
  );
  // Fundamental lunar arguments (degrees)
  const D = normalizeDeg(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868);
  const M = normalizeDeg(357.5291092 + 35999.0502909 * T - 0.0001536 * T2);
  const Mp = normalizeDeg(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699);
  const F = normalizeDeg(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000);

  const correction =
    -1.4979 * Math.sin(2 * (D - F) * DEG2RAD)
    - 0.1500 * Math.sin(M * DEG2RAD)
    - 0.1226 * Math.sin(2 * D * DEG2RAD)
    + 0.1176 * Math.sin(2 * F * DEG2RAD)
    - 0.0801 * Math.sin(2 * (Mp - F) * DEG2RAD);

  return normalizeDeg(meanNode + correction);
}

/**
 * Mean Black Moon Lilith (Mean Lunar Apogee = Mean Perigee + 180°, Meeus Ch. 47).
 */
function computeMeanLilith(at: Astronomy.AstroTime): number {
  const T = at.tt / 36525.0;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  const meanPerigee = 83.3532465 + 4069.0137287 * T - 0.0103200 * T2 - T3 / 80053 + T4 / 18999000;
  return normalizeDeg(meanPerigee + 180);
}

/**
 * Geocentric apparent ecliptic longitude of Chiron (2060 Chiron) using J2000 osculating elements
 * combined with Earth's heliocentric position from astronomy-engine (captures true retrograde cycles).
 */
function computeChironEcliptic(at: Astronomy.AstroTime): { lon: number; lat: number } {
  const daysSinceJ2000 = at.tt;
  // JPL J2000 osculating elements for (2060) Chiron (perihelion Feb 14, 1996, JD 2450127.5)
  const a = 13.700;
  const e = 0.3821;
  const inc = 6.9311 * DEG2RAD;
  const omegaNode = 209.3374 * DEG2RAD;
  const argPeri = 339.5514 * DEG2RAD;
  const n = 0.019450; // deg/day (~50.7 years)
  const M0 = 27.60;   // mean anomaly at J2000.0

  const M = normalizeDeg(M0 + n * daysSinceJ2000) * DEG2RAD;
  // Solve Kepler's equation E - e sin(E) = M
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 8; i += 1) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-9) break;
  }

  const xv = a * (Math.cos(E) - e);
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv);
  const r = Math.hypot(xv, yv);

  // Heliocentric J2000 ecliptic coordinates
  const u = v + argPeri;
  const xh = r * (Math.cos(omegaNode) * Math.cos(u) - Math.sin(omegaNode) * Math.sin(u) * Math.cos(inc));
  const yh = r * (Math.sin(omegaNode) * Math.cos(u) + Math.cos(omegaNode) * Math.sin(u) * Math.cos(inc));
  const zh = r * (Math.sin(u) * Math.sin(inc));

  // Earth heliocentric J2000 ecliptic coordinates
  const earthEq = Astronomy.HelioVector(Astronomy.Body.Earth, at);
  const epsJ2000 = 23.4392911 * DEG2RAD;
  const xe = earthEq.x;
  const ye = earthEq.y * Math.cos(epsJ2000) + earthEq.z * Math.sin(epsJ2000);
  const ze = -earthEq.y * Math.sin(epsJ2000) + earthEq.z * Math.cos(epsJ2000);

  const xg = xh - xe;
  const yg = yh - ye;
  const zg = zh - ze;

  // Precess J2000 ecliptic longitude to date (~50.29"/year)
  const precessionDeg = (50.28796195 / 3600) * (daysSinceJ2000 / 365.25);
  const lon = normalizeDeg(Math.atan2(yg, xg) * RAD2DEG + precessionDeg);
  const lat = Math.atan2(zg, Math.hypot(xg, yg)) * RAD2DEG;
  return { lon, lat };
}

/**
 * Compute Four Angles (ASC, MC, DSC, IC) and 12 House Cusps for 5 house systems.
 */
function computeAnglesAndCusps(
  ramcDeg: number,
  obliquityDeg: number,
  latDeg: number,
  houseSystem: HouseSystem,
  ayanamsaDeg: number,
): { asc: number; mc: number; dsc: number; ic: number; cusps: number[] } {
  const ramc = ramcDeg * DEG2RAD;
  const eps = obliquityDeg * DEG2RAD;
  // Clamp latitude slightly below polar circle for Placidus/Koch/ASC trigonometric safety
  const safeLatDeg = Math.max(-65.5, Math.min(65.5, latDeg));
  const lat = safeLatDeg * DEG2RAD;

  const mcTrop = normalizeDeg(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) * RAD2DEG);
  const ascTrop = normalizeDeg(
    Math.atan2(Math.cos(ramc), -(Math.sin(eps) * Math.tan(lat) + Math.cos(eps) * Math.sin(ramc))) * RAD2DEG,
  );
  const dscTrop = normalizeDeg(ascTrop + 180);
  const icTrop = normalizeDeg(mcTrop + 180);

  let cuspsTrop = new Array<number>(12).fill(0);

  if (houseSystem === "whole_sign") {
    const ascSignStart = Math.floor(normalizeDeg(ascTrop - ayanamsaDeg) / 30) * 30;
    const cusps = Array.from({ length: 12 }, (_, i) => normalizeDeg(ascSignStart + i * 30));
    return {
      asc: normalizeDeg(ascTrop - ayanamsaDeg),
      mc: normalizeDeg(mcTrop - ayanamsaDeg),
      dsc: normalizeDeg(dscTrop - ayanamsaDeg),
      ic: normalizeDeg(icTrop - ayanamsaDeg),
      cusps,
    };
  }

  if (houseSystem === "equal") {
    cuspsTrop = Array.from({ length: 12 }, (_, i) => normalizeDeg(ascTrop + i * 30));
  } else if (houseSystem === "porphyry" || Math.abs(latDeg) > 65.5) {
    const q1 = normalizeDeg(icTrop - ascTrop); // H1 -> H4
    const q4 = normalizeDeg(ascTrop - mcTrop); // H10 -> H1
    cuspsTrop[0] = ascTrop;
    cuspsTrop[1] = normalizeDeg(ascTrop + q1 / 3);
    cuspsTrop[2] = normalizeDeg(ascTrop + (2 * q1) / 3);
    cuspsTrop[3] = icTrop;
    cuspsTrop[4] = normalizeDeg(icTrop + q4 / 3);
    cuspsTrop[5] = normalizeDeg(icTrop + (2 * q4) / 3);
    cuspsTrop[6] = dscTrop;
    cuspsTrop[7] = normalizeDeg(cuspsTrop[1] + 180);
    cuspsTrop[8] = normalizeDeg(cuspsTrop[2] + 180);
    cuspsTrop[9] = mcTrop;
    cuspsTrop[10] = normalizeDeg(mcTrop + q4 / 3);
    cuspsTrop[11] = normalizeDeg(mcTrop + (2 * q4) / 3);
  } else if (houseSystem === "koch") {
    // Koch (Birthplace) system
    const mcDec = Math.asin(Math.sin(mcTrop * DEG2RAD) * Math.sin(eps));
    const adMc = Math.asin(Math.max(-0.999999, Math.min(0.999999, Math.tan(mcDec) * Math.tan(lat)))) * RAD2DEG;
    const dsa = 90 + adMc; // diurnal semi-arc of MC
    const solveEclFromObliqueAsc = (oaDeg: number): number => {
      const oa = oaDeg * DEG2RAD;
      return normalizeDeg(
        Math.atan2(Math.cos(oa), -(Math.sin(eps) * Math.tan(lat) + Math.cos(eps) * Math.sin(oa))) * RAD2DEG,
      );
    };
    cuspsTrop[0] = ascTrop;
    cuspsTrop[9] = mcTrop;
    cuspsTrop[6] = dscTrop;
    cuspsTrop[3] = icTrop;
    cuspsTrop[10] = solveEclFromObliqueAsc(normalizeDeg(ramcDeg + dsa / 3 - 90));
    cuspsTrop[11] = solveEclFromObliqueAsc(normalizeDeg(ramcDeg + (2 * dsa) / 3 - 90));
    cuspsTrop[1] = solveEclFromObliqueAsc(normalizeDeg(ramcDeg + dsa + (180 - dsa) / 3 - 90));
    cuspsTrop[2] = solveEclFromObliqueAsc(normalizeDeg(ramcDeg + dsa + (2 * (180 - dsa)) / 3 - 90));
    cuspsTrop[4] = normalizeDeg(cuspsTrop[10] + 180);
    cuspsTrop[5] = normalizeDeg(cuspsTrop[11] + 180);
    cuspsTrop[7] = normalizeDeg(cuspsTrop[1] + 180);
    cuspsTrop[8] = normalizeDeg(cuspsTrop[2] + 180);
  } else {
    // Placidus iterative semi-arc trisection
    const placidusCusp = (houseNumber: 11 | 12 | 2 | 3): number => {
      const isDiurnal = houseNumber === 11 || houseNumber === 12;
      const f = houseNumber === 11 || houseNumber === 3 ? 1 / 3 : 2 / 3;
      const offsetDeg = houseNumber === 11 ? 30 : houseNumber === 12 ? 60 : houseNumber === 2 ? 120 : 150;
      let ra = normalizeDeg(ramcDeg + offsetDeg);

      for (let iter = 0; iter < 15; iter += 1) {
        const raRad = ra * DEG2RAD;
        const decl = Math.atan(Math.sin(raRad) * Math.tan(eps));
        const tanProd = Math.tan(decl) * Math.tan(lat);
        if (Math.abs(tanProd) >= 0.999999) {
          // Fallback to Porphyry interpolation if polar singularity hit
          const q = isDiurnal ? normalizeDeg(ascTrop - mcTrop) : normalizeDeg(icTrop - ascTrop);
          return isDiurnal
            ? normalizeDeg(mcTrop + q * f)
            : normalizeDeg(ascTrop + q * (houseNumber === 2 ? 1 / 3 : 2 / 3));
        }
        const ad = Math.asin(tanProd) * RAD2DEG;
        const nextRa = isDiurnal
          ? normalizeDeg(ramcDeg + f * (90 + ad))
          : normalizeDeg(ramcDeg + 180 - (houseNumber === 2 ? 2 / 3 : 1 / 3) * (90 - ad));
        if (Math.abs(shortestSignedDelta(nextRa, ra)) < 1e-6) {
          ra = nextRa;
          break;
        }
        ra = nextRa;
      }

      const raRad = ra * DEG2RAD;
      return normalizeDeg(Math.atan2(Math.sin(raRad), Math.cos(raRad) * Math.cos(eps)) * RAD2DEG);
    };

    cuspsTrop[0] = ascTrop;
    cuspsTrop[3] = icTrop;
    cuspsTrop[6] = dscTrop;
    cuspsTrop[9] = mcTrop;
    cuspsTrop[10] = placidusCusp(11);
    cuspsTrop[11] = placidusCusp(12);
    cuspsTrop[1] = placidusCusp(2);
    cuspsTrop[2] = placidusCusp(3);
    cuspsTrop[4] = normalizeDeg(cuspsTrop[10] + 180);
    cuspsTrop[5] = normalizeDeg(cuspsTrop[11] + 180);
    cuspsTrop[7] = normalizeDeg(cuspsTrop[1] + 180);
    cuspsTrop[8] = normalizeDeg(cuspsTrop[2] + 180);
  }

  return {
    asc: normalizeDeg(ascTrop - ayanamsaDeg),
    mc: normalizeDeg(mcTrop - ayanamsaDeg),
    dsc: normalizeDeg(dscTrop - ayanamsaDeg),
    ic: normalizeDeg(icTrop - ayanamsaDeg),
    cusps: cuspsTrop.map((c) => normalizeDeg(c - ayanamsaDeg)),
  };
}

export function locateHouse(longitude: number, cusps: number[]): number {
  const lon = normalizeDeg(longitude);
  for (let i = 0; i < 12; i += 1) {
    const start = cusps[i];
    const end = cusps[(i + 1) % 12];
    const span = normalizeDeg(end - start);
    const offset = normalizeDeg(lon - start);
    if (offset < span || Math.abs(offset - span) < 1e-9 && i === 11) {
      return i + 1;
    }
  }
  return 1;
}

function getDignity(planetId: PlanetId, signIndex: number): DignityStatus {
  const dom = DOMICILE_SIGNS[planetId];
  if (dom?.includes(signIndex)) return "domicile";
  const ex = EXALTATION_SIGN[planetId];
  if (ex === signIndex) return "exaltation";
  if (dom?.some((s) => (s + 6) % 12 === signIndex)) return "detriment";
  if (ex !== undefined && (ex + 6) % 12 === signIndex) return "fall";
  return "peregrine";
}

function makeAngleSummary(longitude: number) {
  const lon = normalizeDeg(longitude);
  const signIndex = Math.floor(lon / 30) % 12;
  const sign = ZODIAC_SIGNS[signIndex];
  const degreeInSign = lon - signIndex * 30;
  const formattedDegree = formatDegMin(degreeInSign);
  return {
    longitude: lon,
    sign,
    degreeInSign,
    formattedDegree,
    fullPosition: `${sign.name} ${formattedDegree}`,
  };
}

function getOrbScale(preset: OrbPreset): number {
  if (preset === "tight") return 0.72;
  if (preset === "wide") return 1.25;
  return 1.0;
}

function computeAspectsBetween(
  pointsA: Array<{ id: ChartPointId; name: string; glyph: string; longitude: number; speed: number; isLuminary: boolean; isPoint: boolean }>,
  pointsB: Array<{ id: ChartPointId; name: string; glyph: string; longitude: number; speed: number; isLuminary: boolean; isPoint: boolean }>,
  sameSet: boolean,
  orbPreset: OrbPreset,
  includeMinor: boolean,
): AstroAspect[] {
  const scale = getOrbScale(orbPreset);
  const specs = includeMinor ? ASPECT_SPECS : ASPECT_SPECS.filter((s) => !s.minor);
  const results: AstroAspect[] = [];

  for (let i = 0; i < pointsA.length; i += 1) {
    const startJ = sameSet ? i + 1 : 0;
    for (let j = startJ; j < pointsB.length; j += 1) {
      const a = pointsA[i];
      const b = pointsB[j];
      // Avoid trivial North Node opposite South Node or ASC opposite DSC in same chart
      if (sameSet) {
        if ((a.id === "northNode" && b.id === "southNode") || (a.id === "southNode" && b.id === "northNode")) continue;
        if ((a.id === "asc" || a.id === "mc") && (b.id === "asc" || b.id === "mc")) continue;
      }
      const sep = angularSeparation(a.longitude, b.longitude);
      for (const spec of specs) {
        const lumBonus = (a.isLuminary || b.isLuminary) && !spec.minor ? 1.5 : 0;
        const pointPenalty = (a.isPoint || b.isPoint) ? 0.68 : 1;
        const maxOrb = (spec.baseOrb + lumBonus) * scale * pointPenalty;
        const orb = Math.abs(sep - spec.angle);
        if (orb <= maxOrb) {
          // Determine applying vs separating using 1-hour step forward
          let applying: boolean | null = null;
          if (a.speed !== 0 || b.speed !== 0) {
            const nextSep = angularSeparation(a.longitude + a.speed / 24, b.longitude + b.speed / 24);
            const nextOrb = Math.abs(nextSep - spec.angle);
            applying = nextOrb < orb;
          }
          results.push({
            id: `${a.id}-${spec.type}-${b.id}`,
            pointA: a.id,
            pointAName: a.name,
            pointAGlyph: a.glyph,
            pointB: b.id,
            pointBName: b.name,
            pointBGlyph: b.glyph,
            type: spec.type,
            name: spec.name,
            glyph: spec.glyph,
            exactAngle: spec.angle,
            actualAngle: Number(sep.toFixed(2)),
            orb: Number(orb.toFixed(2)),
            orbFormatted: formatDegMin(orb),
            nature: spec.nature,
            applying,
          });
          break;
        }
      }
    }
  }

  results.sort((x, y) => x.orb - y.orb);
  return results;
}

function detectPatterns(planets: PlanetPlacement[], aspects: AstroAspect[]): AspectPattern[] {
  const patterns: AspectPattern[] = [];
  const corePlanets = planets.filter((p) => p.category !== "point");
  const coreIds = new Set<ChartPointId>(corePlanets.map((p) => p.id));
  const nameOf = (id: ChartPointId) => planets.find((p) => p.id === id)?.name ?? id;

  // 1. Stelliums (3+ core planets in same sign or house)
  const bySign = new Map<number, PlanetPlacement[]>();
  const byHouse = new Map<number, PlanetPlacement[]>();
  for (const p of corePlanets) {
    bySign.set(p.signIndex, [...(bySign.get(p.signIndex) ?? []), p]);
    byHouse.set(p.house, [...(byHouse.get(p.house) ?? []), p]);
  }
  for (const [signIdx, list] of bySign.entries()) {
    if (list.length >= 3) {
      const sign = ZODIAC_SIGNS[signIdx];
      patterns.push({
        id: `stellium-sign-${sign.id}`,
        type: "stellium",
        name: `群星${sign.shortName}`,
        points: list.map((p) => p.name),
        summary: `${list.map((p) => p.name).join("、")}共 ${list.length} 颗行星聚于${sign.name}，形成鲜明的${sign.elementName}${sign.modalityName}能量重心。`,
      });
    }
  }
  for (const [house, list] of byHouse.entries()) {
    if (list.length >= 3) {
      patterns.push({
        id: `stellium-house-${house}`,
        type: "stellium",
        name: `群星落第 ${house} 宫`,
        points: list.map((p) => p.name),
        summary: `${list.map((p) => p.name).join("、")}齐聚第 ${house} 宫（${HOUSE_THEMES[house - 1].keyword}），是人生投入度最高的核心领域。`,
      });
    }
  }

  // Build aspect lookup between core planets
  const hasAspect = (a: ChartPointId, b: ChartPointId, type: AspectType) =>
    aspects.some(
      (asp) =>
        asp.type === type &&
        ((asp.pointA === a && asp.pointB === b) || (asp.pointA === b && asp.pointB === a)),
    );

  const ids = Array.from(coreIds);

  // 2. Grand Trines (3 mutually trining planets)
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      if (!hasAspect(ids[i], ids[j], "trine")) continue;
      for (let k = j + 1; k < ids.length; k += 1) {
        if (hasAspect(ids[i], ids[k], "trine") && hasAspect(ids[j], ids[k], "trine")) {
          const trio = [nameOf(ids[i]), nameOf(ids[j]), nameOf(ids[k])];
          const el = planets.find((p) => p.id === ids[i])?.sign.elementName ?? "";
          patterns.push({
            id: `gt-${ids[i]}-${ids[j]}-${ids[k]}`,
            type: "grand_trine",
            name: `${el}大三角`,
            points: trio,
            summary: `${trio.join("、")}彼此三合，构成顺畅自洽的天然天赋回路，但也需主动给自己设挑战以免停在舒适区。`,
          });
        }
      }
    }
  }

  // 3. T-Squares (A opp B, C sq A, C sq B)
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      if (!hasAspect(ids[i], ids[j], "opposition")) continue;
      for (let k = 0; k < ids.length; k += 1) {
        if (k === i || k === j) continue;
        if (hasAspect(ids[k], ids[i], "square") && hasAspect(ids[k], ids[j], "square")) {
          const apex = nameOf(ids[k]);
          const trio = [nameOf(ids[i]), nameOf(ids[j]), apex];
          patterns.push({
            id: `tsq-${ids[i]}-${ids[j]}-${ids[k]}`,
            type: "t_square",
            name: `T 三角（顶点：${apex}）`,
            points: trio,
            summary: `${nameOf(ids[i])}与${nameOf(ids[j])}对冲，张力集中释放到顶点${apex}——压力感强，同时也是极强的成就推进器。`,
          });
        }
      }
    }
  }

  return patterns.slice(0, 8);
}

function detectMutualReceptions(planets: PlanetPlacement[]): MutualReception[] {
  const classical = planets.filter((p) =>
    ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"].includes(p.id),
  );
  const found: MutualReception[] = [];
  for (let i = 0; i < classical.length; i += 1) {
    for (let j = i + 1; j < classical.length; j += 1) {
      const a = classical[i];
      const b = classical[j];
      const aRulesB = a.sign.traditionalRuler === b.id;
      const bRulesA = b.sign.traditionalRuler === a.id;
      if (aRulesB && bRulesA) {
        found.push({
          planetA: a.name,
          planetB: b.name,
          description: `${a.name}（${a.sign.shortName}）与${b.name}（${b.sign.shortName}）构成古典「入庙互容」，两星彼此照应借力，能缓冲落陷或刑冲阻力。`,
        });
      }
    }
  }
  return found;
}

export function calculateNatalChart(raw: AstroInput): NatalChart {
  const zodiac: ZodiacSystem = raw.zodiac ?? "tropical";
  const houseSystem: HouseSystem = raw.houseSystem ?? "placidus";
  const orbPreset: OrbPreset = raw.orbPreset ?? "standard";
  const includeMinorAspects = Boolean(raw.includeMinorAspects);
  const includeExtraPoints = raw.includeExtraPoints !== false;

  const utcDate = makeUtcDateFromLocal(raw);
  const at = Astronomy.MakeTime(utcDate);
  const atPrev = Astronomy.MakeTime(new Date(utcDate.getTime() - 6 * 3600 * 1000));
  const atNext = Astronomy.MakeTime(new Date(utcDate.getTime() + 6 * 3600 * 1000));

  const ayanamsa = zodiac === "sidereal" ? getLahiriAyanamsa(at) : 0;
  const tilt = Astronomy.e_tilt(at);
  const obliquity = tilt.tobl;
  const gmstHours = Astronomy.SiderealTime(at);
  const lstDeg = normalizeDeg(gmstHours * 15 + raw.lon);

  const anglesRaw = computeAnglesAndCusps(lstDeg, obliquity, raw.lat, houseSystem, ayanamsa);
  const angles = {
    asc: makeAngleSummary(anglesRaw.asc),
    mc: makeAngleSummary(anglesRaw.mc),
    dsc: makeAngleSummary(anglesRaw.dsc),
    ic: makeAngleSummary(anglesRaw.ic),
  };

  // Compute planetary coordinates
  const rawPlanets: Array<{
    meta: PlanetMeta;
    lon: number;
    lat: number;
    speed: number;
  }> = [];

  for (const meta of PLANET_META) {
    if (!includeExtraPoints && (meta.id === "chiron" || meta.id === "lilith" || meta.id === "fortune")) {
      continue;
    }
    if (meta.astroBody) {
      const pos = computeMajorPlanetEcliptic(meta.astroBody, at);
      const prev = computeMajorPlanetEcliptic(meta.astroBody, atPrev);
      const next = computeMajorPlanetEcliptic(meta.astroBody, atNext);
      const speed = shortestSignedDelta(next.lon, prev.lon) * 2; // 12h span * 2 = deg/day
      rawPlanets.push({
        meta,
        lon: normalizeDeg(pos.lon - ayanamsa),
        lat: pos.lat,
        speed,
      });
    } else if (meta.id === "northNode") {
      const lon = computeTrueNorthNode(at);
      const prev = computeTrueNorthNode(atPrev);
      const next = computeTrueNorthNode(atNext);
      rawPlanets.push({
        meta,
        lon: normalizeDeg(lon - ayanamsa),
        lat: 0,
        speed: shortestSignedDelta(next, prev) * 2,
      });
    } else if (meta.id === "southNode") {
      const nn = rawPlanets.find((p) => p.meta.id === "northNode")!;
      rawPlanets.push({
        meta,
        lon: normalizeDeg(nn.lon + 180),
        lat: 0,
        speed: nn.speed,
      });
    } else if (meta.id === "lilith") {
      const lon = computeMeanLilith(at);
      rawPlanets.push({
        meta,
        lon: normalizeDeg(lon - ayanamsa),
        lat: 0,
        speed: 0.1114,
      });
    } else if (meta.id === "chiron") {
      const pos = computeChironEcliptic(at);
      const prev = computeChironEcliptic(atPrev);
      const next = computeChironEcliptic(atNext);
      rawPlanets.push({
        meta,
        lon: normalizeDeg(pos.lon - ayanamsa),
        lat: pos.lat,
        speed: shortestSignedDelta(next.lon, prev.lon) * 2,
      });
    }
  }

  // Day/Night sect: Sun above horizon (houses 7..12) = Day chart
  const sunRaw = rawPlanets.find((p) => p.meta.id === "sun")!;
  const moonRaw = rawPlanets.find((p) => p.meta.id === "moon")!;
  const sunHouse = locateHouse(sunRaw.lon, anglesRaw.cusps);
  const sect: "day" | "night" = sunHouse >= 7 ? "day" : "night";

  // Add sect-aware Part of Fortune if enabled
  if (includeExtraPoints) {
    const fortuneLon = sect === "day"
      ? normalizeDeg(angles.asc.longitude + moonRaw.lon - sunRaw.lon)
      : normalizeDeg(angles.asc.longitude + sunRaw.lon - moonRaw.lon);
    rawPlanets.push({
      meta: PLANET_META_MAP.fortune,
      lon: fortuneLon,
      lat: 0,
      speed: 0,
    });
  }

  // Build House Cusps first (preliminary) so we know ruledHouses
  const cuspSigns = anglesRaw.cusps.map((lon) => ZODIAC_SIGNS[Math.floor(lon / 30) % 12]);

  const planets: PlanetPlacement[] = rawPlanets.map(({ meta, lon, lat, speed }) => {
    const signIndex = Math.floor(lon / 30) % 12;
    const sign = ZODIAC_SIGNS[signIndex];
    const degreeInSign = lon - signIndex * 30;
    const formattedDegree = formatDegMin(degreeInSign);
    const house = locateHouse(lon, anglesRaw.cusps);
    const dignity = meta.category === "point" ? "peregrine" : getDignity(meta.id, signIndex);
    const ruledHouses = cuspSigns
      .map((s, idx) => (s.modernRuler === meta.id || s.traditionalRuler === meta.id ? idx + 1 : 0))
      .filter((h) => h > 0);
    return {
      id: meta.id,
      name: meta.name,
      glyph: meta.glyph,
      category: meta.category,
      longitude: Number(lon.toFixed(4)),
      latitude: Number(lat.toFixed(4)),
      speed: Number(speed.toFixed(4)),
      retrograde: meta.id !== "sun" && meta.id !== "moon" && meta.id !== "fortune" && meta.id !== "lilith" && speed < 0,
      signIndex,
      sign,
      degreeInSign: Number(degreeInSign.toFixed(4)),
      formattedDegree,
      fullPosition: `${sign.name} ${formattedDegree}`,
      house,
      dignity,
      dignityLabel: meta.category === "point" ? "—" : DIGNITY_LABELS[dignity],
      ruledHouses,
    };
  });

  const planetById = Object.fromEntries(planets.map((p) => [p.id, p])) as Record<PlanetId, PlanetPlacement>;

  const houses: HouseCusp[] = anglesRaw.cusps.map((lon, idx) => {
    const signIndex = Math.floor(lon / 30) % 12;
    const sign = ZODIAC_SIGNS[signIndex];
    const degreeInSign = lon - signIndex * 30;
    const rulerId = sign.modernRuler;
    const rulerPlanet = planetById[rulerId] ?? planetById[sign.traditionalRuler];
    return {
      house: idx + 1,
      longitude: Number(lon.toFixed(4)),
      signIndex,
      sign,
      degreeInSign: Number(degreeInSign.toFixed(4)),
      formattedDegree: formatDegMin(degreeInSign),
      rulerId,
      rulerName: rulerPlanet.name,
      rulerHouse: rulerPlanet.house,
      planetsInHouse: planets.filter((p) => p.house === idx + 1).map((p) => p.id),
    };
  });

  // Compute aspects among planets + ASC + MC
  const aspectPoints = [
    ...planets.filter((p) => p.id !== "southNode").map((p) => ({
      id: p.id as ChartPointId,
      name: p.name,
      glyph: p.glyph,
      longitude: p.longitude,
      speed: p.speed,
      isLuminary: p.id === "sun" || p.id === "moon",
      isPoint: p.category === "point",
    })),
    { id: "asc" as ChartPointId, name: "上升 ASC", glyph: "AC", longitude: angles.asc.longitude, speed: 0, isLuminary: true, isPoint: false },
    { id: "mc" as ChartPointId, name: "中天 MC", glyph: "MC", longitude: angles.mc.longitude, speed: 0, isLuminary: true, isPoint: false },
  ];

  const aspects = computeAspectsBetween(aspectPoints, aspectPoints, true, orbPreset, includeMinorAspects);
  const patterns = detectPatterns(planets, aspects);
  const receptions = detectMutualReceptions(planets);

  // Element / Modality / Hemisphere statistics (10 core planets + ASC)
  const core10 = planets.filter((p) => p.category !== "point");
  const elBuckets: Record<ElementKey, string[]> = { fire: [], earth: [], air: [], water: [] };
  const modBuckets: Record<ModalityKey, string[]> = { cardinal: [], fixed: [], mutable: [] };
  for (const p of core10) {
    elBuckets[p.sign.element].push(p.name);
    modBuckets[p.sign.modality].push(p.name);
  }
  const totalCore = core10.length || 1;
  const elements = {
    fire: { label: "火象", count: elBuckets.fire.length, percent: Math.round((elBuckets.fire.length / totalCore) * 100), planets: elBuckets.fire },
    earth: { label: "土象", count: elBuckets.earth.length, percent: Math.round((elBuckets.earth.length / totalCore) * 100), planets: elBuckets.earth },
    air: { label: "风象", count: elBuckets.air.length, percent: Math.round((elBuckets.air.length / totalCore) * 100), planets: elBuckets.air },
    water: { label: "水象", count: elBuckets.water.length, percent: Math.round((elBuckets.water.length / totalCore) * 100), planets: elBuckets.water },
  };
  const modalities = {
    cardinal: { label: "开创", count: modBuckets.cardinal.length, percent: Math.round((modBuckets.cardinal.length / totalCore) * 100), planets: modBuckets.cardinal },
    fixed: { label: "固定", count: modBuckets.fixed.length, percent: Math.round((modBuckets.fixed.length / totalCore) * 100), planets: modBuckets.fixed },
    mutable: { label: "变动", count: modBuckets.mutable.length, percent: Math.round((modBuckets.mutable.length / totalCore) * 100), planets: modBuckets.mutable },
  };

  const hemispheres = {
    north: core10.filter((p) => p.house >= 1 && p.house <= 6).length,
    south: core10.filter((p) => p.house >= 7 && p.house <= 12).length,
    east: core10.filter((p) => [10, 11, 12, 1, 2, 3].includes(p.house)).length,
    west: core10.filter((p) => p.house >= 4 && p.house <= 9).length,
  };

  const localLabel = `${raw.year}-${String(raw.month).padStart(2, "0")}-${String(raw.day).padStart(2, "0")} ${String(raw.hour).padStart(2, "0")}:${String(raw.minute).padStart(2, "0")}`;

  return {
    input: {
      name: raw.name?.trim() || "本命星盘",
      placeName: raw.placeName?.trim() || "北京",
      year: raw.year,
      month: raw.month,
      day: raw.day,
      hour: raw.hour,
      minute: raw.minute,
      tzOffset: raw.tzOffset,
      lat: raw.lat,
      lon: raw.lon,
      zodiac,
      houseSystem,
      orbPreset,
      includeMinorAspects,
      includeExtraPoints,
    },
    utcIso: utcDate.toISOString(),
    localLabel,
    ayanamsa: Number(ayanamsa.toFixed(4)),
    obliquity: Number(obliquity.toFixed(4)),
    lstDeg: Number(lstDeg.toFixed(4)),
    sect,
    sectLabel: sect === "day" ? "日生盘（太阳在地平线上）" : "夜生盘（太阳在地平线下）",
    houseSystemName: HOUSE_SYSTEM_LABELS[houseSystem],
    zodiacName: zodiac === "tropical" ? "回归黄道 (Tropical)" : "恒星黄道 · 拉希里 (Sidereal)",
    angles,
    chartRuler: {
      traditional: planetById[angles.asc.sign.traditionalRuler],
      modern: planetById[angles.asc.sign.modernRuler],
    },
    planets,
    houses,
    aspects,
    patterns,
    receptions,
    balance: { elements, modalities, hemispheres },
  };
}

function toBiWheelPoints(chart: NatalChart, includeAngles: boolean) {
  const pts = chart.planets
    .filter((p) => p.category !== "point" || p.id === "northNode" || p.id === "chiron")
    .map((p) => ({
      id: p.id as ChartPointId,
      name: p.name,
      glyph: p.glyph,
      longitude: p.longitude,
      speed: p.speed,
      isLuminary: p.id === "sun" || p.id === "moon",
      isPoint: p.category === "point",
    }));
  if (includeAngles) {
    pts.push(
      { id: "asc", name: "上升 ASC", glyph: "AC", longitude: chart.angles.asc.longitude, speed: 0, isLuminary: true, isPoint: false },
      { id: "mc", name: "中天 MC", glyph: "MC", longitude: chart.angles.mc.longitude, speed: 0, isLuminary: true, isPoint: false },
    );
  }
  return pts;
}

export function calculateTransitChart(
  natal: NatalChart,
  transitDate: { year: number; month: number; day: number; hour: number; minute: number; tzOffset?: number },
): TransitResult {
  const transit = calculateNatalChart({
    name: "当前行运",
    year: transitDate.year,
    month: transitDate.month,
    day: transitDate.day,
    hour: transitDate.hour,
    minute: transitDate.minute,
    tzOffset: transitDate.tzOffset ?? natal.input.tzOffset,
    lat: natal.input.lat,
    lon: natal.input.lon,
    placeName: natal.input.placeName,
    zodiac: natal.input.zodiac,
    houseSystem: natal.input.houseSystem,
    orbPreset: "tight",
    includeMinorAspects: false,
    includeExtraPoints: true,
  });

  const outerPts = toBiWheelPoints(transit, false);
  const innerPts = toBiWheelPoints(natal, true);
  // Tighter orb for transits (max ~3° for outer, ~4° for personal)
  const rawAspects = computeAspectsBetween(outerPts, innerPts, false, "tight", false).filter((a) => a.orb <= 3.5);

  const crossAspects: BiWheelAspect[] = rawAspects.map((a) => ({
    ...a,
    outerRingLabel: "行运",
    innerRingLabel: "本命",
  }));

  const cusps = natal.houses.map((h) => h.longitude);
  const transitInNatalHouses = transit.planets
    .filter((p) => p.category !== "point")
    .map((p) => ({
      planetId: p.id,
      planetName: p.name,
      glyph: p.glyph,
      signName: p.sign.name,
      formattedDegree: p.formattedDegree,
      natalHouse: locateHouse(p.longitude, cusps),
      retrograde: p.retrograde,
    }));

  return {
    natal,
    transit,
    transitDateLabel: transit.localLabel,
    crossAspects,
    transitInNatalHouses,
  };
}

/**
 * Scan the next `days` (default 90) for exact major transit hits from slow & key planets
 * (Jupiter, Saturn, Uranus, Neptune, Pluto, Mars, Venus) to natal personal points + angles.
 */
export function calculateTransitTimeline(natal: NatalChart, startDate = new Date(), days = 90): TransitEvent[] {
  const trackedTransits: Array<{ id: PlanetId; body: Astronomy.Body; name: string; glyph: string; significance: "high" | "medium" }> = [
    { id: "jupiter", body: Astronomy.Body.Jupiter, name: "木星", glyph: "♃", significance: "high" },
    { id: "saturn", body: Astronomy.Body.Saturn, name: "土星", glyph: "♄", significance: "high" },
    { id: "uranus", body: Astronomy.Body.Uranus, name: "天王星", glyph: "♅", significance: "high" },
    { id: "neptune", body: Astronomy.Body.Neptune, name: "海王星", glyph: "♆", significance: "high" },
    { id: "pluto", body: Astronomy.Body.Pluto, name: "冥王星", glyph: "♇", significance: "high" },
    { id: "mars", body: Astronomy.Body.Mars, name: "火星", glyph: "♂", significance: "medium" },
    { id: "venus", body: Astronomy.Body.Venus, name: "金星", glyph: "♀", significance: "medium" },
  ];

  const targets = [
    ...natal.planets
      .filter((p) => ["sun", "moon", "mercury", "venus", "mars"].includes(p.id))
      .map((p) => ({ id: p.id, name: p.name, glyph: p.glyph, lon: p.longitude })),
    { id: "asc", name: "上升 ASC", glyph: "AC", lon: natal.angles.asc.longitude },
    { id: "mc", name: "中天 MC", glyph: "MC", lon: natal.angles.mc.longitude },
  ];

  const majorSpecs = ASPECT_SPECS.filter((s) => !s.minor);
  const events: TransitEvent[] = [];
  const startUtc = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate(), 4, 0, 0));

  // Fast two-stage sampling: coarse stride (3 days for outer planets, 1 day for Mars/Venus)
  // with 1-day exact refinement only around candidate windows — cuts ephemeris calls by ~60%.
  const evalLon = (body: Astronomy.Body, dayIndex: number): number => {
    const dt = new Date(startUtc.getTime() + dayIndex * 86400000);
    const at = Astronomy.MakeTime(dt);
    const ayan = natal.input.zodiac === "sidereal" ? getLahiriAyanamsa(at) : 0;
    return normalizeDeg(computeMajorPlanetEcliptic(body, at).lon - ayan);
  };

  const dateAt = (dayIndex: number) =>
    new Date(startUtc.getTime() + dayIndex * 86400000).toISOString().slice(0, 10);

  for (const tr of trackedTransits) {
    const stride = tr.significance === "high" ? 3 : 2;
    const coarseDays: number[] = [];
    const coarseLons: number[] = [];
    for (let d = 0; d <= days; d += stride) {
      coarseDays.push(d);
      coarseLons.push(evalLon(tr.body, d));
    }
    if (coarseDays[coarseDays.length - 1] !== days) {
      coarseDays.push(days);
      coarseLons.push(evalLon(tr.body, days));
    }

    const fineCache = new Map<number, number>();
    coarseDays.forEach((d, idx) => fineCache.set(d, coarseLons[idx]));
    const getFineLon = (d: number) => {
      const hit = fineCache.get(d);
      if (hit !== undefined) return hit;
      const v = evalLon(tr.body, d);
      fineCache.set(d, v);
      return v;
    };

    for (const target of targets) {
      for (const spec of majorSpecs) {
        const coarseThreshold = tr.significance === "high" ? 3.2 : 4.2;
        const hitDays = new Set<number>();
        for (let ci = 0; ci < coarseDays.length; ci += 1) {
          const orbCoarse = Math.abs(angularSeparation(coarseLons[ci], target.lon) - spec.angle);
          if (orbCoarse > coarseThreshold) continue;
          const center = coarseDays[ci];
          const lo = Math.max(1, center - stride);
          const hi = Math.min(days - 1, center + stride);
          for (let d = lo; d <= hi; d += 1) {
            if (hitDays.has(d)) continue;
            const prevOrb = Math.abs(angularSeparation(getFineLon(d - 1), target.lon) - spec.angle);
            const currOrb = Math.abs(angularSeparation(getFineLon(d), target.lon) - spec.angle);
            const nextOrb = Math.abs(angularSeparation(getFineLon(d + 1), target.lon) - spec.angle);
            const threshold = tr.significance === "high" ? 0.65 : 0.9;
            if (currOrb <= prevOrb && currOrb <= nextOrb && currOrb <= threshold) {
              hitDays.add(d);
              const note =
                spec.nature === "major_harmony"
                  ? `行运${tr.name}${spec.name}本命${target.name}，阻力较低，适合顺势推进相关事务。`
                  : spec.nature === "major_tension"
                    ? `行运${tr.name}${spec.name}本命${target.name}，议题容易被推到台前，适合调整节奏与边界。`
                    : `行运${tr.name}精准合相本命${target.name}，开启新一轮重要周期与关注焦点。`;
              events.push({
                date: dateAt(d),
                transitPlanet: tr.name,
                transitGlyph: tr.glyph,
                aspectName: spec.name,
                aspectGlyph: spec.glyph,
                aspectType: spec.type,
                natalTarget: target.name,
                natalGlyph: target.glyph,
                orb: Number(currOrb.toFixed(2)),
                significance: tr.significance,
                note,
              });
            }
          }
        }
      }
    }
  }

  events.sort((a, b) => a.date.localeCompare(b.date) || a.orb - b.orb);
  return events.slice(0, 28);
}

export function calculateAstroSynastry(personA: NatalChart, personB: NatalChart): AstroSynastryResult {
  const ptsA = toBiWheelPoints(personA, true);
  const ptsB = toBiWheelPoints(personB, true);
  const rawAspects = computeAspectsBetween(ptsB, ptsA, false, "standard", false).filter((a) => a.orb <= 6);

  const crossAspects: BiWheelAspect[] = rawAspects.map((a) => ({
    ...a,
    outerRingLabel: personB.input.name || "乙方",
    innerRingLabel: personA.input.name || "甲方",
  }));

  const cuspsA = personA.houses.map((h) => h.longitude);
  const cuspsB = personB.houses.map((h) => h.longitude);

  const bInAHouses = personB.planets
    .filter((p) => p.category !== "point")
    .map((p) => ({
      planetName: p.name,
      glyph: p.glyph,
      signName: p.sign.shortName,
      house: locateHouse(p.longitude, cuspsA),
    }));

  const aInBHouses = personA.planets
    .filter((p) => p.category !== "point")
    .map((p) => ({
      planetName: p.name,
      glyph: p.glyph,
      signName: p.sign.shortName,
      house: locateHouse(p.longitude, cuspsB),
    }));

  const highlights: string[] = [];
  const personalSet = new Set(["sun", "moon", "venus", "mars", "mercury", "asc", "mc"]);
  const keyCross = crossAspects.filter((a) => personalSet.has(a.pointA) && personalSet.has(a.pointB)).slice(0, 5);
  for (const asp of keyCross) {
    highlights.push(
      `${asp.outerRingLabel}${asp.pointAName}${asp.glyph}${asp.name}${asp.innerRingLabel}${asp.pointBName}（容许度 ${asp.orbFormatted}）`,
    );
  }
  const seventhHouseGuests = bInAHouses.filter((x) => x.house === 7 || x.house === 5 || x.house === 1);
  if (seventhHouseGuests.length > 0) {
    highlights.push(
      `${personB.input.name || "乙方"}的${seventhHouseGuests.slice(0, 3).map((x) => x.planetName).join("、")}落入${personA.input.name || "甲方"}的 1 / 5 / 7 宫关系轴线，互动存在感鲜明。`,
    );
  }

  return {
    personA,
    personB,
    crossAspects: crossAspects.slice(0, 48),
    bInAHouses,
    aInBHouses,
    highlights: highlights.slice(0, 6),
  };
}

/**
 * Serialize chart cleanly for built-in Zhiwei AI 问盘 or external AI Prompt copy.
 */
export function serializeAstroForChat(
  natal: NatalChart,
  options?: {
    mode?: "natal" | "transit" | "synastry" | "classical";
    transit?: TransitResult | null;
    synastry?: AstroSynastryResult | null;
  },
) {
  const mode = options?.mode ?? "natal";
  const base = {
    mode: mode === "synastry" ? "星盘合盘" : mode === "transit" ? "星盘行运" : "西方星盘",
    name: natal.input.name,
    localTime: `${natal.localLabel} (UTC${natal.input.tzOffset >= 0 ? "+" : ""}${natal.input.tzOffset})`,
    place: `${natal.input.placeName} (${natal.input.lon.toFixed(2)}°E, ${natal.input.lat.toFixed(2)}°N)`,
    zodiac: natal.zodiacName,
    houseSystem: natal.houseSystemName,
    sect: natal.sectLabel,
    angles: {
      ASC: natal.angles.asc.fullPosition,
      MC: natal.angles.mc.fullPosition,
      DSC: natal.angles.dsc.fullPosition,
      IC: natal.angles.ic.fullPosition,
    },
    chartRuler: `古典命主 ${natal.chartRuler.traditional.name}（${natal.chartRuler.traditional.fullPosition}，第${natal.chartRuler.traditional.house}宫）；现代命主 ${natal.chartRuler.modern.name}（${natal.chartRuler.modern.fullPosition}，第${natal.chartRuler.modern.house}宫）`,
    planets: natal.planets.map((p) => ({
      name: p.name,
      position: p.fullPosition,
      house: `第${p.house}宫`,
      retrograde: p.retrograde,
      dignity: p.dignityLabel,
      rulesHouses: p.ruledHouses,
    })),
    houses: natal.houses.map((h) => ({
      house: `第${h.house}宫`,
      cusp: `${h.sign.name} ${h.formattedDegree}`,
      ruler: `${h.rulerName}飞第${h.rulerHouse}宫`,
    })),
    keyAspects: natal.aspects.slice(0, 20).map((a) =>
      `${a.pointAName} ${a.name} ${a.pointBName} (容许度 ${a.orbFormatted}${a.applying === true ? " 入相" : a.applying === false ? " 出相" : ""})`,
    ),
    patterns: natal.patterns.map((p) => `${p.name}：${p.points.join("、")}`),
    receptions: natal.receptions.map((r) => r.description),
    balance: {
      elements: Object.values(natal.balance.elements).map((e) => `${e.label}${e.count}星(${e.percent}%)`).join("、"),
      modalities: Object.values(natal.balance.modalities).map((m) => `${m.label}${m.count}星(${m.percent}%)`).join("、"),
    },
  };

  if (mode === "transit" && options?.transit) {
    return {
      ...base,
      transitDate: options.transit.transitDateLabel,
      transitCrossAspects: options.transit.crossAspects.slice(0, 18).map((a) =>
        `行运${a.pointAName} ${a.name} 本命${a.pointBName} (容许度 ${a.orbFormatted})`,
      ),
      transitHouses: options.transit.transitInNatalHouses.map((t) =>
        `行运${t.planetName}(${t.signName}${t.retrograde ? "逆" : ""}) 过境本命第${t.natalHouse}宫`,
      ),
    };
  }

  if (mode === "synastry" && options?.synastry) {
    return {
      ...base,
      partner: {
        name: options.synastry.personB.input.name,
        localTime: options.synastry.personB.localLabel,
        angles: {
          ASC: options.synastry.personB.angles.asc.fullPosition,
          MC: options.synastry.personB.angles.mc.fullPosition,
        },
        planets: options.synastry.personB.planets.slice(0, 10).map((p) => `${p.name} ${p.fullPosition} 第${p.house}宫`),
      },
      synastryAspects: options.synastry.crossAspects.slice(0, 22).map((a) =>
        `${a.outerRingLabel}${a.pointAName} ${a.name} ${a.innerRingLabel}${a.pointBName} (容许度 ${a.orbFormatted})`,
      ),
      bInAHouses: options.synastry.bInAHouses.map((x) => `${options.synastry!.personB.input.name}${x.planetName}落入${natal.input.name}第${x.house}宫`),
    };
  }

  return base;
}

export function buildAstroMarkdown(
  natal: NatalChart,
  mode: "natal" | "transit" | "synastry" | "classical" = "natal",
  transit?: TransitResult | null,
  synastry?: AstroSynastryResult | null,
): string {
  const lines: string[] = [
    `# ${natal.input.name} · 西方星盘数据（知微本地排盘）`,
    "",
    `- 出生时间：${natal.localLabel} (UTC${natal.input.tzOffset >= 0 ? "+" : ""}${natal.input.tzOffset})`,
    `- 出生地点：${natal.input.placeName}（东经 ${natal.input.lon.toFixed(2)}° / 北纬 ${natal.input.lat.toFixed(2)}°）`,
    `- 盘面口径：${natal.zodiacName} · ${natal.houseSystemName} · ${natal.sectLabel}`,
    `- 四轴：上升 ${natal.angles.asc.fullPosition}｜中天 ${natal.angles.mc.fullPosition}｜下降 ${natal.angles.dsc.fullPosition}｜天底 ${natal.angles.ic.fullPosition}`,
    `- 命主星：古典 ${natal.chartRuler.traditional.name}（第${natal.chartRuler.traditional.house}宫）｜现代 ${natal.chartRuler.modern.name}（第${natal.chartRuler.modern.house}宫）`,
    "",
    "## 行星与虚点落点",
    "| 星体 | 星座度数 | 落宫 | 逆行 | 庙旺状态 | 掌管宫位 |",
    "| --- | --- | --- | --- | --- | --- |",
    ...natal.planets.map(
      (p) =>
        `| ${p.glyph} ${p.name} | ${p.fullPosition} | 第${p.house}宫 | ${p.retrograde ? "R 逆行" : "顺行"} | ${p.dignityLabel} | ${p.ruledHouses.length ? p.ruledHouses.map((h) => `${h}宫`).join("、") : "—"} |`,
    ),
    "",
    "## 十二宫宫头与飞宫",
    ...natal.houses.map((h) => `- 第 ${h.house} 宫：${h.sign.name} ${h.formattedDegree}（宫主星 ${h.rulerName} 飞入第 ${h.rulerHouse} 宫）`),
    "",
    "## 核心相位（按容许度由紧至松）",
    ...natal.aspects.slice(0, 24).map(
      (a) => `- ${a.pointAGlyph}${a.pointAName} ${a.glyph}${a.name} ${a.pointBGlyph}${a.pointBName}（容许度 ${a.orbFormatted}）`,
    ),
  ];

  if (natal.patterns.length) {
    lines.push("", "## 检出相位格局与群星", ...natal.patterns.map((p) => `- **${p.name}**：${p.summary}`));
  }
  if (natal.receptions.length) {
    lines.push("", "## 古典互容", ...natal.receptions.map((r) => `- ${r.description}`));
  }

  if (mode === "transit" && transit) {
    lines.push(
      "",
      `## 当前行运交叉相位（${transit.transitDateLabel}）`,
      ...transit.crossAspects.slice(0, 20).map((a) => `- 行运${a.pointAName} ${a.glyph}${a.name} 本命${a.pointBName}（容许度 ${a.orbFormatted}）`),
    );
  }
  if (mode === "synastry" && synastry) {
    lines.push(
      "",
      `## 双人比较盘交叉相位（${synastry.personA.input.name} × ${synastry.personB.input.name}）`,
      ...synastry.crossAspects.slice(0, 24).map((a) => `- ${a.outerRingLabel}${a.pointAName} ${a.glyph}${a.name} ${a.innerRingLabel}${a.pointBName}（容许度 ${a.orbFormatted}）`),
    );
  }

  return lines.join("\n");
}

export function buildAiPromptPackage(
  natal: NatalChart,
  mode: "natal" | "transit" | "synastry" | "classical" = "natal",
  transit?: TransitResult | null,
  synastry?: AstroSynastryResult | null,
): string {
  const instructions: Record<typeof mode, string> = {
    natal: "请作为资深心理与古典结合的占星师，依据以下完整本命星盘数据，按「1. 太阳·月亮·上升三大支柱」「2. 命主星飞宫与核心人生主轴」「3. 最紧相位与群星格局」「4. 事业/关系/财务现实建议」展开具体、不空泛的中文解读。",
    transit: "请作为专业流年行运占星师，结合本命底座与当前行运过境宫位、紧密交叉相位，说明当下 1–3 个月的重点议题、机会窗口与需要收敛的盲区。",
    synastry: "请作为双人合盘占星师，依据下方双方本命盘与比较盘交叉相位、宫位落入，分析两人之间的吸引力来源、沟通默契、容易拉扯的议题与实用相处建议。",
    classical: "请侧重古典希腊/中世纪占星方法（昼夜得时 Sect、入庙入旺与落陷、互容接纳、宫主星飞宫与福点），给出结构严谨的古典本命论断。",
  };
  return `${instructions[mode]}\n\n${buildAstroMarkdown(natal, mode, transit, synastry)}`;
}

// Privacy-friendly URL fragment codec (zero server upload)
function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  const b64 = typeof btoa === "function" ? btoa(bin) : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): string | null {
  try {
    const padded = token.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((token.length + 3) % 4);
    const bin = typeof atob === "function" ? atob(padded) : Buffer.from(padded, "base64").toString("binary");
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodeAstroShare(input: AstroInput): string {
  const payload = {
    v: 1,
    n: (input.name ?? "").slice(0, 24),
    y: input.year,
    m: input.month,
    d: input.day,
    h: input.hour,
    mi: input.minute,
    tz: input.tzOffset,
    la: Number(input.lat.toFixed(4)),
    lo: Number(input.lon.toFixed(4)),
    p: (input.placeName ?? "").slice(0, 24),
    z: input.zodiac ?? "tropical",
    hs: input.houseSystem ?? "placidus",
    ob: input.orbPreset ?? "standard",
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeAstroShare(token: string): AstroInput | null {
  const raw = fromBase64Url(token.trim());
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Record<string, unknown>;
    if (p.v !== 1) return null;
    const year = Number(p.y);
    const month = Number(p.m);
    const day = Number(p.d);
    const hour = Number(p.h);
    const minute = Number(p.mi);
    const tzOffset = Number(p.tz);
    const lat = Number(p.la);
    const lon = Number(p.lo);
    if (
      !Number.isInteger(year) || year < 1900 || year > 2100 ||
      !Number.isInteger(month) || month < 1 || month > 12 ||
      !Number.isInteger(day) || day < 1 || day > 31 ||
      !Number.isInteger(hour) || hour < 0 || hour > 23 ||
      !Number.isInteger(minute) || minute < 0 || minute > 59 ||
      !Number.isFinite(tzOffset) || tzOffset < -12 || tzOffset > 14 ||
      !Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lon) || lon < -180 || lon > 180
    ) {
      return null;
    }
    return {
      name: typeof p.n === "string" ? p.n : "",
      year,
      month,
      day,
      hour,
      minute,
      tzOffset,
      lat,
      lon,
      placeName: typeof p.p === "string" ? p.p : "",
      zodiac: p.z === "sidereal" ? "sidereal" : "tropical",
      houseSystem:
        p.hs === "whole_sign" || p.hs === "equal" || p.hs === "porphyry" || p.hs === "koch"
          ? p.hs
          : "placidus",
      orbPreset: p.ob === "tight" || p.ob === "wide" ? p.ob : "standard",
    };
  } catch {
    return null;
  }
}
