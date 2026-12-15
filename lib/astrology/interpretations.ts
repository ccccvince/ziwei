import {
  HOUSE_THEMES,
  type AngleId,
  type AstroAspect,
  type HouseCusp,
  type NatalChart,
  type PlanetId,
  type PlanetPlacement,
} from "./engine.ts";

export type QuickReadItem = {
  key: string;
  tag: string;
  title: string;
  subtitle: string;
  body: string;
  copyText: string;
};

const SIGN_STYLE: Record<string, { core: string; sun: string; moon: string; asc: string }> = {
  aries: {
    core: "直率果敢、先发制人、重行动力与开辟感",
    sun: "核心意志偏向直接行动与开辟新局，遇到机会更愿先迈出第一步，靠真实体验建立自信。",
    moon: "情绪来得快也去得快，最需要坦率沟通与即时反馈，闷着不说反而容易烦躁。",
    asc: "给人利落、精神、带点冲劲的第一印象，遇事习惯迎面解决而不是绕弯观望。",
  },
  taurus: {
    core: "沉稳务实、讲究质感、重安全感与长期积累",
    sun: "核心目标追求踏实可见的成果与生活质感，慢热但耐力极强，认准的事很少半途而废。",
    moon: "内在安全感来自稳定节奏、舒适环境与可预期承诺，不喜欢突如其来的剧烈变故。",
    asc: "举止从容温和、不疾不徐，自带令人放心的稳重气场与好品味。",
  },
  gemini: {
    core: "灵动好奇、善于连接信息与多视角思考",
    sun: "生命活力来自不断学习、交流与跨界探索，擅长把复杂概念拆解得轻巧易懂。",
    moon: "情绪需要通过表达、聊天或阅读来消化，保持新鲜刺激与思维流动会让你状态最好。",
    asc: "外在显得机敏健谈、有亲和力，初见就能很快找到共同话题。",
  },
  cancer: {
    core: "细腻护短、共情力强、重视归属与情感根基",
    sun: "自我价值常与守护重要的人、经营温暖领地相连，外表温和而内核极有韧性。",
    moon: "入庙之月，感受力与记忆力极其敏锐，情绪安全感取决于信任圈层的温度与边界。",
    asc: "自带柔和亲切、懂得照顾人的气质，对陌生环境会先观察确认安全再敞开。",
  },
  leo: {
    core: "明朗大方、重尊严与创造力、自带舞台感",
    sun: "入庙太阳，天然渴望在擅长的舞台上发光并获得真诚认可，重情重义且慷慨。",
    moon: "内心需要被明确欣赏与重视，被敷衍会很受伤，一旦被信任便会全力护航。",
    asc: "气场舒展、辨识度高，哪怕安静坐着也容易成为人群中先被注意到的焦点。",
  },
  virgo: {
    core: "细致克制、注重方法秩序与实用落地",
    sun: "追求把事情打磨到精准好用，擅长复盘细节、优化流程，用专业能力赢得底气。",
    moon: "情绪容易在杂乱失控时紧绷，把待办理顺、把小事做好能立刻带来安定感。",
    asc: "给人清爽干练、观察入微、言谈有分寸的印象，做事讲究条理与靠谱。",
  },
  libra: {
    core: "优雅平衡、重视审美与关系中的公平感",
    sun: "擅长在多元立场之间寻找最优解，重视合作默契、审美氛围与体面沟通。",
    moon: "渴望和谐愉悦的相处环境，面对粗暴冲突会本能回避，需要学会先照顾自己立场。",
    asc: "言行得体、好相处且重视形象美感，天然拥有良好的人际润滑力。",
  },
  scorpio: {
    core: "深邃专注、洞察本质、重绝对信任与蜕变",
    sun: "不满足于表面寒暄，习惯一眼看透事物底牌，认准目标后能爆发极强韧性与定力。",
    moon: "情感浓度高、边界分明，不轻易交付真心，一旦认定便极重忠诚与深度联结。",
    asc: "自带沉静克制与神秘感，眼神专注，让人觉得你城府稳重、不易被糊弄。",
  },
  sagittarius: {
    core: "开阔坦荡、崇尚自由视野与意义探索",
    sun: "核心动力来自拓展边界、追求更高视野与真实体验，最怕被琐碎条框困死。",
    moon: "情绪在空间感与乐观信念里最舒展，遇到低谷时换个环境或读一本好书往往立刻回血。",
    asc: "显得爽朗大气、有活力，聊天自带幽默感与向往远方的感染力。",
  },
  capricorn: {
    core: "克制自律、看重长期结构与现实担当",
    sun: "越到关键节点越沉得住气，习惯用时间、纪律与硬实力换取长期稳固的成就。",
    moon: "习惯先扛住责任再处理情绪，容易对自己要求过严，允许自己偶尔示弱会更松弛。",
    asc: "给人成熟可靠、有分寸感与专业度的印象，往往显得比同龄人更早熟笃定。",
  },
  aquarius: {
    core: "独立清醒、重视原创理念与社群理想",
    sun: "不喜盲从陈规，习惯站在更宏观客观的视角审视问题，看重精神独立与同频伙伴。",
    moon: "需要充足的个人空间来整理情绪，面对过度黏腻的控制会本能后退。",
    asc: "自带清爽疏离的独特风格，想法常出人意料，对新观念接受度极高。",
  },
  pisces: {
    core: "敏锐包容、富有想象力与细腻直觉",
    sun: "共情与艺术感知力出色，善于在流动变化中捕捉灵感，适合留出独处沉淀空间。",
    moon: "像海绵一样容易感知环境情绪，建立清晰的情绪边界与作息节奏能极大提升能量。",
    asc: "外在柔和梦幻、亲和力强，带着温和治愈的气息，让人愿意向你倾诉。",
  },
};

