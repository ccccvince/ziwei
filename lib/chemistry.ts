import { analyzeBaziSynastry, calculateBazi, tenGodOf, type BaziChart, type BaziForm } from "./bazi/calculate.ts";
import { createChart, type EngineChart, type ZiweiForm } from "./ziwei/chart-engine.ts";

export type ChemistryRelation = "partner" | "friend" | "work" | "family";

export type ChemistryPersonInput = {
  name: string;
  calendar: "solar" | "lunar";
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  unknownHour?: boolean;
  gender: "男" | "女";
  isLeap?: boolean;
};

export type ChemistryInvitePayload = {
  v: 1;
  relation: ChemistryRelation;
  hideBirth?: boolean;
  ref?: string;
  person: ChemistryPersonInput;
};

export type ChemistryPersonaSummary = {
  name: string;
  dayStem: string;
  dayElement: string;
  dayYinYang: string;
  dayBranch: string;
  stemTag: string;
  seasonTag: string;
  ziweiStarLabel: string;
  roleTitle: string;
  roleDesc: string;
  topElement: string;
  hourKnown: boolean;
};

export type ChemistryDimension = {
  key: "resonance" | "complement" | "flow" | "spark";
  label: string;
  value: number;
  summary: string;
};

export type ChemistryResult = {
  relation: ChemistryRelation;
  relationLabel: string;
  seal: string;
  archetypeTitle: string;
  archetypeSubtitle: string;
  oneLiner: string;
  left: ChemistryPersonaSummary;
  right: ChemistryPersonaSummary;
  roleDynamic: string;
  dimensions: ChemistryDimension[];
  highlights: string[];
  pitfalls: string[];
  tips: string[];
  evidence: {
    dayMasterRelation: string;
    dayBranchRelation: string;
    crossRelations: string[];
    leftElements: Array<{ name: string; percent: number }>;
    rightElements: Array<{ name: string; percent: number }>;
    caveat: string;
  };
};

export const CHEMISTRY_RELATIONS: Array<{ id: ChemistryRelation; label: string; short: string; desc: string }> = [
  { id: "partner", label: "伴侣 / 暧昧", short: "伴侣", desc: "看情绪共振、亲密边界与长期相处节奏" },
  { id: "friend", label: "挚友 / 闺蜜", short: "挚友", desc: "看聊天频率、互相充电与舒适距离" },
  { id: "work", label: "搭档 / 同事", short: "搭档", desc: "看决策分工、执行节奏与协作盲区" },
  { id: "family", label: "家人 / 亲友", short: "家人", desc: "看表达差异、互相体谅与沟通方式" },
];

const STEM_PROFILES: Record<string, { tag: string; style: string; workRole: string; partnerRole: string }> = {
  甲: { tag: "参天定梁", style: "直率有主见、习惯先定大方向", workRole: "定局掌舵手", partnerRole: "直球担当型" },
  乙: { tag: "柔韧蔓藤", style: "善于迂回体察、弹性与适应力强", workRole: "弹性协调官", partnerRole: "温润陪伴型" },
  丙: { tag: "烈日直爽", style: "热情外放、自带破冰与感染力", workRole: "气氛点火手", partnerRole: "暖光直率型" },
  丁: { tag: "烛火洞明", style: "细腻敏锐、看细节与情绪很准", workRole: "灵感参谋官", partnerRole: "走心细节型" },
  戊: { tag: "山岳稳重", style: "讲信用耐承压、擅长稳住基本盘", workRole: "稳盘压舱石", partnerRole: "踏实守护型" },
  己: { tag: "沃土细腻", style: "务实周到、善于把琐碎理顺", workRole: "落地大管家", partnerRole: "细水长流型" },
  庚: { tag: "剑锋果断", style: "效率优先、拿主意干脆利落", workRole: "破局先锋官", partnerRole: "干脆行动型" },
  辛: { tag: "珠玉挑剔", style: "审美与标准高、注重质感与边界", workRole: "质检把关人", partnerRole: "精致慢热型" },
  壬: { tag: "江海通达", style: "思路开阔、擅长跳出框架找新路", workRole: "策略破壁手", partnerRole: "自由探索型" },
  癸: { tag: "细雨敏锐", style: "共情力强、擅长察觉潜台词", workRole: "情绪雷达员", partnerRole: "治愈共情型" },
};

