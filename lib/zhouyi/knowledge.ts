export type ZhouyiKnowledgeEntry = {
  id: string;
  group: "起卦口径" | "读卦方法" | "八卦象义" | "重点卦补充" | "解读边界";
  title: string;
  source: string;
  keywords: string[];
  content: string;
};

export const ZHOUYI_KNOWLEDGE_ENTRIES: ZhouyiKnowledgeEntry[] = [
  {
    id: "DOC-YI-01",
    group: "起卦口径",
    title: "六爻从下往上排列",
    source: "用户提供的《倪海厦讲易经笔记》Word 网页存档整理",
    keywords: ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻", "顺序", "六爻"],
    content: "一卦六爻按初爻、二爻、三爻、四爻、五爻、上爻由下往上排列。三枚铜钱的六次结果也必须按这个顺序记录，不能把第一次投币放到最上面。",
  },
  {
    id: "DOC-YI-02",
    group: "读卦方法",
    title: "卦看处境，爻看阶段",
    source: "用户提供的《倪海厦讲易经笔记》Word 网页存档整理",
    keywords: ["时机", "阶段", "处境", "什么时候", "进展", "变化", "爻"],
    content: "本卦先描述所问事情的整体处境，具体爻位再提示事情走到哪个阶段以及此阶段应留意的条件。解读时应把卦辞和动爻放回用户的问题，不能脱离现实只报吉凶。",
  },
  {
    id: "DOC-YI-03",
    group: "读卦方法",
    title: "内卦与外卦",
    source: "用户提供的《倪海厦讲易经笔记》Word 网页存档整理",
    keywords: ["上卦", "下卦", "内卦", "外卦", "环境", "自己", "内部", "外部"],
    content: "下三爻组成内卦，可用来观察内部动因、起点或自身做法；上三爻组成外卦，可用来观察外部条件、后续表现或环境压力。属于组织卦象信息的视角划分，具体人事对应仍须结合所问问题核实。",
  },
  {
    id: "DOC-YI-04",
    group: "读卦方法",
    title: "本卦、动爻与变卦分工",
    source: "用户提供的《倪海厦讲易经笔记》Word 网页存档整理",
    keywords: ["本卦", "动爻", "变卦", "变化", "取用", "老阴", "老阳"],
    content: "本卦说明当前结构，动爻指出正在变化的环节，变卦用于观察条件改变后的方向。三者应按页面给出的取用规则分配主次，不能只看变卦，也不能忽略动爻。",
  },
  {
    id: "DOC-YI-05",
    group: "八卦象义",
    title: "八卦的基础动作",
    source: "用户提供的《倪海厦讲易经笔记》Word 网页存档整理",
    keywords: ["乾", "坤", "震", "巽", "坎", "离", "艮", "兑", "八卦"],
    content: "乾可观察主动、承担与持续；坤可观察承接、配合与包容；震偏启动和行动；巽偏进入、沟通与渐进；坎偏风险与反复；离偏辨识、依附与显现；艮偏停止和边界；兑偏交流、协商与愉悦。组合卦要结合上下位置，不能把单一象义直接当结论。",
  },
  {
    id: "DOC-YI-06",
    group: "读卦方法",
    title: "把象转成可验证条件",
    source: "用户提供的《倪海厦讲易经笔记》Word 网页存档整理",
    keywords: ["卦象", "建议", "行动", "项目", "工作", "关系", "现实"],
    content: "解卦应把抽象卦象转成现实可核对的条件，例如信息是否完整、职责是否清楚、资源是否到位、是否需要等待或止步。先核对条件，再给行动顺序，不用图象替代事实。",
  },
  {
    id: "DOC-YI-07",
    group: "重点卦补充",
    title: "乾卦的阶段重点",
    source: "用户提供的《倪海厦讲易经笔记》Word 网页存档摘要",
    keywords: ["乾为天", "乾卦", "潜龙", "见龙", "飞龙", "亢龙"],
    content: "乾卦可按六个阶段理解主动承担的分寸：初期先积累，中段在实践和责任中保持谨慎，居于主导位置后仍需向下了解实际情况；走到过度扩张或只信自己时，风险来自失去反馈与支持。",
  },
  {
    id: "DOC-YI-08",
    group: "重点卦补充",
    title: "坤卦的阶段重点",
    source: "用户提供的《倪海厦讲易经笔记》Word 网页存档摘要",
    keywords: ["坤为地", "坤卦", "履霜", "直方大", "含章", "黄裳"],
    content: "坤卦重在承接、配合与持续完成。柔顺之中自有原则与分寸：初期要尽早识别小问题，中段把事情做实并控制表达时机，承担更大责任时保持谦逊、尊重专业意见，同时保留必要边界。",
  },
  {
    id: "DOC-YI-09",
    group: "重点卦补充",
    title: "屯卦的阶段重点",
    source: "用户提供的《倪海厦讲易经笔记》Word 网页存档摘要",
    keywords: ["水雷屯", "屯卦", "开始", "创业", "新项目", "困难", "盘桓"],
    content: "屯卦用于观察事情刚开始、信息不足而又想行动的局面。核心是先稳住基本条件、建立支持关系、分小步验证；在权责和信息尚未清楚时，不宜一次做过大的改变。",
  },
  {
    id: "DOC-YI-10",
    group: "解读边界",
    title: "课程笔记与经典原文分层",
    source: "知微知识库整理规范",
    keywords: ["原文", "卦辞", "爻辞", "倪海厦", "卦图", "笔记", "来源"],
    content: "页面中的卦辞、爻辞属于经典文本层；卦图说明和 Word 网页存档属于后来的解释层。回答可以用解释层帮助理解，但必须标明是补充观点，不得伪装成《易经》原文或倪海厦逐字原话。",
  },
];

const ALWAYS_INCLUDED = new Set(["DOC-YI-01", "DOC-YI-02", "DOC-YI-03", "DOC-YI-04", "DOC-YI-06", "DOC-YI-10"]);

export function selectZhouyiKnowledge(question: string, chartText: string, limit = 8) {
  const haystack = `${question}\n${chartText}`;
  return ZHOUYI_KNOWLEDGE_ENTRIES
    .map((entry) => ({
      entry,
      score: entry.keywords.reduce((total, keyword) => total + (haystack.includes(keyword) ? 2 : 0), ALWAYS_INCLUDED.has(entry.id) ? 1 : 0),
    }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(({ entry }) => entry);
}

export function formatZhouyiKnowledge(entries: ZhouyiKnowledgeEntry[]) {
  return entries.map((entry) => `[${entry.id}] ${entry.title}\n资料层级：${entry.group}\n来源：${entry.source}\n${entry.content}`).join("\n\n");
}