const PLANET_ROLE: Record<PlanetId, string> = {
  sun: "核心意志、自我认同与人生主舞台",
  moon: "内在安全感、情绪本能与潜意识需求",
  mercury: "思维逻辑、表达风格与信息处理方式",
  venus: "审美偏好、情感吸引与亲密相处方式",
  mars: "行动力、竞争节奏与释放压力的出口",
  jupiter: "扩张机会、视野格局与顺势成长的领域",
  saturn: "现实责任、磨砺课题与长期筑基的柱石",
  uranus: "革新突破、独立个性与意料之外的转折",
  neptune: "理想灵感、艺术共情与需要保持清醒的边界",
  pluto: "深层转化、极致专注与破旧立新的力量",
  northNode: "今生值得主动迈出舒适区、向外拓展的成长方向",
  southNode: "天生驾轻就熟的惯性模式与过往经验底座",
  chiron: "敏感易触动的成长痛点，也是同理他人与疗愈专长所在",
  lilith: "不愿被驯化的原始自我边界与真实欲望表达",
  fortune: "顺应昼夜节律时最容易感到顺手、得助的现实福泽落点",
};

const ASPECT_EXPLAIN: Record<string, string> = {
  conjunction: "两股行星特质紧密叠加、同频放大，既是最鲜明的核心特征，也最容易一体两面。",
  trine: "120° 和谐流转，天赋与资源配合自然省力，主动放大运用能事半功倍。",
  sextile: "60° 协作契机，需要你主动伸手衔接，一旦付诸行动就能打开新局面。",
  square: "90° 动态张力，两方诉求彼此拉扯，虽有磨合压力，却是推动现实突破的最强引擎。",
  opposition: "180° 对望镜照，常在「自我与外界 / 理性与情绪」之间寻找动态平衡点。",
  quincunx: "150° 错位微调，两星逻辑迥异，需要通过反复试错找到兼顾彼此的独特做法。",
  semisquare: "45° 细微摩擦，平时不易察觉，积攒到临界点会催促你调整习惯。",
  sesquiquadrate: "135° 阶段性卡点，提醒你在推进计划时预留缓冲与复核空间。",
};