const GENERATES: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CONTROLS: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

const STEM_COMBINATIONS: Record<string, { name: string; vibe: string }> = {
  甲己: { name: "甲己中正之合", vibe: "一个定骨、一个承托，很容易天然形成默契分工" },
  己甲: { name: "甲己中正之合", vibe: "一个定骨、一个承托，很容易天然形成默契分工" },
  乙庚: { name: "乙庚仁义之合", vibe: "一柔一刚、一圆一方，互补张力十足" },
  庚乙: { name: "乙庚仁义之合", vibe: "一柔一刚、一圆一方，互补张力十足" },
  丙辛: { name: "丙辛威制之合", vibe: "热烈直爽遇上精致克制，互相吸引也彼此打磨" },
  辛丙: { name: "丙辛威制之合", vibe: "热烈直爽遇上精致克制，互相吸引也彼此打磨" },
  丁壬: { name: "丁壬仁寿之合", vibe: "一个洞察细微、一个胸怀开阔，越聊越投机" },
  壬丁: { name: "丁壬仁寿之合", vibe: "一个洞察细微、一个胸怀开阔，越聊越投机" },
  戊癸: { name: "戊癸反差之合", vibe: "沉稳山岳遇上灵动细雨，性格反差反而很能互补" },
  癸戊: { name: "戊癸反差之合", vibe: "沉稳山岳遇上灵动细雨，性格反差反而很能互补" },
};

