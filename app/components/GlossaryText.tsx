"use client";

import { useMemo } from "react";
import { ZIWEI_GLOSSARY } from "../../lib/ziwei/glossary";

export type GlossaryChartType = "ziwei" | "bazi" | "zhouyi";

const BAZI_GLOSSARY: Record<string, string> = {
  日主: "出生日的天干，即代表命主本人的核心坐标。",
  月令: "出生月份的地支，决定季节气候与五行基础旺衰。",
  十神: "以日干为中心与其他天干地支推导出的十种关系代号（比劫、食伤、财星、官杀、印星）。",
  藏干: "地支内部潜藏的天干，分本气、中气与余气。",
  通根: "天干在地支藏干中见到同类五行，如同树苗有根支撑。",
  透干: "地支藏干同时出现在天干位置，使该五行与十神更容易直接发挥。",
  调候: "依据寒暖燥湿的季节失衡，补足相应气候要素（如冬需暖、夏需润）。",
  大运: "每十年一换的阶段运势柱，与原局、流年共同作用。",
  流年: "代表具体某一年的干支，负责当年外部触发与兑现。",
  岁运并临: "流年干支与当前大运干支完全相同，该年阶段变化与触发通常较为集中。",
};

const ZHOUYI_GLOSSARY: Record<string, string> = {
  本卦: "本次起卦最直接呈现当前处境的初始六爻卦象。",
  变卦: "本卦中老阴、老阳发动后变化形成的新卦象，用于观察后续走向。",
  动爻: "起卦得到 6（老阴）或 9（老阳）的位置，是当前局势正在变化的关键点。",
  互卦: "取本卦二三四爻与三四五爻重新组合而成的过程卦，反映事情推进中的内在牵连。",
  错卦: "将本卦六爻全部阴阳反转后的对照卦象，用于从反面视角核对盲点。",
  综卦: "将本卦上下倒置后的对照卦象，用于观察换位思考或局势翻转后的形态。",
};

const DICTIONARIES: Record<GlossaryChartType, { map: Record<string, string>; pattern: RegExp }> = {
  ziwei: buildDictionary(ZIWEI_GLOSSARY),
  bazi: buildDictionary(BAZI_GLOSSARY),
  zhouyi: buildDictionary(ZHOUYI_GLOSSARY),
};

function buildDictionary(map: Record<string, string>) {
  const terms = Object.keys(map).sort((left, right) => right.length - left.length);
  const pattern = new RegExp(`(${terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g");
  return { map, pattern };
}

export default function GlossaryText({
  value,
  chartType = "ziwei",
}: {
  value: string;
  chartType?: GlossaryChartType;
}) {
  const parts = useMemo(() => {
    const dict = DICTIONARIES[chartType] ?? DICTIONARIES.ziwei;
    const tokens = value.split(dict.pattern);
    const seen = new Set<string>();
    return tokens.map((token, index) => {
      const definition = dict.map[token];
      if (!definition || seen.has(token)) return token;
      seen.add(token);
      return (
        <span className="glossary-term" tabIndex={0} data-def={definition} key={`${token}-${index}`}>
          {token}
        </span>
      );
    });
  }, [value, chartType]);

  return <>{parts}</>;
}