export function explainPlanetPlacement(planet: PlanetPlacement): QuickReadItem {
  const signMeta = SIGN_STYLE[planet.sign.id];
  const houseMeta = HOUSE_THEMES[planet.house - 1];
  const role = PLANET_ROLE[planet.id];
  let signLine = `落入${planet.sign.name}，呈现「${signMeta.core}」的表达底色。`;
  if (planet.id === "sun") signLine = signMeta.sun;
  else if (planet.id === "moon") signLine = signMeta.moon;

  const dignityNote =
    planet.dignity === "domicile"
      ? "古典状态下为「入庙」，能量顺畅自主、发挥稳定。"
      : planet.dignity === "exaltation"
        ? "古典状态下为「入旺（擢升）」，特质被显著托举放大。"
        : planet.dignity === "detriment"
          ? "古典状态下为「失势」，更需通过后天方法与环境配合把特质磨亮。"
          : planet.dignity === "fall"
            ? "古典状态下为「落陷」，起点阻力较大，但一旦磨透往往更具深度与反差魅力。"
            : "";

  const retroNote = planet.retrograde ? "本命呈逆行（R），能量更倾向内在沉淀、反复校准后再向外表达。" : "";
  const body = `${planet.name}主管「${role}」。${signLine} 落入${houseMeta.name}，重心落在${houseMeta.keyword}。${dignityNote}${retroNote}`;

  return {
    key: `planet-${planet.id}`,
    tag: `${planet.glyph} ${planet.name}${planet.retrograde ? " R" : ""}`,
    title: `${planet.name}落${planet.sign.name} · 第 ${planet.house} 宫`,
    subtitle: `${planet.fullPosition} · ${planet.dignityLabel !== "—" ? `${planet.dignityLabel} · ` : ""}${planet.ruledHouses.length ? `掌管第 ${planet.ruledHouses.join("/")} 宫` : houseMeta.name}`,
    body,
    copyText: `【${planet.name}】${planet.fullPosition}（第${planet.house}宫${planet.retrograde ? "·逆行" : ""}${planet.dignityLabel !== "—" ? `·${planet.dignityLabel}` : ""}）：${body}`,
  };
}

export function explainAngle(angleId: AngleId, chart: NatalChart): QuickReadItem {
  const angle = chart.angles[angleId];
  const signMeta = SIGN_STYLE[angle.sign.id];
  if (angleId === "asc") {
    const body = `${signMeta.asc} 古典命主星为${chart.chartRuler.traditional.name}（落第 ${chart.chartRuler.traditional.house} 宫），说明人生主轴与能量投入会自然向第 ${chart.chartRuler.traditional.house} 宫领域倾斜。`;
    return {
      key: "angle-asc",
      tag: "AC 上升点",
      title: `上升${angle.sign.name}（第一宫起点）`,
      subtitle: `${angle.fullPosition} · 命主星 ${chart.chartRuler.modern.name} 飞入第 ${chart.chartRuler.modern.house} 宫`,
      body,
      copyText: `【上升 ASC】${angle.fullPosition}：${body}`,
    };
  }
  if (angleId === "mc") {
    const body = `中天（MC）落在${angle.sign.name}，代表你向往的公众角色、事业风格与长期代表作方向：以「${signMeta.core}」的方式在社会舞台上建立辨识度。`;
    return {
      key: "angle-mc",
      tag: "MC 中天",
      title: `中天${angle.sign.name}（事业天顶）`,
      subtitle: `${angle.fullPosition} · 第十宫宫主星 ${chart.houses[9].rulerName} 飞第 ${chart.houses[9].rulerHouse} 宫`,
      body,
      copyText: `【中天 MC】${angle.fullPosition}：${body}`,
    };
  }
  if (angleId === "dsc") {
    const body = `下降点（DSC）落在${angle.sign.name}，反映你在亲密关系与深度合作中最容易被吸引、也最看重的互补特质：带有「${signMeta.core}」色彩的伙伴能与你形成鲜明镜照。`;
    return {
      key: "angle-dsc",
      tag: "DC 下降点",
      title: `下降${angle.sign.name}（关系轴点）`,
      subtitle: `${angle.fullPosition} · 第七宫宫主星 ${chart.houses[6].rulerName} 飞第 ${chart.houses[6].rulerHouse} 宫`,
      body,
      copyText: `【下降 DSC】${angle.fullPosition}：${body}`,
    };
  }
  const body = `天底（IC）落在${angle.sign.name}，指向你最私密的内心根基、居家氛围与回血方式：在「${signMeta.core}」的家庭或私人空间里最能卸下防备。`;
  return {
    key: "angle-ic",
    tag: "IC 天底",
    title: `天底${angle.sign.name}（内心根基）`,
    subtitle: `${angle.fullPosition} · 第四宫宫主星 ${chart.houses[3].rulerName} 飞第 ${chart.houses[3].rulerHouse} 宫`,
    body,
    copyText: `【天底 IC】${angle.fullPosition}：${body}`,
  };
}