const PAIR_ARCHETYPES: Record<string, { seal: string; title: string; subtitle: string; oneLiner: string }> = {
  "木-火": { seal: "燃", title: "木火通明 · 灵感点火组", subtitle: "一点就燃的双向奔赴", oneLiner: "一个负责滋养想法，一个负责把热情点亮，聊起想做的事很难停下来。" },
  "火-木": { seal: "燃", title: "木火通明 · 灵感点火组", subtitle: "一点就燃的双向奔赴", oneLiner: "热情与成长互相喂养，彼此一句话就能把对方的行动力拉满。" },
  "火-土": { seal: "暖", title: "火土相融 · 暖光兜底组", subtitle: "一个发光发热，一个稳稳接住", oneLiner: "一方擅长打开局面、给足情绪温度，另一方擅长把热闹落成踏实结果。" },
  "土-火": { seal: "暖", title: "火土相融 · 暖光兜底组", subtitle: "一个稳稳接住，一个发光发热", oneLiner: "稳重与热忱形成舒服的承托关系，既不浮躁也不沉闷。" },
  "土-金": { seal: "磐", title: "土金相生 · 靠谱实干组", subtitle: "少说空话、越处越踏实", oneLiner: "不靠花哨嘴甜，靠兑现承诺与关键时刻顶得住建立深厚信任。" },
  "金-土": { seal: "磐", title: "土金相生 · 靠谱实干组", subtitle: "少说空话、越处越踏实", oneLiner: "一个把关效率与边界，一个托住耐心与大局，越久越显默契。" },
  "金-水": { seal: "清", title: "金水相涵 · 冷静军师局", subtitle: "清醒通透的高阶同频", oneLiner: "彼此都讨厌无意义内耗，聊天直击重点，常常一个眼神就懂对方意思。" },
  "水-金": { seal: "清", title: "金水相涵 · 冷静军师局", subtitle: "清醒通透的高阶同频", oneLiner: "果断与灵动彼此成就，遇事既能理性拆解，又能灵活留出后路。" },
  "水-木": { seal: "润", title: "水木清华 · 润物共生组", subtitle: "舒服松弛的长期陪伴", oneLiner: "没有压迫感、不爱硬碰硬，在潜移默化里互相启发、一起变好。" },
  "木-水": { seal: "润", title: "水木清华 · 润物共生组", subtitle: "舒服松弛的长期陪伴", oneLiner: "一个善倾听思考、一个愿生长行动，在一起自带松弛与治愈感。" },
  "木-木": { seal: "林", title: "双木成林 · 并肩成长组", subtitle: "三观相近、各撑一片天", oneLiner: "彼此都重原则与自我空间，同频时默契极高，关键是给足各自节奏。" },
  "火-火": { seal: "曜", title: "双火交辉 · 高能共振组", subtitle: "热烈痛快、情绪浓度高", oneLiner: "开心时能把气氛推到顶点，上头时也容易抢着说话，先降温再谈最管用。" },
  "土-土": { seal: "厚", title: "厚土同行 · 慢热长情组", subtitle: "低调安稳、细水长流", oneLiner: "慢热却极有耐力，彼此懂对方的沉默，记得主动制造一点新鲜感。" },
  "金-金": { seal: "锋", title: "双金相砺 · 强强对话组", subtitle: "直爽高效、尊重实力", oneLiner: "都不爱拐弯抹角，合作推进极快，但遇分歧时要避免谁都不肯先让半步。" },
  "水-水": { seal: "渊", title: "双水汇流 · 灵魂漫游组", subtitle: "脑洞相通、共情极深", oneLiner: "聊起天来天马行空、极懂对方弦外之音，落地执行时记得定个明确节点。" },
  "金-木": { seal: "琢", title: "金木相琢 · 破局打磨组", subtitle: "互相较真、也互相成就", oneLiner: "一个重效率标准，一个重成长感受；磨合期有火花，磨通后战力极强。" },
  "木-金": { seal: "琢", title: "金木相琢 · 破局打磨组", subtitle: "互相较真、也互相成就", oneLiner: "思维角度天然互补，越是遇到难题，越能碰撞出意想不到的解法。" },
  "水-火": { seal: "济", title: "水火既济 · 冰火反差组", subtitle: "外热内冷的极致反差萌", oneLiner: "一个冲在前面点燃节奏，一个冷静控场拉住刹车，平衡好了就是王炸组合。" },
  "火-水": { seal: "济", title: "水火既济 · 冰火反差组", subtitle: "冰与火的双向校准", oneLiner: "情绪节奏一快一慢，学会把「慢半拍」看作慎重而非冷淡，关系会迅速升温。" },
  "木-土": { seal: "筑", title: "木土筑基 · 破土扎根组", subtitle: "一个推着往前，一个守住底线", oneLiner: "一个总想突破现状，一个习惯先看风险；先对齐底线再出发最省力。" },
  "土-木": { seal: "筑", title: "木土筑基 · 破土扎根组", subtitle: "一个守住底线，一个推着往前", oneLiner: "求变与求稳同框，只要尊重彼此节奏，既能闯出新路又能守住成果。" },
  "火-金": { seal: "炼", title: "火金淬炼 · 真金试炼组", subtitle: "直来直去、越炼越精", oneLiner: "一个凭热忱推动，一个靠标准打磨，嘴上可能互怼，心里往往高度佩服。" },
  "金-火": { seal: "炼", title: "火金淬炼 · 真金试炼组", subtitle: "直来直去、越炼越精", oneLiner: "性格都有棱角，坦诚说事胜过猜来猜去，一旦对齐目标推进力惊人。" },
  "土-水": { seal: "堤", title: "土水成堤 · 边界与流动组", subtitle: "给自由画好安全边界", oneLiner: "一个擅长规划框架，一个擅长灵活应变；定好大原则、留出弹性空间最舒服。" },
  "水-土": { seal: "堤", title: "土水成堤 · 边界与流动组", subtitle: "给自由画好安全边界", oneLiner: "灵动遇上稳重，一方带来新鲜视角，一方提供可靠落点。" },
};

