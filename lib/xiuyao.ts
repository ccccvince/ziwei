import { Lunar, Solar } from "lunar-typescript";

export type XiuyaoRelationType = "ming" | "yetai" | "rongqin" | "youshuai" | "anhuai" | "weicheng";
export type XiuyaoDistance = "same" | "yetai" | "near" | "mid" | "far";
export type XiuyaoRoleChar = "命" | "业" | "胎" | "荣" | "亲" | "友" | "衰" | "安" | "坏" | "危" | "成";

export type MansionInfo = {
  index: number;
  name: string;
  fullName: string;
  quadrant: "东方青龙" | "北方玄武" | "西方白虎" | "南方朱雀";
  planet: "木" | "金" | "土" | "日" | "月" | "火" | "水";
  animal: string;
  archetype: string;
  traits: string;
};

export type XiuyaoPersonMansion = {
  mansion: MansionInfo;
  lunarMonth: number;
  lunarDay: number;
  isLeapMonth: boolean;
  lunarLabel: string;
};

export type XiuyaoPairResult = {
  left: XiuyaoPersonMansion;
  right: XiuyaoPersonMansion;
  offset: number; // (right.index - left.index + 27) % 27
  stepDistance: number; // circular shortest distance 0..13
  type: XiuyaoRelationType;
  typeName: string; // e.g. 安坏关系
  distance: XiuyaoDistance;
  distanceLabel: string; // 近距离 / 中距离 / 远距离 / 同宿 / 三分周天
  fullTitle: string; // e.g. 近距离安坏关系 / 业胎关系 / 命之星
  shortTag: string; // e.g. 近安坏 / 中荣亲 / 业胎 / 命之星
  seal: string; // 命 / 业 / 荣 / 友 / 安 / 危
  leftRoleForRight: XiuyaoRoleChar; // A is B's ___ (e.g. A 是 B 的安星)
  rightRoleForLeft: XiuyaoRoleChar; // B is A's ___ (e.g. B 是 A 的坏星)
  leftRoleTitle: string; // e.g. 坏星 / 安星 / 荣星 / 亲星
  rightRoleTitle: string;
  directionSummary: string;
  vibeTagline: string;
  distanceInsight: string;
  coreDynamic: string;
  leftAdvice: string;
  rightAdvice: string;
  highlights: string[];
  pitfalls: string[];
};

/**
 * Canonical 27 mansions of 《文殊师利菩萨及诸仙所说吉凶时日善恶宿曜经》
 * (Traditional 28 lunar mansions with 牛宿 merged into 女宿, 27 steps total).
 */
