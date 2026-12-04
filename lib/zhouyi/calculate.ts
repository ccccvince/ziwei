import hexagramData from "./hexagrams.generated.json" with { type: "json" };

export type CoinSide = "正" | "背";
export type ZhouyiLineValue = 6 | 7 | 8 | 9;
export type ZhouyiMethod = "铜钱起卦" | "手动录入";

export type HexagramReference = {
  number: number;
  name: string;
  fullName: string;
  upper: string;
  lower: string;
  judgment: string;
  lineTexts: string[];
  specialLine: string;
  image: string;
  story: string;
  scene: string;
  lesson: string;
  overview: string;
  imageExplanation: string[];
};

export type ZhouyiCastLine = {
  position: number;
  value: ZhouyiLineValue;
  name: "老阴" | "少阳" | "少阴" | "老阳";
  yinYang: "阴" | "阳";
  changing: boolean;
  coins?: CoinSide[];
};

export type ZhouyiResult = {
  mode: "周易起卦";
  method: ZhouyiMethod;
  question: string;
  lines: ZhouyiCastLine[];
  primary: HexagramReference;
  changed: HexagramReference | null;
  movingLines: number[];
  readingRule: string;
};

const TRIGRAMS: Record<string, string> = {
  "111": "乾",
  "000": "坤",
  "100": "震",
  "010": "坎",
  "001": "艮",
  "011": "巽",
  "101": "离",
  "110": "兑",
};

const LINE_NAMES: Record<ZhouyiLineValue, ZhouyiCastLine["name"]> = {
  6: "老阴",
  7: "少阳",
  8: "少阴",
  9: "老阳",
};

const references = hexagramData as HexagramReference[];
export const ZHOUYI_HEXAGRAMS = references;

function assertLineValues(values: number[]): asserts values is ZhouyiLineValue[] {
  if (values.length !== 6 || values.some((value) => ![6, 7, 8, 9].includes(value))) {
    throw new Error("六爻必须从初爻到上爻填写，并使用 6、7、8、9");
  }
}

function hexagramFromBits(bits: Array<"0" | "1">) {
  const lower = TRIGRAMS[bits.slice(0, 3).join("")];
  const upper = TRIGRAMS[bits.slice(3, 6).join("")];
  const found = references.find((item) => item.upper === upper && item.lower === lower);
  if (!found) throw new Error(`没有找到${upper}上${lower}下对应的卦`);
  return found;
}

function hexagramFor(values: ZhouyiLineValue[]) {
  const bits = values.map((value) => (value === 7 || value === 9 ? "1" : "0")) as Array<"0" | "1">;
  return hexagramFromBits(bits);
}

export function deriveRelatedHexagrams(values: ZhouyiLineValue[]) {
  assertLineValues(values);
  const bits = values.map((value) => (value === 7 || value === 9 ? "1" : "0")) as Array<"0" | "1">;
  const mutual = hexagramFromBits([bits[1], bits[2], bits[3], bits[2], bits[3], bits[4]]);
  const opposite = hexagramFromBits(bits.map((b) => (b === "1" ? "0" : "1")) as Array<"0" | "1">);
  const reversed = hexagramFromBits([...bits].reverse() as Array<"0" | "1">);
  return {
    mutual: { number: mutual.number, name: mutual.name, fullName: mutual.fullName, upper: mutual.upper, lower: mutual.lower },
    opposite: { number: opposite.number, name: opposite.name, fullName: opposite.fullName, upper: opposite.upper, lower: opposite.lower },
    reversed: { number: reversed.number, name: reversed.name, fullName: reversed.fullName, upper: reversed.upper, lower: reversed.lower },
  };
}

export function buildZhouyiFocusSummary(result: ZhouyiResult) {
  const count = result.movingLines.length;
  const focusTexts: Array<{ source: string; label: string; text: string }> = [];
  if (count === 0) {
    focusTexts.push({ source: "本卦卦辞", label: result.primary.fullName, text: result.primary.judgment });
  } else if (count === 1) {
    const pos = result.movingLines[0];
    focusTexts.push({ source: "本卦动爻", label: `第${pos}爻`, text: result.primary.lineTexts[pos - 1] ?? "" });
  } else if (count === 2) {
    const [first, second] = result.movingLines;
    focusTexts.push({ source: "本卦动爻（主断上爻）", label: `第${second}爻`, text: result.primary.lineTexts[second - 1] ?? "" });
    focusTexts.push({ source: "本卦动爻（参考下爻）", label: `第${first}爻`, text: result.primary.lineTexts[first - 1] ?? "" });
  } else if (count === 3) {
    focusTexts.push({ source: "本卦卦辞（为主）", label: result.primary.fullName, text: result.primary.judgment });
    if (result.changed) {
      focusTexts.push({ source: "变卦卦辞（辅助）", label: result.changed.fullName, text: result.changed.judgment });
    }
  } else if (count === 4 && result.changed) {
    const unmoving = [1, 2, 3, 4, 5, 6].filter((pos) => !result.movingLines.includes(pos));
    const lowerPos = unmoving[0];
    const upperPos = unmoving[1];
    focusTexts.push({ source: "变卦静爻（主断下爻）", label: `第${lowerPos}爻`, text: result.changed.lineTexts[lowerPos - 1] ?? "" });
    if (upperPos) {
      focusTexts.push({ source: "变卦静爻（辅助上爻）", label: `第${upperPos}爻`, text: result.changed.lineTexts[upperPos - 1] ?? "" });
    }
  } else if (count === 5 && result.changed) {
    const unmoving = [1, 2, 3, 4, 5, 6].find((pos) => !result.movingLines.includes(pos));
    if (unmoving) {
      focusTexts.push({ source: "变卦唯一静爻", label: `第${unmoving}爻`, text: result.changed.lineTexts[unmoving - 1] ?? "" });
    }
  } else if (count === 6) {
    if ((result.primary.number === 1 || result.primary.number === 2) && result.primary.specialLine) {
      focusTexts.push({ source: result.primary.number === 1 ? "用九" : "用六", label: result.primary.fullName, text: result.primary.specialLine });
    }
    if (result.changed) {
      focusTexts.push({ source: "变卦卦辞", label: result.changed.fullName, text: result.changed.judgment });
    }
  }

  return {
    rule: result.readingRule,
    focusTexts: focusTexts.filter((item) => item.text),
  };
}

