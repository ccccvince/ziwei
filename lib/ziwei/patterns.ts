export type PatternStar = { name: string; mutagen?: string };

export type PatternPalace = {
  name: string;
  earthlyBranch: string;
  majorStars: PatternStar[];
  minorStars: PatternStar[];
  adjectiveStars: PatternStar[];
};

export type DetectedPattern = {
  name: string;
  level: "support" | "neutral" | "caution";
  evidence: string[];
  note: string;
  source: string;
};

const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const SOURCE = "Renhuai123/ziwei-doushu · patterns.ts（MIT，条件结构经适配）";

function stars(palace: PatternPalace) {
  return [...palace.majorStars, ...palace.minorStars, ...palace.adjectiveStars];
}

function has(palace: PatternPalace | undefined, star: string) {
  return !!palace && stars(palace).some((item) => item.name === star);
}

function byBranch(palaces: PatternPalace[], branch: string) {
  return palaces.find((palace) => palace.earthlyBranch === branch);
}

function branchOffset(branch: string, amount: number) {
  const index = BRANCHES.indexOf(branch);
  return index < 0 ? "" : BRANCHES[(index + amount + 12) % 12];
}

function sanFangPalaces(palaces: PatternPalace[], soulBranch: string) {
  return [0, 4, 8, 6]
    .map((offset) => byBranch(palaces, branchOffset(soulBranch, offset)))
    .filter((palace): palace is PatternPalace => !!palace);
}

export function detectChartPatterns(palaces: PatternPalace[], soulBranch: string): DetectedPattern[] {
  const ming = byBranch(palaces, soulBranch);
  if (!ming) return [];

  const sanFang = sanFangPalaces(palaces, soulBranch);
  const sanFangStars = new Set(sanFang.flatMap((palace) => stars(palace).map((star) => star.name)));
  const patterns: DetectedPattern[] = [];
  const add = (pattern: Omit<DetectedPattern, "source">) => patterns.push({ ...pattern, source: SOURCE });

  if (has(ming, "紫微") && sanFangStars.has("左辅") && sanFangStars.has("右弼")) {
    add({ name: "君臣庆会", level: "support", evidence: ["紫微入命", "左辅右弼同会命宫三方"], note: "可视为统筹力得到团队与贵助支持；仍需查看煞曜、亮度和四化。" });
  }

  const ziweiPalace = palaces.find((palace) => has(palace, "紫微"));
  const tianfuPalace = palaces.find((palace) => has(palace, "天府"));
  if (ziweiPalace && ziweiPalace === tianfuPalace && ziweiPalace === ming) {
    add({ name: "紫府同宫", level: "support", evidence: ["紫微天府同入命宫"], note: "重领导与守成的组合；有无辅弼、昌曲及煞曜决定发挥方式。" });
  }

  if (["七杀", "破军", "贪狼"].every((star) => sanFangStars.has(star))) {
    add({ name: "杀破狼", level: "neutral", evidence: ["七杀、破军、贪狼齐会命宫三方四正"], note: "提示开创、变动与竞争主题，不等同于必然创业或动荡。" });
  }

  if (["天机", "太阴", "天同", "天梁"].every((star) => sanFangStars.has(star))) {
    add({ name: "机月同梁", level: "support", evidence: ["机、月、同、梁齐入命财官迁"], note: "偏向专业、组织、服务与稳定积累；需结合四化判断层次。" });
  }

  if (sanFangStars.has("文昌") && sanFangStars.has("文曲")) {
    add({ name: "昌曲同会", level: "support", evidence: ["文昌文曲同会命宫三方"], note: "可作为学习、表达、文书与审美能力的支持条件。" });
  }

  if (sanFangStars.has("左辅") && sanFangStars.has("右弼")) {
    add({ name: "辅弼同会", level: "support", evidence: ["左辅右弼同会命宫三方"], note: "团队协作与贵助较值得经营。" });
  }

  if (sanFangStars.has("天魁") && sanFangStars.has("天钺")) {
    add({ name: "魁钺同会", level: "support", evidence: ["天魁天钺同会命宫三方"], note: "可理解为学习机会、关键帮助与平台资源。" });
  }

  const mutations = new Set(sanFang.flatMap((palace) => stars(palace).map((star) => star.mutagen).filter(Boolean)));
  if (["禄", "权", "科"].every((item) => mutations.has(item))) {
    add({ name: "三奇加会", level: "support", evidence: ["禄、权、科同会命宫三方"], note: "资源、主导与专业名望可能形成合力；化忌位置仍需同时交代。" });
  } else if (mutations.has("权") && mutations.has("科")) {
    add({ name: "科权双会", level: "support", evidence: ["化科、化权同会命宫三方"], note: "适合观察专业能力与责任位置如何相互强化。" });
  }

  const prev = byBranch(palaces, branchOffset(soulBranch, -1));
  const next = byBranch(palaces, branchOffset(soulBranch, 1));
  if ((has(prev, "太阳") && has(next, "太阴")) || (has(prev, "太阴") && has(next, "太阳"))) {
    add({ name: "日月夹命", level: "neutral", evidence: ["太阳太阴分居命宫前后两宫"], note: "需继续核对日月亮度；仅有夹宫结构不能直接推导富贵。" });
  }
  if ((has(prev, "地空") && has(next, "地劫")) || (has(prev, "地劫") && has(next, "地空"))) {
    add({ name: "空劫夹命", level: "caution", evidence: ["地空地劫分居命宫前后两宫"], note: "提示积累方式、预期落差或精神性追求需要被看见，不作灾祸断语。" });
  }

  const opposite = byBranch(palaces, branchOffset(soulBranch, 6));
  const jiInMing = stars(ming).find((star) => star.mutagen === "忌");
  const jiOpposite = opposite && stars(opposite).find((star) => star.mutagen === "忌");
  if (jiInMing || jiOpposite) {
    add({
      name: "化忌入命迁轴",
      level: "caution",
      evidence: [jiInMing ? `${jiInMing.name}化忌入命宫` : `${jiOpposite?.name}化忌入迁移宫`],
      note: "强调自我与外部环境之间的卡点或执着，宜结合现实处境与运限讨论。",
    });
  }

  return patterns.slice(0, 8);
}