export const XIUYAO_27: readonly MansionInfo[] = [
  { index: 0, name: "角宿", fullName: "角木蛟", quadrant: "东方青龙", planet: "木", animal: "蛟", archetype: "清雅拓荒者", traits: "讲究秩序与美感，重原则、有上进心，慢热但极重承诺" },
  { index: 1, name: "亢宿", fullName: "亢金龙", quadrant: "东方青龙", planet: "金", animal: "龙", archetype: "清高风骨派", traits: "独立清醒、审美与标准高，爱憎分明且不喜随波逐流" },
  { index: 2, name: "氐宿", fullName: "氐土貉", quadrant: "东方青龙", planet: "土", animal: "貉", archetype: "务实筑基者", traits: "骨子里有野心与耐力，擅长一步步把目标落到实处" },
  { index: 3, name: "房宿", fullName: "房日兔", quadrant: "东方青龙", planet: "日", animal: "兔", archetype: "温润贵气派", traits: "气质舒展、人缘佳，懂得守财与维系体面边界" },
  { index: 4, name: "心宿", fullName: "心月狐", quadrant: "东方青龙", planet: "月", animal: "狐", archetype: "洞察人心者", traits: "敏锐多思、情绪细腻且极重信任，看人看事往往一眼穿透" },
  { index: 5, name: "尾宿", fullName: "尾火虎", quadrant: "东方青龙", planet: "火", animal: "虎", archetype: "炽烈专精派", traits: "行动力强、专注且有韧性，认准的事与人会全力以赴" },
  { index: 6, name: "箕宿", fullName: "箕水豹", quadrant: "东方青龙", planet: "水", animal: "豹", archetype: "洒脱直言派", traits: "直率爽朗、不爱拐弯抹角，崇尚自由与效率" },
  { index: 7, name: "斗宿", fullName: "斗木獬", quadrant: "北方玄武", planet: "木", animal: "獬", archetype: "深谋定局者", traits: "遇事沉得住气、抗压与胜负欲兼备，后劲十足" },
  { index: 8, name: "女宿", fullName: "女土蝠", quadrant: "北方玄武", planet: "土", animal: "蝠", archetype: "克制自律派", traits: "条理清晰、责任心重，外表冷静内心自有坚持" },
  { index: 9, name: "虚宿", fullName: "虚日鼠", quadrant: "北方玄武", planet: "日", animal: "鼠", archetype: "自省洞察派", traits: "精神世界丰富、重安全感，习惯在观察周全后再交心" },
  { index: 10, name: "危宿", fullName: "危月燕", quadrant: "北方玄武", planet: "月", animal: "燕", archetype: "灵动破局者", traits: "思维跳跃、直觉敏锐、审美独特，讨厌一成不变的乏味" },
  { index: 11, name: "室宿", fullName: "室火猪", quadrant: "北方玄武", planet: "火", animal: "猪", archetype: "笃定实干派", traits: "敢想敢干、执行力惊人，对外爽利对内重情重义" },
  { index: 12, name: "壁宿", fullName: "壁水貐", quadrant: "北方玄武", planet: "水", animal: "貐", archetype: "温厚守拙者", traits: "低调踏实、讲分寸重积累，是让人安心的长期伙伴" },
  { index: 13, name: "奎宿", fullName: "奎木狼", quadrant: "西方白虎", planet: "木", animal: "狼", archetype: "礼序理想派", traits: "重规矩与精神洁癖，温柔克制但底线十分清晰" },
  { index: 14, name: "娄宿", fullName: "娄金狗", quadrant: "西方白虎", planet: "金", animal: "狗", archetype: "敏锐实务派", traits: "心思活络、善协调资源，看似温和实则很懂进退分寸" },
  { index: 15, name: "胃宿", fullName: "胃土雉", quadrant: "西方白虎", planet: "土", animal: "雉", archetype: "笃行掌控者", traits: "自信果敢、组织与执行能力强，关键时刻扛得住事" },
  { index: 16, name: "昴宿", fullName: "昴日鸡", quadrant: "西方白虎", planet: "日", animal: "鸡", archetype: "精致清雅派", traits: "重品味与体面感，说话委婉有教养，内心标准极高" },
  { index: 17, name: "毕宿", fullName: "毕月乌", quadrant: "西方白虎", planet: "月", animal: "乌", archetype: "稳健深耕派", traits: "沉着执着、不疾不徐，擅长用耐心把一件大事做透" },
  { index: 18, name: "觜宿", fullName: "觜火猴", quadrant: "西方白虎", planet: "火", animal: "猴", archetype: "机敏善辩派", traits: "口才与逻辑敏捷、反应飞快，擅长拆解复杂局面" },
  { index: 19, name: "参宿", fullName: "参水猿", quadrant: "西方白虎", planet: "水", animal: "猿", archetype: "锐意革新者", traits: "好奇心旺、精力充沛，敢试新路也乐于带人一起玩" },
  { index: 20, name: "井宿", fullName: "井木犴", quadrant: "南方朱雀", planet: "木", animal: "犴", archetype: "理性谋略派", traits: "头脑清晰、善规划善分析，看重逻辑与长期价值" },
  { index: 21, name: "鬼宿", fullName: "鬼金羊", quadrant: "南方朱雀", planet: "金", animal: "羊", archetype: "奇思直觉派", traits: "感性又有灵气、共情力强，常常想到别人想不到的点子" },
  { index: 22, name: "柳宿", fullName: "柳土獐", quadrant: "南方朱雀", planet: "土", animal: "獐", archetype: "浓烈专情派", traits: "爱憎鲜明、专注力强，对认可的人极护短，但讨厌敷衍" },
  { index: 23, name: "星宿", fullName: "星日马", quadrant: "南方朱雀", planet: "日", animal: "马", archetype: "恒心逐光者", traits: "独立自强、重荣誉与专业感，越磨砺越闪亮" },
  { index: 24, name: "张宿", fullName: "张月鹿", quadrant: "南方朱雀", planet: "月", animal: "鹿", archetype: "明朗魅力派", traits: "自带感染力与表现力，慷慨热心，重视被真诚欣赏" },
  { index: 25, name: "翼宿", fullName: "翼火蛇", quadrant: "南方朱雀", planet: "火", animal: "蛇", archetype: "远志清修派", traits: "眼光长远、重视个人空间与精神独立，不喜被强行束缚" },
  { index: 26, name: "轸宿", fullName: "轸水蚓", quadrant: "南方朱雀", planet: "水", animal: "蚓", archetype: "细腻圆融派", traits: "适应力强、心思缜密且体贴周到，润物细无声" },
];