function readingRule(movingLines: number[], primary: HexagramReference, changed: HexagramReference | null) {
  const count = movingLines.length;
  if (count === 0) return `没有动爻，以本卦${primary.fullName}的卦辞与整体卦象为主。`;
  if (count === 1) return `一爻动，以本卦第${movingLines[0]}爻爻辞为主，变卦辅助。`;
  if (count === 2) return `两爻动，参考本卦第${movingLines.join("、")}爻，以上爻为主，变卦辅助。`;
  if (count === 3) return `三爻动，本卦与变卦卦辞并看，以本卦${primary.fullName}为主。`;
  const unmoving = [1, 2, 3, 4, 5, 6].filter((position) => !movingLines.includes(position));
  if (count === 4) return `四爻动，参考变卦第${unmoving.join("、")}爻，以下爻为主。`;
  if (count === 5) return `五爻动，以变卦唯一不变的第${unmoving[0]}爻为主。`;
  if (primary.number === 1 || primary.number === 2) return `六爻皆动，参考${primary.number === 1 ? "用九" : "用六"}，并看变卦${changed?.fullName ?? ""}。`;
  return `六爻皆动，以变卦${changed?.fullName ?? ""}的卦辞为主。`;
}

export function lineValueFromCoins(coins: CoinSide[]): ZhouyiLineValue {
  if (coins.length !== 3 || coins.some((coin) => coin !== "正" && coin !== "背")) throw new Error("每一爻需要三枚铜钱");
  return coins.reduce((sum, coin) => sum + (coin === "正" ? 3 : 2), 0) as ZhouyiLineValue;
}

export function castZhouyi(values: number[], question: string, method: ZhouyiMethod, tosses?: CoinSide[][]): ZhouyiResult {
  assertLineValues(values);
  const primary = hexagramFor(values);
  const movingLines = values.map((value, index) => value === 6 || value === 9 ? index + 1 : 0).filter(Boolean);
  const changedValues = values.map((value) => value === 6 ? 7 : value === 9 ? 8 : value) as ZhouyiLineValue[];
  const changed = movingLines.length ? hexagramFor(changedValues) : null;
  const lines: ZhouyiCastLine[] = values.map((value, index) => ({
    position: index + 1,
    value,
    name: LINE_NAMES[value],
    yinYang: value === 7 || value === 9 ? "阳" : "阴",
    changing: value === 6 || value === 9,
    coins: tosses?.[index],
  }));

  return {
    mode: "周易起卦",
    method,
    question: question.trim().slice(0, 500),
    lines,
    primary,
    changed,
    movingLines,
    readingRule: readingRule(movingLines, primary, changed),
  };
}

export function serializeZhouyiForChat(result: ZhouyiResult) {
  const reference = (item: HexagramReference | null) => item ? {
    number: item.number,
    name: item.name,
    fullName: item.fullName,
    upper: item.upper,
    lower: item.lower,
    judgment: item.judgment,
    lineTexts: item.lineTexts,
    specialLine: item.specialLine,
    illustratedNote: {
      lesson: item.lesson,
      scene: item.scene,
      overview: item.overview,
      imageExplanation: item.imageExplanation,
    },
  } : null;

  const values = result.lines.map((line) => line.value) as ZhouyiLineValue[];
  const relatedHexagrams = deriveRelatedHexagrams(values);
  const focusSummary = buildZhouyiFocusSummary(result);

  return JSON.stringify({
    mode: result.mode,
    method: result.method,
    question: result.question,
    lines: result.lines,
    movingLines: result.movingLines,
    readingRule: result.readingRule,
    focusSummary,
    relatedHexagrams,
    primary: reference(result.primary),
    changed: reference(result.changed),
    note: "经典卦爻辞来自开源《易经》参考文本；illustratedNote 来自用户提供的倪海厦六十四卦图，二者需要分开标注。",
  });
}
