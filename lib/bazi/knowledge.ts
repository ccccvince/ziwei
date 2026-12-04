export type BaziKnowledgeEntry = {
  id: string;
  group: "排盘口径" | "命局结构" | "运限" | "解读边界";
  title: string;
  source: string;
  keywords: string[];
  content: string;
};

export const BAZI_KNOWLEDGE_ENTRIES: BaziKnowledgeEntry[] = [
  {
    id: "BZ-01",
    group: "排盘口径",
    title: "四柱以节气定年月",
    source: "子平法通行规则；jinchenma94/bazi-skill（MIT）整理",
    keywords: ["四柱", "年柱", "月柱", "立春", "节气", "排盘"],
    content: "八字年柱通常以立春交节点分界，月柱以十二节分月，不以农历初一直接分月。出生在节气交接附近时，应保留具体出生分钟并提示月柱可能受交节时刻影响。",
  },
  {
    id: "BZ-02",
    group: "排盘口径",
    title: "晚子时与地方时",
    source: "子平法通行口径；lunar-typescript 计算说明",
    keywords: ["子时", "23点", "时辰", "真太阳时", "经度", "出生地"],
    content: "23时后的换日口径在不同传承中并不完全一致，应明确采用当日或次日日柱。真太阳时应在当地标准时间上同时加入出生地经度相对东经120°的时差与当日均时差；本工具按分钟近似换算，节气交界或时辰边界附近仍应核对出生地、时区和更精确的天文历算。",
  },
  {
    id: "BZ-03",
    group: "命局结构",
    title: "先看日主与月令",
    source: "《滴天髓》《子平真诠》通行框架；bazi-skill（MIT）摘要",
    keywords: ["日主", "月令", "旺衰", "身强", "身弱", "得令", "根气"],
    content: "日干是观察中心，月支体现出生季节。判断旺衰需同时检查得令、根气、透干、合冲和整体流通，不能只按五行数量多少判定，也不能见到某一五行少就直接说缺什么。",
  },
  {
    id: "BZ-04",
    group: "命局结构",
    title: "十神是相对关系",
    source: "《渊海子平》十神体系；bazi-skill（MIT）表格",
    keywords: ["十神", "比肩", "劫财", "食神", "伤官", "财", "官", "杀", "印"],
    content: "十神由其他天干与日干之间的生克和阴阳关系推导。解释时要说明它出现在哪一柱、是否透干、是否得根以及与其他十神怎样配合，不以单个十神直接判断性格或事件。",
  },
  {
    id: "BZ-05",
    group: "命局结构",
    title: "藏干与五行分布",
    source: "子平藏干表；bazi-skill（MIT）整理",
    keywords: ["藏干", "五行", "缺", "木", "火", "土", "金", "水"],
    content: "地支内部含本气、中气和余气，权重不同。页面中的五行比例只用于展示字面结构，尚未加入季节旺衰、透干、根气和合化条件，因此不能直接当作喜用神结论。",
  },
  {
    id: "BZ-06",
    group: "命局结构",
    title: "合冲刑害先列成立证据",
    source: "《三命通会》干支关系框架；china-testing/bazi 功能结构参考",
    keywords: ["合", "冲", "刑", "害", "破", "三合", "三会", "关系"],
    content: "看到合、冲、刑、害或破时，先列明是哪两柱或哪三支构成，再结合月令、透干和全局判断作用。天干相合须结合月令与全局条件判断是否合化，三合三会也要检查字是否齐全及季节条件。",
  },
  {
    id: "BZ-07",
    group: "命局结构",
    title: "格局与用神不机械套用",
    source: "《子平真诠》《神峰通考》通行框架；bazi-skill（MIT）摘要",
    keywords: ["格局", "用神", "喜神", "忌神", "调候", "扶抑", "通关"],
    content: "格局、调候、扶抑与通关是不同观察角度。只有当前结构化数据足以支持时才讨论格局和用神；证据不足应明确说明，不根据五行柱状图自动给出喜忌、颜色、方位或职业结论。",
  },
  {
    id: "BZ-08",
    group: "运限",
    title: "大运顺逆与起运",
    source: "子平大运通行规则；lunar-typescript 节气算法",
    keywords: ["大运", "起运", "顺排", "逆排", "交运", "年龄"],
    content: "大运一般按阳年男、阴年女顺排，阴年男、阳年女逆排，并由出生时刻到前后节气的距离折算起运时间。解读时应同时写明大运干支、起止年份和年龄口径。",
  },
  {
    id: "BZ-09",
    group: "运限",
    title: "流年须与原局和大运同看",
    source: "《千里命稿》运年分析框架；bazi-skill（MIT）摘要",
    keywords: ["流年", "今年", "明年", "近三年", "事业", "感情", "财运"],
    content: "流年只是当年的触发层，需结合原局和大运共同判断。先列出流年干支与原局、大运形成的明确关系，再描述较可能出现的主题，不给出必然事件和精确日期。",
  },
  {
    id: "BZ-10",
    group: "解读边界",
    title: "传统文化解读边界",
    source: "知微产品安全规范",
    keywords: ["健康", "疾病", "投资", "婚姻", "离婚", "死亡", "灾祸", "怀孕"],
    content: "八字属于传统文化研究与自我观察，是辅助认识规律的视角。健康、法律和投资问题只提供一般性提醒；不判断死亡、灾祸、疾病、怀孕、离婚、暴富等具体事件必然发生。",
  },
  {
    id: "BZ-11",
    group: "命局结构",
    title: "十神组合与柱位域",
    source: "《渊海子平》《子平真诠》整理",
    keywords: ["十神", "伤官", "食神", "官杀", "印星", "财星", "比劫", "组合", "pillarDomains"],
    content: "判断十神需结合所在柱位与配合关系：食伤配印或食伤生财、杀印相生或官印相生各自对应不同的表达、资源与承压方式；年柱重早年与家境底座，月柱重成长环境与事业入口，日支重自身与配偶互动，时柱重产出、后代与晚年着力点。",
  },
  {
    id: "BZ-12",
    group: "命局结构",
    title: "寒暖燥湿与调候观察",
    source: "《神峰通考》《穷通宝鉴》框架整理",
    keywords: ["寒暖", "燥湿", "调候", "季节", "冬", "夏", "水", "火"],
    content: "月令同时反映气候与寒暖燥湿：冬季水旺木寒宜见火暖局，夏季火炎土燥宜见水润局。调候应结合四柱透干与通根强弱一并说明，不可仅凭单项温度词直接断吉凶。",
  },
  {
    id: "BZ-13",
    group: "运限",
    title: "大运流年交互与岁运并临",
    source: "子平运限分析规则",
    keywords: ["大运", "流年", "岁运并临", "引动", "近三年", "nextThreeYears", "activeLuckAnalysis"],
    content: "大运管十年阶段格局，流年管当年外部引动。大运与流年干支相同（岁运并临）或同时冲合原局日支、月令时，对应生活环境与重心变化较明显，须回到日主承压能力与原局十神去留说明具体影响。",
  },
  {
    id: "BZ-14",
    group: "命局结构",
    title: "八字合盘交叉比较原则",
    source: "知微合盘分析框架",
    keywords: ["合盘", "伴侣", "双方", "synastry", "日支", "互补"],
    content: "八字合盘须先分别说明甲、乙双方的日主、月令、日支与当前大运，再逐条核对跨盘天干五合与地支六合冲刑害，重点判断双方沟通习惯、节奏是否同频与现实分工建议，不输出匹配分数。",
  },
  {
    id: "BZ-15",
    group: "命局结构",
    title: "据四柱与大运直断命主信息",
    source: "知微八字直陈分析流程",
    keywords: ["命主", "画像", "前事", "性格", "得令", "通根", "透干", "nativeSummary", "luckTimeline"],
    content: "据八字直断命主信息的步骤：一、先核对性别、年龄与月令，看日主是否得令及各柱通根透干情况；二、由月柱与透干主导十神判断其做事风格、进取或求稳倾向；三、由日支与四柱域判断家庭背景底座与关系焦点；四、对照前几步已过与当前大运十神，验证过往阶段变动与目前状态。",
  },
];