const ZIWEI_ROLE_GROUP: Record<string, { group: string; role: string; trait: string }> = {
  七杀: { group: "开创", role: "冲锋破局手", trait: "行动果决、敢先迈第一步" },
  破军: { group: "开创", role: "革新破壁手", trait: "不满足旧套路、自带变革力" },
  廉贞: { group: "开创", role: "边界掌控者", trait: "爱恨分明、有原则也有张力" },
  贪狼: { group: "开创", role: "灵感连接器", trait: "善交际、点子多、会活跃气氛" },
  紫微: { group: "领导", role: "统筹定局手", trait: "重体面格局、擅长定调统筹" },
  天府: { group: "领导", role: "稳盘后盾官", trait: "从容有城府、擅长守成兜底" },
  武曲: { group: "领导", role: "落地执行官", trait: "务实讲结果、说到做到" },
  天相: { group: "领导", role: "平衡协调官", trait: "顾大局重公平、擅长润滑关系" },
  太阳: { group: "支援", role: "暖场发光体", trait: "乐于照顾他人、表达直接敞亮" },
  巨门: { group: "支援", role: "深度洞察官", trait: "看问题透彻、喜欢把话聊透" },
  天机: { group: "支援", role: "策略军师", trait: "脑子转得快、点子与方案多" },
  太阴: { group: "合作", role: "细腻疗愈官", trait: "重细节感受、温柔且有分寸" },
  天梁: { group: "合作", role: "护航长者型", trait: "有责任心、习惯帮对方避坑" },
  天同: { group: "合作", role: "松弛气氛官", trait: "随和好相处、懂得享受当下" },
};

function toBaziForm(person: ChemistryPersonInput): BaziForm {
  return {
    chartType: "bazi",
    name: person.name.trim() || "未命名",
    calendar: person.calendar === "lunar" ? "lunar" : "solar",
    year: String(person.year),
    month: String(person.month),
    day: String(person.day),
    hour: person.unknownHour ? "12" : String(person.hour || "12"),
    minute: person.unknownHour ? "0" : String(person.minute || "0"),
    gender: person.gender === "女" ? "女" : "男",
    isLeap: Boolean(person.isLeap),
    trueSolar: false,
    birthPlace: "",
    longitude: "120",
    dayDivide: "current",
  };
}

function toZiweiForm(person: ChemistryPersonInput): ZiweiForm {
  return {
    name: person.name.trim() || "未命名",
    calendar: person.calendar === "lunar" ? "lunar" : "solar",
    year: String(person.year),
    month: String(person.month),
    day: String(person.day),
    hour: String(person.hour || "12"),
    minute: String(person.minute || "0"),
    gender: person.gender === "女" ? "女" : "男",
    isLeap: Boolean(person.isLeap),
    fixLeap: true,
    trueSolar: false,
    birthPlace: "",
    longitude: "120",
    algorithm: "default",
    yearDivide: "normal",
    dayDivide: "current",
  };
}

function getZiweiMingLead(chart: EngineChart): { label: string; leadStar: string } {
  const ming = chart.palaces.find((p) => p.name.includes("命"));
  if (!ming) return { label: "命宫", leadStar: "" };
  const stars = ming.majorStars.map((s) => s.name);
  if (stars.length > 0) {
    return { label: stars.join("·"), leadStar: stars[0] };
  }
  const opposite = chart.palaces[(ming.index + 6) % 12];
  const oppStars = opposite?.majorStars.map((s) => s.name) ?? [];
  if (oppStars.length > 0) {
    return { label: `借${oppStars.join("·")}`, leadStar: oppStars[0] };
  }
  return { label: "命宫空曜", leadStar: "" };
}

function summarizePersona(
  person: ChemistryPersonInput,
  fallbackName: string,
  bazi: BaziChart,
  ziwei: EngineChart | null,
  relation: ChemistryRelation,
): ChemistryPersonaSummary {
  const stem = bazi.dayMaster.gan;
  const stemInfo = STEM_PROFILES[stem] ?? STEM_PROFILES["甲"];
  const dayPillar = bazi.pillars.find((p) => p.key === "day")!;
  const sortedElements = [...bazi.elements].sort((a, b) => b.value - a.value);
  const topElement = sortedElements[0]?.name ?? bazi.dayMaster.element;

  let ziweiStarLabel = "未填时辰 · 以八字为主";
  let roleTitle = relation === "work" ? stemInfo.workRole : stemInfo.partnerRole;
  let roleDesc = stemInfo.style;

  if (ziwei && !person.unknownHour) {
    const ming = getZiweiMingLead(ziwei);
    ziweiStarLabel = `命宫 ${ming.label}`;
    const zMeta = ZIWEI_ROLE_GROUP[ming.leadStar];
    if (zMeta) {
      roleTitle = relation === "work" ? zMeta.role : `${zMeta.role} · ${stemInfo.partnerRole.slice(0, 2)}`;
      roleDesc = `${zMeta.trait}；${stemInfo.style}`;
    }
  }

  return {
    name: person.name.trim() || fallbackName,
    dayStem: stem,
    dayElement: bazi.dayMaster.element,
    dayYinYang: bazi.dayMaster.yinYang,
    dayBranch: dayPillar.zhi,
    stemTag: `${stem}${bazi.dayMaster.element} · ${stemInfo.tag}`,
    seasonTag: `${bazi.monthCommand.season}${bazi.monthCommand.zhi}月`,
    ziweiStarLabel,
    roleTitle,
    roleDesc,
    topElement,
    hourKnown: !person.unknownHour,
  };
}