export function explainHouse(cusp: HouseCusp, chart: NatalChart): QuickReadItem {
  const theme = HOUSE_THEMES[cusp.house - 1];
  const signMeta = SIGN_STYLE[cusp.sign.id];
  const rulerTargetTheme = HOUSE_THEMES[cusp.rulerHouse - 1];
  const inside = cusp.planetsInHouse
    .map((id) => chart.planets.find((p) => p.id === id)?.name)
    .filter(Boolean);
  const insideStr = inside.length ? `宫内落有${inside.join("、")}，该领域事件感与存在感明显增强。` : "宫内暂无主要行星，主要通过宫头星座与宫主星飞宫来运作。";
  const body = `${theme.name}掌管「${theme.keyword}」。宫头落${cusp.sign.name}，处事风格偏「${signMeta.core}」；宫主星${cusp.rulerName}飞入第 ${cusp.rulerHouse} 宫，将本宫议题与「${rulerTargetTheme.keyword}」紧密串联。${insideStr}`;
  return {
    key: `house-${cusp.house}`,
    tag: `第 ${cusp.house} 宫`,
    title: `${theme.name} · ${cusp.sign.name}`,
    subtitle: `宫头 ${cusp.sign.name} ${cusp.formattedDegree} · 宫主星 ${cusp.rulerName} 飞第 ${cusp.rulerHouse} 宫`,
    body,
    copyText: `【${theme.name}】${cusp.sign.name} ${cusp.formattedDegree}：${body}`,
  };
}

export function explainAspect(aspect: AstroAspect): QuickReadItem {
  const base = ASPECT_EXPLAIN[aspect.type] ?? "两颗星体形成显著几何相位，彼此产生长期联动。";
  const timing = aspect.applying === true ? "（入相：趋势正在加深聚集）" : aspect.applying === false ? "（出相：经验已较熟稔内化）" : "";
  const body = `${aspect.pointAName}与${aspect.pointBName}形成${aspect.name}（实际夹角 ${aspect.actualAngle}°，容许度 ${aspect.orbFormatted}）${timing}。${base}`;
  return {
    key: `aspect-${aspect.id}`,
    tag: `${aspect.glyph} ${aspect.name}`,
    title: `${aspect.pointAGlyph} ${aspect.pointAName} ${aspect.glyph} ${aspect.pointBGlyph} ${aspect.pointBName}`,
    subtitle: `容许度 ${aspect.orbFormatted} · ${aspect.nature === "major_harmony" ? "和谐相位" : aspect.nature === "major_tension" ? "张力相位" : aspect.nature === "major_fusion" ? "合相融合" : "次要相位"}`,
    body,
    copyText: `【${aspect.pointAName}${aspect.name}${aspect.pointBName}】容许度 ${aspect.orbFormatted}：${base}`,
  };
}

export function buildQuickReadingCards(chart: NatalChart): QuickReadItem[] {
  const sun = chart.planets.find((p) => p.id === "sun")!;
  const moon = chart.planets.find((p) => p.id === "moon")!;
  const cards: QuickReadItem[] = [
    explainPlanetPlacement(sun),
    explainPlanetPlacement(moon),
    explainAngle("asc", chart),
    explainAngle("mc", chart),
  ];

  // Add tightest major aspect
  const topAspect = chart.aspects.find((a) => a.nature !== "minor");
  if (topAspect) {
    cards.push(explainAspect(topAspect));
  }

  // Add dominant element & pattern summary
  const sortedEl = Object.values(chart.balance.elements).sort((a, b) => b.count - a.count);
  const topEl = sortedEl[0];
  const lowEl = sortedEl[sortedEl.length - 1];
  const patternLine = chart.patterns.length
    ? `盘面检出 ${chart.patterns.map((p) => `「${p.name}」`).join("、")}，构成整张盘最集中的能量聚焦点。`
    : "盘面各行星分布相对舒展，没有过度偏向单一角落，适应面较宽。";
  const balanceBody = `十颗主行星中以${topEl.label}占比最高（${topEl.count} 星 / ${topEl.percent}%），${lowEl.label}相对偏少（${lowEl.count} 星）。${patternLine}`;
  cards.push({
    key: "overview-balance",
    tag: "结构总览",
    title: `${topEl.label}主导 · ${chart.sect === "day" ? "日生盘" : "夜生盘"}`,
    subtitle: `${chart.zodiacName} · ${chart.houseSystemName}`,
    body: balanceBody,
    copyText: `【盘面结构】${balanceBody}`,
  });

  return cards;
}