const BAZI_PORTRAIT_PATTERN = /命主|画像|前事|定盘|性格|什么样的人|判断命主/;

export function selectBaziKnowledge(question: string, chartText: string, limit = 6) {
  const haystack = `${question} ${chartText}`;
  const isPortrait = BAZI_PORTRAIT_PATTERN.test(question);
  const ranked = BAZI_KNOWLEDGE_ENTRIES.map((entry) => ({
    entry,
    score:
      entry.keywords.reduce((score, keyword) => score + (haystack.includes(keyword) ? 2 : 0), 0)
      + (entry.group === "排盘口径" ? 1 : 0)
      + (isPortrait && ["BZ-15", "BZ-11", "BZ-03", "BZ-04", "BZ-13"].includes(entry.id) ? 8 : 0),
  })).sort((left, right) => right.score - left.score);
  const selected = ranked.filter((item) => item.score > 0).slice(0, limit).map((item) => item.entry);
  const boundary = BAZI_KNOWLEDGE_ENTRIES.find((entry) => entry.id === "BZ-10");
  if (boundary && !selected.includes(boundary)) selected.push(boundary);
  return selected.slice(0, limit);
}

export function formatBaziKnowledge(entries: BaziKnowledgeEntry[]) {
  return entries.map((entry) => `[${entry.id}] ${entry.title}\n来源：${entry.source}\n${entry.content}`).join("\n\n");
}