function clamp(n: number, min = 36, max = 96) {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function calculateChemistryCard(
  leftInput: ChemistryPersonInput,
  rightInput: ChemistryPersonInput,
  relation: ChemistryRelation = "partner",
): ChemistryResult {
  const leftBazi = calculateBazi(toBaziForm(leftInput));
  const rightBazi = calculateBazi(toBaziForm(rightInput));
  const synastry = analyzeBaziSynastry(leftBazi, rightBazi);

  const leftZiwei = leftInput.unknownHour ? null : createChart(toZiweiForm(leftInput));
  const rightZiwei = rightInput.unknownHour ? null : createChart(toZiweiForm(rightInput));

  const left = summarizePersona(leftInput, "甲方", leftBazi, leftZiwei, relation);
  const right = summarizePersona(rightInput, "乙方", rightBazi, rightZiwei, relation);

  const pairKey = `${left.dayElement}-${right.dayElement}`;
  const baseArchetype = PAIR_ARCHETYPES[pairKey] ?? PAIR_ARCHETYPES["木-火"];
  const stemCombo = STEM_COMBINATIONS[`${left.dayStem}${right.dayStem}`];

  const isGenerating = GENERATES[left.dayElement] === right.dayElement || GENERATES[right.dayElement] === left.dayElement;
  const isControlling = CONTROLS[left.dayElement] === right.dayElement || CONTROLS[right.dayElement] === left.dayElement;
  const isSameElement = left.dayElement === right.dayElement;
  const isYinYangOpposite = left.dayYinYang !== right.dayYinYang;

  const dayBranchEvidence = synastry.axes.find((a) => a.title === "日支互动")?.evidence ?? "";
  const hasDayLiuHe = dayBranchEvidence.includes("六合");
  const hasDaySanHe = dayBranchEvidence.includes("三合");
  const hasDayChong = dayBranchEvidence.includes("六冲");
  const hasDayXingHai = dayBranchEvidence.includes("刑") || dayBranchEvidence.includes("害") || dayBranchEvidence.includes("破");

  const crossJoined = synastry.crossRelations.join(" ");
  const positiveCrossCount = (crossJoined.match(/六合|三合|五合/g) ?? []).length;
  const frictionCrossCount = (crossJoined.match(/六冲|相刑|相害|相破/g) ?? []).length;

  // Element complementarity (sum of absolute % differences)
  const elementDiff = leftBazi.elements.reduce((acc, el) => {
    const other = rightBazi.elements.find((x) => x.name === el.name)?.percent ?? 0;
    return acc + Math.abs(el.percent - other);
  }, 0);

  // Compute 4 style dimensions (grounded in real chart interactions, framed as style scales)
  const resonance = clamp(
    64
      + (stemCombo ? 18 : 0)
      + (isGenerating ? 12 : isSameElement ? 10 : 0)
      + (hasDayLiuHe ? 12 : hasDaySanHe ? 8 : 0)
      + Math.min(8, positiveCrossCount * 3)
      - (hasDayChong ? 8 : 0),
  );

  const complement = clamp(
    56
      + (isYinYangOpposite ? 11 : 0)
      + (isGenerating ? 10 : isControlling ? 13 : -4)
      + Math.min(18, Math.round(elementDiff / 4.5))
      + (left.topElement !== right.topElement ? 8 : -4),
  );

  const flow = clamp(
    68
      + (isGenerating ? 10 : isSameElement ? 6 : -6)
      + (hasDayLiuHe || hasDaySanHe ? 10 : 0)
      + (leftBazi.monthCommand.element === rightBazi.monthCommand.element ? 7 : GENERATES[leftBazi.monthCommand.element] === rightBazi.monthCommand.element || GENERATES[rightBazi.monthCommand.element] === leftBazi.monthCommand.element ? 6 : 0)
      - (hasDayChong ? 14 : 0)
      - (hasDayXingHai ? 8 : 0)
      - Math.min(10, frictionCrossCount * 2),
  );

  const spark = clamp(
    44
      + (isControlling ? 18 : 0)
      + (hasDayChong ? 18 : 0)
      + (hasDayXingHai ? 10 : 0)
      + (stemCombo ? 8 : 0)
      + Math.min(14, frictionCrossCount * 3)
      + (isSameElement && left.dayYinYang === "阳" ? 8 : 0),
  );

  const leftSeesRight = tenGodOf(left.dayStem, right.dayStem);
  const rightSeesLeft = tenGodOf(right.dayStem, left.dayStem);

  const relationMeta = CHEMISTRY_RELATIONS.find((r) => r.id === relation) ?? CHEMISTRY_RELATIONS[0];
  const archetypeTitle = stemCombo ? `${baseArchetype.title.split(" · ")[0]} · ${stemCombo.name}` : baseArchetype.title;
  const archetypeSubtitle = stemCombo ? stemCombo.vibe : baseArchetype.subtitle;

  const roleDynamic = `${left.name}偏向「${left.roleTitle}」（${left.stemTag}），${right.name}偏向「${right.roleTitle}」（${right.stemTag}）；在相处中，${left.name}眼里的${right.name}带有「${leftSeesRight}」气息，而${right.name}眼里的${left.name}带有「${rightSeesLeft}」气息。`;

  const highlights: string[] = [];
  if (stemCombo) {
    highlights.push(`天干遇「${stemCombo.name}」：第一次深聊就容易产生“被接住”的感觉，${stemCombo.vibe}。`);
  } else if (isGenerating) {
    const giver = GENERATES[left.dayElement] === right.dayElement ? left.name : right.name;
    const receiver = giver === left.name ? right.name : left.name;
    highlights.push(`五行相生循环：${giver}天然容易给${receiver}提供启发与情绪托举，${receiver}的反馈又能让${giver}很有成就感。`);
  } else if (isSameElement) {
    highlights.push(`双${left.dayElement}同频共振：底层价值判断相近，不用过多解释背景就能接上彼此的话茬。`);
  } else {
    highlights.push(`异频互补视野：两人看同一件事的切入点完全不同，遇到卡点时最容易帮彼此打开盲区。`);
  }

  if (hasDayLiuHe || hasDaySanHe) {
    highlights.push(`日支「${left.dayBranch}×${right.dayBranch}」带合意：日常私下相处比较放松，很多小默契不需要刻意经营。`);
  } else if (left.topElement !== right.topElement) {
    highlights.push(`五行能量互补（${left.name}偏${left.topElement}、${right.name}偏${right.topElement}）：一个擅长的环节，刚好能补上另一方最耗神的短板。`);
  } else {
    highlights.push(`节奏感一致（均偏${left.topElement}气）：在消费观、时间节奏或审美偏好上更容易一拍即合。`);
  }

  if (relation === "partner") {
    highlights.push(isYinYangOpposite
      ? "一阴一阳的节奏差，让亲密相处既保有新鲜感，又容易形成「一个主外拿主意、一个主内顾感受」的默契。"
      : "同阴阳的表达节奏很直接，双方都更看重平等与坦诚，适合做并肩前行的长期拍档。");
  } else if (relation === "work") {
    highlights.push(`${left.name}（${left.roleTitle}）与${right.name}（${right.roleTitle}）组合推进项目时，只要前期把权责划清，配合效率会非常高。`);
  } else if (relation === "friend") {
    highlights.push("做朋友最大的舒服点在于「各有主线、聚散自如」，隔一段时间不见再约依然不生分。");
  } else {
    highlights.push("作为家人亲友，彼此其实都在用自己的方式关心对方，只是表达偏重不同——看见对方的「动作语言」会瞬间暖很多。");
  }

  const pitfalls: string[] = [];
  if (hasDayChong || hasDayXingHai) {
    pitfalls.push(`日支「${left.dayBranch}×${right.dayBranch}」带张力（${dayBranchEvidence}）：越熟悉越容易在生活习惯、作息或临场反应速度上互相嫌弃。`);
  } else if (isControlling) {
    pitfalls.push(`${left.dayElement}与${right.dayElement}相克张力：一方给出的「理性建议」，在另一方听来偶尔会像「否定或催促」。`);
  } else if (isSameElement) {
    pitfalls.push(`双${left.dayElement}都很有主见：平时很合拍，一旦都在气头上，容易谁也不肯先给台阶下。`);
  } else {
    pitfalls.push("相生关系虽温和，但付出更多的一方容易憋在心里等对方主动察觉，久了会悄悄攒小委屈。");
  }

  if (relation === "work") {
    pitfalls.push("共事时最怕「默认对方懂了」——把截止时间、交付标准和谁拍板提前写清楚，能省掉八成内耗。");
  } else if (relation === "partner") {
    pitfalls.push("吵架或冷战时节奏可能不同步：一个想立刻把话说开，另一个需要先安静 20 分钟消化情绪。");
  } else if (relation === "friend") {
    pitfalls.push("聊天很投机时容易互相倒太多情绪，偶尔也给彼此留一点「今天不想给建议，只想听你说」的轻松空间。");
  } else {
    pitfalls.push("越亲近越容易省掉客气话，好心提醒如果带着着急语气，反而容易触发对方的防御心。");
  }

  const tips: string[] = [];
  if (relation === "partner") {
    tips.push(`遇到意见不合先约定「暂停暗号」：给情绪留 15 分钟冷却，再聊“我希望我们一起解决什么”，而非翻旧账。`);
    tips.push(`善用你们的互补优势：把需要${left.topElement === "金" || left.topElement === "火" ? "拍板推进" : "细心沟通"}的事多交给${left.name}，把需要${right.topElement === "土" || right.topElement === "水" ? "兜底复盘" : "打开局面"}的环节交给${right.name}。`);
  } else if (relation === "work") {
    tips.push(`开会定分工时直接按角色来：${left.name}适合偏「${left.roleTitle}」视角，${right.name}适合偏「${right.roleTitle}」视角，避免两人同时盯同一处细节。`);
    tips.push("给反馈时先说肯定的一点，再给具体修改建议，比泛泛评价高效得多。");
  } else if (relation === "friend") {
    tips.push("想约对方时直接给两个具体时间或地点选项，比“改天约”更容易成行。");
    tips.push("对方倾诉时先问一句「你需要我帮你分析，还是陪你吐槽」，默契度立刻翻倍。");
  } else {
    tips.push("把「你怎么又这样」换成「我有点担心……」，同样是关心，接收阻力会少一半。");
    tips.push("保留各自独立的小习惯和空间，不必事事统一标准，相处反而更长久。");
  }

  const dimensions: ChemistryDimension[] = [
    {
      key: "resonance",
      label: "默契共振",
      value: resonance,
      summary: resonance >= 80 ? "天然同频，聊天与直觉极易对上拍子" : resonance >= 65 ? "相处自然，熟悉之后越处越舒服" : "慢热型默契，需要通过共同经历慢慢升温",
    },
    {
      key: "complement",
      label: "能量互补",
      value: complement,
      summary: complement >= 78 ? "强互补组合，彼此刚好补上对方盲区" : complement >= 62 ? "有同有异，既能理解彼此又能互相启发" : "同质度较高，像照镜子一样懂对方",
    },
    {
      key: "flow",
      label: "沟通顺畅",
      value: flow,
      summary: flow >= 78 ? "交流阻力低，有话直说也不容易伤和气" : flow >= 62 ? "日常沟通顺畅，重要决定提前对齐更稳" : "表达节奏存在差异，多确认一句「你的意思是…」",
    },
    {
      key: "spark",
      label: "磨合火花",
      value: spark,
      summary: spark >= 72 ? "张力偏高，磨合期有碰撞，磨通后成长极快" : spark >= 56 ? "适度张力，既不会平淡无趣也不易失控" : "温和舒缓，细水长流、少大起大落",
    },
  ];

  return {
    relation,
    relationLabel: relationMeta.label,
    seal: baseArchetype.seal,
    archetypeTitle,
    archetypeSubtitle,
    oneLiner: baseArchetype.oneLiner,
    left,
    right,
    roleDynamic,
    dimensions,
    highlights,
    pitfalls,
    tips,
    evidence: {
      dayMasterRelation: synastry.axes.find((a) => a.title === "日主关系")?.evidence ?? "",
      dayBranchRelation: dayBranchEvidence,
      crossRelations: synastry.crossRelations.slice(0, 8),
      leftElements: leftBazi.elements.map((e) => ({ name: e.name, percent: e.percent })),
      rightElements: rightBazi.elements.map((e) => ({ name: e.name, percent: e.percent })),
      caveat: "相处化学反应卡依据双方八字日主、五行结构、干支互动与紫微命宫主星本地演算，用于轻松观察相处风格与沟通盲区，并非宿命结论。",
    },
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  const b64 = typeof btoa === "function" ? btoa(binary) : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  if (typeof atob === "function") {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, "base64"));
}

export function encodeChemistryInvite(payload: ChemistryInvitePayload): string {
  const compact = {
    v: 1,
    r: payload.relation,
    h: payload.hideBirth ? 1 : 0,
    f: payload.ref ? payload.ref.slice(0, 24) : "",
    p: {
      n: (payload.person.name || "").trim().slice(0, 24),
      c: payload.person.calendar === "lunar" ? "l" : "s",
      y: String(payload.person.year),
      m: String(payload.person.month),
      d: String(payload.person.day),
      hr: payload.person.unknownHour ? "" : String(payload.person.hour || "12"),
      mi: payload.person.unknownHour ? "" : String(payload.person.minute || "0"),
      u: payload.person.unknownHour ? 1 : 0,
      g: payload.person.gender === "女" ? "f" : "m",
      lp: payload.person.isLeap ? 1 : 0,
    },
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeChemistryInvite(token: string): ChemistryInvitePayload | null {
  try {
    if (!token || token.length > 1000) return null;
    const bytes = base64UrlToBytes(token.trim());
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (parsed.v !== 1 || !parsed.p || typeof parsed.p !== "object") return null;
    const p = parsed.p as Record<string, unknown>;
    const year = Number(p.y);
    const month = Number(p.m);
    const day = Number(p.d);
    if (!Number.isInteger(year) || year < 1900 || year > 2099) return null;
    if (!Number.isInteger(month) || month < 1 || month > 12) return null;
    if (!Number.isInteger(day) || day < 1 || day > 31) return null;
    const unknownHour = Boolean(p.u);
    const hourNum = unknownHour ? 12 : Number(p.hr ?? 12);
    const minNum = unknownHour ? 0 : Number(p.mi ?? 0);
    if (!Number.isInteger(hourNum) || hourNum < 0 || hourNum > 23) return null;
    if (!Number.isInteger(minNum) || minNum < 0 || minNum > 59) return null;
    const relation: ChemistryRelation =
      parsed.r === "friend" || parsed.r === "work" || parsed.r === "family" ? parsed.r : "partner";

    return {
      v: 1,
      relation,
      hideBirth: Boolean(parsed.h),
      ref: typeof parsed.f === "string" ? parsed.f.slice(0, 24) : undefined,
      person: {
        name: typeof p.n === "string" ? p.n.trim().slice(0, 24) : "",
        calendar: p.c === "l" ? "lunar" : "solar",
        year: String(year),
        month: String(month),
        day: String(day),
        hour: String(hourNum),
        minute: String(minNum),
        unknownHour,
        gender: p.g === "f" ? "女" : "男",
        isLeap: Boolean(p.lp),
      },
    };
  } catch {
    return null;
  }
}
