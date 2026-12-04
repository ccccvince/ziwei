export type SolarDateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

export type TrueSolarTime = SolarDateParts & {
  offsetMinutes: number;
  longitudeOffsetMinutes: number;
  equationOfTimeMinutes: number;
};

const STANDARD_MERIDIAN = 120;

function assertLongitude(value: string | number) {
  const longitude = Number(value);
  if (!Number.isFinite(longitude) || longitude < 73 || longitude > 135) {
    throw new Error("经度请填写 73–135（东经）");
  }
  return longitude;
}

function dayOfYear(year: number, month: number, day: number) {
  const start = Date.UTC(year, 0, 1);
  const current = Date.UTC(year, month - 1, day);
  return Math.floor((current - start) / 86400000) + 1;
}

/**
 * NOAA 的均时差近似式，误差通常小于一分钟，足够用于时辰边界校核。
 * 结果为真太阳时相对地方平太阳时需要增加的分钟数。
 */
export function equationOfTimeMinutes(year: number, month: number, day: number) {
  const angle = (2 * Math.PI / 364) * (dayOfYear(year, month, day) - 81);
  return 9.87 * Math.sin(2 * angle) - 7.53 * Math.cos(angle) - 1.5 * Math.sin(angle);
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function formatSolarDate(parts: SolarDateParts) {
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)} ${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function formatSolarDateOnly(parts: SolarDateParts) {
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function calculateTrueSolarTime(parts: SolarDateParts, value: string | number): TrueSolarTime {
  const longitude = assertLongitude(value);
  const longitudeOffsetMinutes = (longitude - STANDARD_MERIDIAN) * 4;
  const equation = equationOfTimeMinutes(parts.year, parts.month, parts.day);
  const offsetMinutes = Math.round(longitudeOffsetMinutes + equation);
  const timestamp = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) + offsetMinutes * 60000;
  const corrected = new Date(timestamp);

  return {
    year: corrected.getUTCFullYear(),
    month: corrected.getUTCMonth() + 1,
    day: corrected.getUTCDate(),
    hour: corrected.getUTCHours(),
    minute: corrected.getUTCMinutes(),
    offsetMinutes,
    longitudeOffsetMinutes,
    equationOfTimeMinutes: equation,
  };
}

export function formatSignedMinutes(value: number) {
  return `${value >= 0 ? "+" : "−"}${Math.abs(value)}分钟`;
}

export function trueSolarDescription(time: TrueSolarTime, longitude: string | number) {
  return `真太阳时 ${formatSolarDate(time)} · 东经${Number(longitude).toFixed(2)}° · 校正${formatSignedMinutes(time.offsetMinutes)}`;
}