/**
 * Canonical 《宿曜经》 Lunar Month Day-1 starting mansion index (1..12).
 * 正月起室(11)、二月起奎(13)、三月起胃(15)、四月起毕(17)、五月起参(19)、六月起鬼(21)、
 * 七月起张(24)、八月起角(0)、九月起氐(2)、十月起心(4)、十一月起斗(7)、十二月起虚(9).
 */
export const LUNAR_MONTH_DAY1_MANSION: Record<number, number> = {
  1: 11, // 室
  2: 13, // 奎
  3: 15, // 胃
  4: 17, // 毕
  5: 19, // 参
  6: 21, // 鬼
  7: 24, // 张
  8: 0,  // 角
  9: 2,  // 氐
  10: 4, // 心
  11: 7, // 斗
  12: 9, // 虚
};

const NINE_CYCLE: readonly XiuyaoRoleChar[] = ["命", "荣", "衰", "安", "危", "成", "坏", "友", "亲"];

export function getNatalMansionFromLunar(lunarMonth: number, lunarDay: number, isLeapMonth = false): XiuyaoPersonMansion {
  const absMonth = Math.abs(lunarMonth);
  const startIdx = LUNAR_MONTH_DAY1_MANSION[absMonth];
  if (startIdx === undefined || !Number.isInteger(lunarDay) || lunarDay < 1 || lunarDay > 30) {
    throw new Error("农历日期超出有效范围，无法推算本命星宿。");
  }
  const idx = (startIdx + (lunarDay - 1)) % 27;
  const monthNames = ["", "正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"];
  const dayNames = [
    "", "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
    "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
    "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十",
  ];
  const lunarLabel = `农历${isLeapMonth ? "闰" : ""}${monthNames[absMonth]}月${dayNames[lunarDay] ?? `${lunarDay}日`}`;
  return {
    mansion: XIUYAO_27[idx],
    lunarMonth: absMonth,
    lunarDay,
    isLeapMonth,
    lunarLabel,
  };
}

export function getNatalMansion(input: {
  calendar: "solar" | "lunar";
  year: number;
  month: number;
  day: number;
  isLeap?: boolean;
}): XiuyaoPersonMansion {
  if (input.calendar === "lunar") {
    const signedMonth = input.isLeap ? -Math.abs(input.month) : Math.abs(input.month);
    // Validate lunar date via lunar-typescript
    const lunar = Lunar.fromYmd(input.year, signedMonth, input.day);
    return getNatalMansionFromLunar(Math.abs(lunar.getMonth()), lunar.getDay(), lunar.getMonth() < 0);
  }
  const solar = Solar.fromYmd(input.year, input.month, input.day);
  const lunar = solar.getLunar();
  return getNatalMansionFromLunar(Math.abs(lunar.getMonth()), lunar.getDay(), lunar.getMonth() < 0);
}

/**
 * Given offset d = (B - A + 27) % 27, returns what B is to A according to 《宿曜经·序三九秘宿品第三》.
 */
export function roleOfOffset(offset: number): XiuyaoRoleChar {
  const d = ((offset % 27) + 27) % 27;
  if (d === 0) return "命";
  if (d === 9) return "业";
  if (d === 18) return "胎";
  return NINE_CYCLE[d % 9];
}

export function calculateXiuyaoPair(
  leftInput: { name: string; calendar: "solar" | "lunar"; year: number; month: number; day: number; isLeap?: boolean },
  rightInput: { name: string; calendar: "solar" | "lunar"; year: number; month: number; day: number; isLeap?: boolean },
): XiuyaoPairResult {
  const left = getNatalMansion(leftInput);
  const right = getNatalMansion(rightInput);
  const leftName = leftInput.name.trim() || "甲方";
  const rightName = rightInput.name.trim() || "乙方";

  const offset = (right.mansion.index - left.mansion.index + 27) % 27;
  const reverseOffset = (27 - offset) % 27;
  const stepDistance = Math.min(offset, reverseOffset);

  const rightRoleForLeft = roleOfOffset(offset); // B is A's ___
  const leftRoleForRight = roleOfOffset(reverseOffset); // A is B's ___

  let type: XiuyaoRelationType;
  let typeName: string;
  let seal: string;
  if (offset === 0) {
    type = "ming";
    typeName = "命之星";
    seal = "命";
  } else if (offset === 9 || offset === 18) {
    type = "yetai";
    typeName = "业胎关系";
    seal = "业";
  } else if (rightRoleForLeft === "荣" || rightRoleForLeft === "亲") {
    type = "rongqin";
    typeName = "荣亲关系";
    seal = "荣";
  } else if (rightRoleForLeft === "友" || rightRoleForLeft === "衰") {
    type = "youshuai";
    typeName = "友衰关系";
    seal = "友";
  } else if (rightRoleForLeft === "安" || rightRoleForLeft === "坏") {
    type = "anhuai";
    typeName = "安坏关系";
    seal = "安";
  } else {
    type = "weicheng";
    typeName = "危成关系";
    seal = "危";
  }

  let distance: XiuyaoDistance;
  let distanceLabel: string;
  if (type === "ming") {
    distance = "same";
    distanceLabel = "同宿";
  } else if (type === "yetai") {
    distance = "yetai";
    distanceLabel = "三分周天";
  } else if (stepDistance <= 4) {
    distance = "near";
    distanceLabel = "近距离";
  } else if (stepDistance <= 8) {
    distance = "mid";
    distanceLabel = "中距离";
  } else {
    distance = "far";
    distanceLabel = "远距离";
  }

  const shortPrefix = distance === "near" ? "近" : distance === "mid" ? "中" : distance === "far" ? "远" : "";
  const fullTitle = type === "ming"
    ? "命之星 · 同宿共振"
    : type === "yetai"
      ? "业胎关系 · 宿缘同根"
      : `${distanceLabel}${typeName}`;
  const shortTag = type === "ming"
    ? "命之星"
    : type === "yetai"
      ? "业胎"
      : `${shortPrefix}${typeName.replace("关系", "")}`;

  // Wait: in popular 星宿 phrasing:
  // If B is A's "坏" (rightRoleForLeft === "坏") and A is B's "安" (leftRoleForRight === "安"),
  // then A is the "安星" (the one who anchors/stabilizes, while B disrupts/pushes A -> B is the "坏星")!
  // So person A's own role in the pair is `leftRoleForRight` (what A acts as to B),
  // and person B's own role in the pair is `rightRoleForLeft` (what B acts as to A)!
  const leftRoleTitle = leftRoleForRight === "命" ? "命之星" : `${leftRoleForRight}星`;
  const rightRoleTitle = rightRoleForLeft === "命" ? "命之星" : `${rightRoleForLeft}星`;

  const directionSummary = type === "ming"
    ? `${leftName}（${left.mansion.name}）与 ${rightName}（${right.mansion.name}）互为「命之星」，同宿同频、如镜照影。`
    : `${leftName}（${left.mansion.name}）是 ${rightName} 的「${leftRoleTitle}」，${rightName}（${right.mansion.name}）是 ${leftName} 的「${rightRoleTitle}」。`;

  const distanceInsightMap: Record<XiuyaoDistance, string> = {
    same: "同宿零距离：底层思考逻辑和情绪软肋高度相似，极容易一秒懂彼此，也容易同时犯一样的倔。",
    yetai: "三分周天（相隔 9 宿）：不以近中远论疏密，天生自带「似曾相识」的默契与长期默然牵挂。",
    near: `近距离（相隔 ${stepDistance} 宿）：体感最直接、互动浓度最高，彼此的一句话就能迅速牵动情绪与行动力，适合勤沟通、留空间。`,
    mid: `中距离（相隔 ${stepDistance} 宿）：既有鲜明火花又保有理性缓冲，进退更有弹性，是公认最容易长期磨合舒服的刻度。`,
    far: `远距离（相隔 ${stepDistance} 宿）：节奏松弛、不易窒息内耗，常因跨圈层或阶段契机相逢，贵在主动制造交集与仪式感。`,
  };

  let vibeTagline = "";
  let coreDynamic = "";
  let leftAdvice = "";
  let rightAdvice = "";
  let highlights: string[] = [];
  let pitfalls: string[] = [];

  if (type === "anhuai") {
    const anPerson = leftRoleForRight === "安" ? leftName : rightName;
    const huaiPerson = leftRoleForRight === "坏" ? leftName : rightName;
    vibeTagline = distance === "near"
      ? "强磁拉扯 · 越磨越亮的宿命搭档"
      : distance === "mid"
        ? "势均力敌 · 推拉成长的深层吸引"
        : "跨界碰撞 · 彼此破局的清醒镜子";
    coreDynamic = `在安坏结构里，${anPerson}偏「安星」（提供稳定锚点、容易牵挂并照顾大局），${huaiPerson}偏「坏星」（打破旧习惯、推动突破与直击核心）。安坏并不是“谁克谁”，而是「定力」遇上「破局力」的高浓度化学反应。`;
    leftAdvice = leftRoleForRight === "安"
      ? `${leftName}（安星）面对${rightName}时不必一味迁就或独自憋情绪，把底线和真实需求摊开来说，反而更受尊重。`
      : `${leftName}（坏星）说话做事直击要害，记得在指出问题前先肯定对方的付出，能瞬间把对抗变成默契。`;
    rightAdvice = rightRoleForLeft === "安"
      ? `${rightName}（安星）稳得住情绪是最大优势，遇到拉扯时先稳住自己的生活节奏，别被一时情绪带偏。`
      : `${rightName}（坏星）自带破冰与推动力，多把这份锐气用来帮彼此做决定，而不是用在争一时输赢上。`;
    highlights = [
      `${shortTag}自带极强存在感与吸引力：初次深聊就很难忽略对方，彼此身上有自己最想突破的那一面。`,
      `${huaiPerson}（坏星）往往能点醒${anPerson}（安星）长期犹豫的盲区，而${anPerson}的沉稳又能接住${huaiPerson}的锋芒。`,
    ];
    pitfalls = [
      `情绪上头时容易陷入「一个想掌控节奏、一个偏要反向试探」的拉扯循环，小事容易被放大成态度问题。`,
      `${anPerson}（安星）如果长期默默忍让、${huaiPerson}（坏星）又习惯说话太直，很容易攒出隐形委屈。`,
    ];
  } else if (type === "rongqin") {
    const rongPerson = leftRoleForRight === "荣" ? leftName : rightName;
    const qinPerson = leftRoleForRight === "亲" ? leftName : rightName;
    vibeTagline = distance === "near"
      ? "如沐春风 · 像家人般安心的双向滋养"
      : distance === "mid"
        ? "温润相扶 · 越处越顺的长期贵人局"
        : "细水长流 · 久别重逢依旧亲切";
    coreDynamic = `荣亲是最具“家常暖意”的关系：${rongPerson}偏「荣星」（给对方带来启发、视野或情绪加分），${qinPerson}偏「亲星」（天然亲近、愿意照顾并给予信任）。在一起很少紧绷，像回到熟悉舒适区。`;
    leftAdvice = leftRoleForRight === "荣"
      ? `${leftName}（荣星）别把对方的体贴当成理所当然，偶尔主动给一点小惊喜或明确夸奖，关系会更热乎。`
      : `${leftName}（亲星）习惯先替对方考虑，也别忘了表达自己的偏好，好关系需要双向被照顾。`;
    rightAdvice = rightRoleForLeft === "荣"
      ? `${rightName}（荣星）多分享你的新想法与好资源，你的正向反馈对${leftName}特别有鼓舞作用。`
      : `${rightName}（亲星）真诚和陪伴是你的王牌，适当给彼此保留一点独立空间，亲近会更持久。`;
    highlights = [
      `${shortTag}几乎不需要破冰期：相处松弛自然，就算各自安静做事也不会觉得尴尬。`,
      `现实事务与日常合作上彼此护航意愿高，关键时刻往往是互相托底的「自家人」。`,
    ];
    pitfalls = [
      "因为太舒服、太少激烈冲突，久了容易进入「老夫老妻式平淡」，少了点主动表达与新鲜感。",
      "面对重大分歧时，双方可能为了维持和气而回避讨论，建议有小介意趁早温和说开。",
    ];
  } else if (type === "weicheng") {
    const weiPerson = leftRoleForRight === "危" ? leftName : rightName;
    const chengPerson = leftRoleForRight === "成" ? leftName : rightName;
    vibeTagline = distance === "near"
      ? "并肩成事 · 既看实力又带心动的拍档"
      : distance === "mid"
        ? "价值互补 · 越共事越默契的进阶组合"
        : "远望惊艳 · 跨界互旺的灵感搭子";
    coreDynamic = `危成主打「清醒、成长与成就彼此」：${chengPerson}偏「成星」（带来资源、方案、秩序或成就感），${weiPerson}偏「危星」（带来新鲜视角、审美活力与挑战刺激）。很多强强联合的伴侣与创业搭档都落在这个结构。`;
    leftAdvice = leftRoleForRight === "成"
      ? `${leftName}（成星）擅长给解决方案，记得在对方倾诉时先给情绪共鸣，再谈实操建议。`
      : `${leftName}（危星）直觉与灵感很棒，重要节点多听听对方的现实考量，能帮你少走很多弯路。`;
    rightAdvice = rightRoleForLeft === "成"
      ? `${rightName}（成星）你的靠谱与兑现能力最打动人，把共同目标拆成清晰小步，默契会直线上升。`
      : `${rightName}（危星）别怕表达依赖或欣赏，让对方看到你对这份关系的认真投入。`;
    highlights = [
      `${shortTag}特别适合「一起把一件事做成」：无论共同经营生活、攒钱还是做项目，都能激发出更强野心与效率。`,
      `欣赏点很实在——彼此看重对方的能力、审美或格局，属于会一起越来越好的组合。`,
    ];
    pitfalls = [
      "容易在不知不觉中进入「算账/权衡利弊」模式，忘了关系除了效率还需要松弛感与笨拙的温柔。",
      `${weiPerson}（危星）偶尔会觉得${chengPerson}（成星）太理性，而${chengPerson}有时会觉得${weiPerson}节奏飘忽，提前对齐预期最关键。`,
    ];
  } else if (type === "youshuai") {
    const youPerson = leftRoleForRight === "友" ? leftName : rightName;
    const shuaiPerson = leftRoleForRight === "衰" ? leftName : rightName;
    vibeTagline = distance === "near"
      ? "灵魂玩伴 · 聊到深夜也不累的同频知己"
      : distance === "mid"
        ? "松弛欢喜 · 互相充电的快乐源泉"
        : "君子之交 · 轻松自在的精神搭子";
    coreDynamic = `友衰是最有「趣味与精神共鸣」的结构：${youPerson}偏「友星」（带动氛围、给情绪价值与陪伴感），${shuaiPerson}偏「衰星」（更细腻敏感，容易接住梗也容易被细节牵动）。聊起兴趣爱好往往停不下来。`;
    leftAdvice = leftRoleForRight === "友"
      ? `${leftName}（友星）开心好玩是你们的强项，遇到现实琐事或承诺时多落到具体行动上，安全感会翻倍。`
      : `${leftName}（衰星）别自己偷偷脑补扣分，有介意的小事用轻松语气直接说出来，对方其实很愿意哄你。`;
    rightAdvice = rightRoleForLeft === "友"
      ? `${rightName}（友星）多留意对方没说出口的小情绪，关键时刻站出来扛事一次，胜过千句甜言蜜语。`
      : `${rightName}（衰星）保持你独特的品味和节奏，和对方一起把快乐延续到具体日常计划里。`;
    highlights = [
      `${shortTag}精神同频度极高：笑点、审美或聊天频道容易一拍即合，在一起很解压、不觉得累。`,
      `相处氛围轻盈不沉重，特别擅长在对方低谷时用幽默和陪伴把人拉出内耗。`,
    ];
    pitfalls = [
      "风平浪静时天下无双，但一旦面对枯燥的现实分工、金钱规划或外部压力，容易出现逃避或各自拖延。",
      "切忌只图开心而回避严肃对话——把关键责任说清楚，友衰同样能走得很稳很长久。",
    ];
  } else if (type === "yetai") {
    const yePerson = leftRoleForRight === "业" ? leftName : rightName;
    const taiPerson = leftRoleForRight === "胎" ? leftName : rightName;
    vibeTagline = "三分周天 · 似曾相识的深层羁绊";
    coreDynamic = `业胎在二十七宿中正好相隔 9 宿、三分周天：${yePerson}偏「业星」（往往先被触动、主动牵起线索或更有耐心守望），${taiPerson}偏「胎星」（自带天然吸引力与定调气场，让对方心甘情愿靠近）。两人常有“不用多说却懂彼此底色”的奇妙默契。`;
    leftAdvice = leftRoleForRight === "业"
      ? `${leftName}（业星）重情守诺是难得的品质，付出之余也要照顾好自己的边界与精力，关系才更平衡。`
      : `${leftName}（胎星）别把对方的默契和包容藏在心里不回应，多给明确的正向反馈，会让对方无比安心。`;
    rightAdvice = rightRoleForLeft === "业"
      ? `${rightName}（业星）你的细腻与坚持对方其实都看在眼里，学会把期待直白说出口，会少很多猜测。`
      : `${rightName}（胎星）偶尔主动迈出一步制造仪式感，能瞬间点亮你们之间长久积攒的深层信任。`;
    highlights = [
      "「业胎」自带极强的熟稔感：明明刚认识不久，聊起童年、价值观或人生困惑却像老友重逢。",
      "不靠高频粘腻维系，哪怕各自忙碌一段时间，真正遇到人生大事时彼此依然是最懂你的那个人。",
    ];
    pitfalls = [
      "因为太过默契，容易产生「你应该懂我」的隐性期待，一旦没猜中反而会闷闷不乐。",
      "容易在重大选择上互相迁就却都不先表态，遇大事记得主动摊牌对齐。",
    ];
  } else {
    vibeTagline = "同宿照影 · 世界上另一个自己";
    coreDynamic = `两人同落「${left.mansion.name}（${left.mansion.fullName}）」，互为「命之星」。你们像彼此的镜像——底层安全感来源、审美偏好、做事习惯甚至踩坑方式都惊人相似。`;
    leftAdvice = `${leftName}在对方身上看到的闪光点和让你皱眉的小毛病，往往也是你自己的写照，多一分温柔体谅就是善待自己。`;
    rightAdvice = `${rightName}不妨和对方约定「分工错位」，把相似的才华用在共同目标上，而不是在同一件小事上互较真。`;
    highlights = [
      `同为「${left.mansion.name}」：几乎不用解释前因后果，就能精准接住彼此的脑回路与情绪点。`,
      "审美、生活习惯和价值底线高度同频，在一起很有「同类相惜」的归属感。",
    ];
    pitfalls = [
      "优点重叠、盲区也重叠——遇到共同不擅长的环节容易一起拖延或一起固执。",
      "一旦同时情绪低落，别互相放大焦虑，先约定谁状态好一点就先拉另一方一把。",
    ];
  }

  return {
    left,
    right,
    offset,
    stepDistance,
    type,
    typeName,
    distance,
    distanceLabel,
    fullTitle,
    shortTag,
    seal,
    leftRoleForRight,
    rightRoleForLeft,
    leftRoleTitle,
    rightRoleTitle,
    directionSummary,
    vibeTagline,
    distanceInsight: distanceInsightMap[distance],
    coreDynamic,
    leftAdvice,
    rightAdvice,
    highlights,
    pitfalls,
  };
}
