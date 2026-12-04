export type KnowledgeEntry = {
  id: string;
  school: "倪派" | "通行三合派补充" | "开源格局库补充";
  source: string;
  pages: string;
  keywords: string[];
  content: string;
};

export const KNOWLEDGE_ENTRIES: KnowledgeEntry[] = [
  {
    id: "NH-01",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第4页",
    keywords: ["整体", "命格", "方法", "化解", "人生", "建议"],
    content: "解盘的目的在于认识趋势后调整环境与行为。命、地、人三方面应合看，回答应落到可执行的选择，不把命盘说成不可改变的判决。",
  },
  {
    id: "NH-02",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第4-5页",
    keywords: ["十二宫", "命宫", "事业", "官禄", "财帛", "迁移", "夫妻", "福德", "朋友", "田宅", "子女", "父母", "兄弟", "疾厄"],
    content: "命宫看先天格局、个性和行为模式；财帛宫偏资源与经营；官禄宫偏职责与组织位置；迁移宫看外部环境；夫妻宫需与福德宫同看；朋友宫看合作；田宅宫看积累与居住；六亲与健康不宜只凭单宫定论。",
  },
  {
    id: "NH-03",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第4、8-9页",
    keywords: ["三方四正", "空宫", "对宫", "会照", "整体", "格局"],
    content: "先看目标宫，再看其三方与对宫。空宫需借对宫主星并结合三方四正一起判断。单颗星、单一宫位或单一煞曜都不足以下确定结论。",
  },
  {
    id: "NH-04",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第5-6页",
    keywords: ["四化", "化禄", "化权", "化科", "化忌", "禄", "权", "科", "忌"],
    content: "四化是优先变量：禄侧重资源与收获，也可能表现为守成；权侧重主导、责任与刚直；科侧重专业、学习、名声和凭证；忌侧重阻滞、执着与需要谨慎处置的课题。四化必须落回具体宫位和三方四正。",
  },
  {
    id: "NH-05",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第3-4页；详解 PDF 第14页",
    keywords: ["紫微", "帝星", "左辅", "右弼", "统筹", "领导"],
    content: "紫微以统筹、位置、责任和整合资源为核心。辅弼会照时较容易得到协作与执行支持；缺少辅弼时可理解为更多事情需要独立承担或支持链条不足，不能直接沿用古书的僧道、孤独断语。还要看所落宫位、亮度、四化和三方四正。",
  },
  {
    id: "NH-06",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4页；详解 PDF 第15-16页",
    keywords: ["天府", "南斗", "守成", "管理", "三台", "八座"],
    content: "天府重承接、储备、管理和维持秩序，适合观察一个人如何守住资源、组织流程与照顾长期稳定。三台、八座等辅助星可作为平台与执行支持；缺少辅助星时说明外部协同条件偏独立，个人能力仍需结合落宫、亮度与四化核对。",
  },
  {
    id: "NH-07",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4-6页；详解 PDF 第17-18页",
    keywords: ["六吉", "六煞", "辅弼", "魁钺", "昌曲", "擎羊", "陀罗", "火星", "铃星", "天空", "地劫", "亮度", "庙旺", "落陷"],
    content: "辅弼偏协作与执行支持，魁钺偏机会和提携，昌曲偏学习、表达和专业表现，三台八座偏组织平台。羊陀、火铃、空劫等只提示摩擦、延迟、突发或耗损。亮度、成组关系、落宫与四化都会改变表现，不可见一颗吉星就夸大成功，也不可见一颗煞星就断灾祸。",
  },
  {
    id: "NH-08",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第8-11页",
    keywords: ["大限", "流年", "运势", "今年", "现在", "时间", "阶段"],
    content: "阶段判断以十年大限为主、流年为辅：大限给出长期基调，流年说明当年的着力点。先确认当前大限与流年落宫，再看本宫、对宫、三方及四化；本命没有基础、运限也未引动时，不宜强断具体事件。",
  },
  {
    id: "NH-09",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第10-11页",
    keywords: ["身宫", "后天", "晚年", "职业", "外地", "婚姻"],
    content: "身宫可作为后天投入方式的线索：落财帛偏向经营与资源，落官禄偏向职责与组织，落迁移偏向外部发展，落夫妻提示关系对人生路径影响较大。仍需结合命宫和三方，不能用身宫单断成败。",
  },
  {
    id: "NH-10",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第5、11页",
    keywords: ["感情", "婚姻", "伴侣", "夫妻", "关系"],
    content: "关系解读以夫妻宫为入口，同时观察福德宫所示的内在需求、对宫与三方的支持或冲突。回答应区分配偶特质、互动模式和阶段触发，不把传统的婚姻断语直接当作现代关系的必然结果。",
  },
  {
    id: "NH-11",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第10-11页",
    keywords: ["事业", "工作", "职业", "创业", "公职", "官禄", "财运", "赚钱", "财帛"],
    content: "事业看官禄宫的职责、权责和组织形态，财务看财帛宫的资源取得与运用，两宫需互参。权科偏管理与专业，禄偏资源，忌偏成本和卡点；选择职业还要结合命宫特质与迁移宫的外部机会。",
  },
  {
    id: "NH-12",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第5、11页",
    keywords: ["健康", "身体", "疾病", "疾厄", "医疗"],
    content: "疾厄宫只作为传统文化观察线索，可结合宫位、煞曜和生活节奏讨论压力管理，但不能据此诊断疾病、预测生死或替代检查。涉及症状时应明确建议咨询合格医疗人员。",
  },
  {
    id: "NH-13",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第3-4页；详解 PDF 第14页",
    keywords: ["天机", "策划", "机动", "思考", "文职", "变化"],
    content: "天机重信息、规划、判断和机动调整。落在不同宫位，可观察脑力工作、流程协调或频繁修正的倾向；与吉曜、化科化权配合时较利于专业策划，与化忌或煞曜同会时要留意反复、犹豫和计划成本。",
  },
  {
    id: "NH-14",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第3-4页；详解 PDF 第14-15页",
    keywords: ["太阳", "公开", "责任", "外部", "贵人", "武职"],
    content: "太阳重公开承担、行动、影响力和对外关系。传统文武官带可转写为现代组织中的责任位置与公共角色；具体强弱要看亮度、落宫和四化。太阳入财帛、官禄或迁移时，也要分别落回资源、职责与外部环境说明。",
  },
  {
    id: "NH-15",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4页；详解 PDF 第15页",
    keywords: ["武曲", "财星", "执行", "财务", "决断", "资源"],
    content: "武曲重执行、数字、资源配置和直接决断，适合观察财务意识、工作效率与承担压力的方式。表现较强时可能果断务实，也可能说话直接或忽略缓冲；是否有财不能只凭武曲一星，要看财帛、官禄、四化和运限。",
  },
  {
    id: "NH-16",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4页；详解 PDF 第15页",
    keywords: ["天同", "人和", "和气", "享受", "舒适", "合作"],
    content: "天同重人和、体验、缓冲和生活感受。它可以帮助维持合作气氛，也可能表现为偏好舒适、回避正面冲突；应结合落宫判断是关系协调、生活安排还是工作节奏，不把温和直接等同于软弱。",
  },
  {
    id: "NH-17",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4页；详解 PDF 第15页",
    keywords: ["廉贞", "桃花", "制度", "边界", "欲望", "评价"],
    content: "廉贞重规则、边界、评价、人际吸引与欲望管理。与权科或吉曜配合时可表现为制度意识和组织能力；与化忌、煞曜同会时更应观察关系纠缠、声誉压力或规则成本，不把传统桃花断语直接等同于感情事件。",
  },
  {
    id: "NH-18",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4页；详解 PDF 第16页",
    keywords: ["太阴", "月亮", "储蓄", "内在", "田宅", "细腻"],
    content: "太阴重细腻观察、内在安全、储蓄、居住与长期积累。传统资料强调不同宫位的亮度差异，现代解读应进一步结合四化与三方；不以性别决定能力，也不凭太阴一星判断外貌或婚姻。",
  },
  {
    id: "NH-19",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4页；详解 PDF 第16页",
    keywords: ["天梁", "原则", "照护", "食神", "化解", "长辈"],
    content: "天梁重原则、照护、经验传递和处理难题，常可观察顾问、管理、教育或承担保护责任的方式。它遇到压力时直接表现为责任、规则或善后工作增加，仍需结合宫位、亮度和运限综合判断。",
  },
  {
    id: "NH-20",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4页；详解 PDF 第16页",
    keywords: ["天相", "佐才", "协作", "标准", "秘书", "参谋"],
    content: "天相重协作、标准、流程和辅佐，适合观察如何把决策落实、协调不同角色并维持公平。它既擅长制度与执行辅助，在会照权星与支持星时也能承担重要管理职责，判断时要看它辅佐什么结构。",
  },
  {
    id: "NH-21",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4、6页；详解 PDF 第16-17页",
    keywords: ["巨门", "口舌", "表达", "质疑", "辩论", "化权"],
    content: "巨门重表达、质疑、分析与意见分歧。庙旺或化权时，可转为教学、说服、研究和公开表达；落陷或与化忌煞曜同会时，重点是沟通误解、合约与口舌成本。现代解读不沿用牢狱等必然断语。",
  },
  {
    id: "NH-22",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第5页；详解 PDF 第17页",
    keywords: ["七杀", "决断", "压力", "开局", "变化", "杀破狼"],
    content: "七杀重压力下决断、独立开局和处理高不确定性。它适合需要快速判断的环境，也容易因为节奏过快、警戒心强而减少协作；要结合宫位、亮度、四化及杀破狼是否真的齐会，不把七杀直接解释成伤害。",
  },
  {
    id: "NH-23",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第5页；详解 PDF 第17页",
    keywords: ["破军", "改革", "重组", "破旧", "变动", "杀破狼"],
    content: "破军重打破旧结构、重新配置和阶段性变化。它可以对应改革、转型或从零重建，也会带来试错与沉没成本；判断成败要看是否有资源承接、吉曜支持和运限引动，不能见破军就断破败。",
  },
  {
    id: "NH-24",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第5页；详解 PDF 第17页",
    keywords: ["贪狼", "桃花", "社交", "欲望", "多才", "杀破狼"],
    content: "贪狼重社交、兴趣、资源交换与多元机会，传统桃花含义可转写为吸引力和人际活跃度。优势是应变与跨领域，限制是目标分散、享乐或边界不清；需要结合落宫、四化和煞曜说明具体领域。",
  },
  {
    id: "NH-25",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第6页；详解 PDF 第17页",
    keywords: ["禄存", "天马", "禄马交驰", "积累", "奔波", "财"],
    content: "禄存重积累、保留与资源安全，天马重移动、跨地区与奔波。两者确实同宫或会照时，可观察因流动、业务拓展而获得资源的可能；仍要核对财帛、官禄、迁移和四化，不能仅凭禄马交驰保证财富。",
  },
  {
    id: "NH-26",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4-6页；详解 PDF 第17-18页",
    keywords: ["左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "三台", "八座", "恩光", "天贵", "辅星", "六吉"],
    content: "辅曜要说明它提供哪一种支持：左辅、右弼偏团队协作、执行与补位；天魁、天钺偏机会、提携和正式或隐性的帮助；文昌、文曲偏学习、条理、文字、表达与审美；三台、八座偏平台、步骤和组织承接；恩光、天贵偏认可、资历与信任。这些星曜能改善支持条件，但不能脱离主星、落宫和四化直接保证成功。",
  },
  {
    id: "NH-27",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4-6页；详解 PDF 第17-18页",
    keywords: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫", "天空", "六煞", "煞星", "煞曜", "空劫"],
    content: "煞曜应逐一说明其摩擦类型：擎羊偏直接碰撞与取舍，陀罗偏拖延、缠绕与反复，火星偏突发和急迫，铃星偏持续警觉与紧张，地空、天空偏预期落空或重新定义，地劫偏资源折损与成本控制。庙旺落陷、同宫组合、四化与具体宫位都会修正表现；每颗煞曜均应转化为具体、可处理的风险点来应对。",
  },
  {
    id: "NH-28",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第5-6页；详解 PDF 第17-18页",
    keywords: ["红鸾", "天喜", "天姚", "咸池", "华盖", "孤辰", "寡宿", "天刑", "天哭", "天虚", "杂曜", "桃花"],
    content: "杂曜用于修正主星主题，不宜单独下事件结论。红鸾、天喜偏关系好感和互动气氛；天姚、咸池偏吸引力、审美与人际敏感；华盖偏独立研究与精神文化兴趣；孤辰、寡宿偏个人空间和独立处理；天刑偏规则、责任与纠错；天哭、天虚偏情绪压力、遗憾或期待落差。现代解读应说明现实表现与相处方式，不把桃花、孤克等古语直接写成婚恋结果。",
  },
  {
    id: "NH-29",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第5-6页；详解 PDF 第17-18页",
    keywords: ["台辅", "封诰", "天官", "天福", "天才", "天寿", "天厨", "天巫", "天月", "天伤", "天使", "旬空", "空亡", "截路", "蜚廉", "阴煞", "破碎", "年解"],
    content: "次级杂曜只用于补充现实细节：台辅、封诰、天官偏流程、正式认可与制度渠道；天福、天厨偏生活条件与照料；天才偏学习应用；天寿偏稳定持续，不能用于推断具体寿命；天巫偏传统经验与直觉，仍须事实验证；天月只可讨论身心关注，不能用于诊断；旬空、空亡、截路偏条件暂缺、路径调整；蜚廉偏消息和议论；阴煞偏隐性顾虑；破碎偏细节修补；年解偏阶段性转圜。天伤、天使不得按星名直接解释成伤害或疾病。",
  },
  {
    id: "NH-30",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第8-9页",
    keywords: ["空宫", "借星", "对宫", "同宫", "borrowedMajorStars", "空宫借星"],
    content: "本宫为空宫时，先取对宫主星的象义作为底色，再按三方四正中的辅煞与四化调整强弱。借入对宫主星发挥偏间接或易受外部环境触发，先看本宫已有的辅曜煞曜与生年四化。",
  },
  {
    id: "NH-31",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第9-11页",
    keywords: ["叠宫", "本命", "大限", "流年", "叠忌", "双化禄", "双化忌", "四化"],
    content: "运限分析须把生年四化、大限四化与流年四化分层叠加：本命定长期底色，大限管十年重心，流年负责当年引动。同宫叠加同类四化时，事件倾向与压力点最为集中，仍以本命具备对应基础为前提。",
  },
  {
    id: "NH-32",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》《天纪·紫微详解》（用户附件）",
    pages: "笔记 PDF 第4-6页；详解 PDF 第14-18页",
    keywords: ["不得地", "落陷", "平", "闲", "庙", "旺", "亮度"],
    content: "星曜处于“不得地”时说明特性受位置限制、发力容易卡顿或绕弯；处于“落陷”时则提示精力消耗大、边界不清或遇事易偏激。两者均可通过吉星扶助、化科化解或务实分工来改善表现，不可一概以凶论。",
  },
  {
    id: "NH-33",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第10-11页",
    keywords: ["合盘", "双方", "伴侣", "相处", "互补", "synastry"],
    content: "双人合盘必须先分别确认甲、乙双方的命宫、夫妻宫、福德宫、迁移宫与官禄宫底色，再比对当前大限与流年的阶段节奏是否同频，说明互补、摩擦点与沟通分工方式。",
  },
  {
    id: "NH-34",
    school: "倪派",
    source: "《天纪·紫微斗数笔记》",
    pages: "PDF 第4-11页",
    keywords: ["命主", "画像", "前事", "定盘", "性格", "大限", "节点", "nativeSummary", "decadalTimeline", "据盘断人"],
    content: "据盘直接判断命主信息的六步顺序：一、由命宫主星与借星定先天性情与行事底色；二、由身宫落宫定位后天真正用力与投入的重心领域；三、由生年四化确定此人一生的资源来源（禄）、担当控制（权）、口碑专业（科）与执念阻力（忌）；四、由三方四正吉煞分布看团队协作、贵人与磨合成本；五、结合福德宫看内在安全感与解压方式；六、对照前几步大限四化与宫位变动，逐段推演过往关键转型与阶段体验以核对命盘准度。",
  },
  {
    id: "SUP-01",
    school: "通行三合派补充",
    source: "开源排盘项目规则结构整理",
    pages: "补充规则",
    keywords: ["格局", "组合", "杀破狼", "机月同梁", "紫府", "巨日", "辅弼", "模式"],
    content: "组合识别应建立在星曜确实同宫、会照或夹宫的可验证关系上。格局名称只作为结构摘要，不能覆盖宫位、亮度、四化与运限，也不能仅凭命中两三颗星便夸大为富贵或灾厄。",
  },
  {
    id: "SUP-02",
    school: "通行三合派补充",
    source: "iztro 排盘数据结构与通行解读流程",
    pages: "补充规则",
    keywords: ["证据", "排盘", "算法", "出生", "口径", "闰月", "子时", "立春"],
    content: "解读前先固定历法、闰月、换年、晚子时和出生地真太阳时口径。同一问题优先引用实际命盘中的宫位、星曜、亮度、四化与当前运限；真太阳时需同时考虑经度时差与当日均时差，时辰交界附近仍应把不确定性写进结论。",
  },
  {
    id: "OS-01",
    school: "开源格局库补充",
    source: "Renhuai123/ziwei-doushu（MIT）",
    pages: "lib/ziwei/patterns.ts",
    keywords: ["格局", "成立", "条件", "破格", "会照", "夹命"],
    content: "格局按三层条件整理：必须条件用于确认结构，加分条件用于判断支持，破格条件用于限制强度。回答必须先展示成立证据，再讨论可能表现，不能只报格局名称。",
  },
  {
    id: "OS-02",
    school: "开源格局库补充",
    source: "Renhuai123/ziwei-doushu（MIT）",
    pages: "lib/ziwei/patterns.ts",
    keywords: ["杀破狼", "机月同梁", "君臣庆会", "紫府同宫", "日月夹命", "三奇加会", "科权双会"],
    content: "常见结构应严格核对：杀破狼要求七杀、破军、贪狼齐会命宫三方；机月同梁要求机、月、同、梁齐入命财官迁；日月夹命要求太阳与太阴分居命宫相邻两宫；三奇加会要求禄权科在三方四正同时出现。",
  },
  {
    id: "OS-03",
    school: "开源格局库补充",
    source: "Renhuai123/ziwei-doushu（MIT）",
    pages: "lib/ziwei/patterns.ts",
    keywords: ["辅弼", "昌曲", "魁钺", "空劫", "化忌", "命迁"],
    content: "辅弼、昌曲、魁钺同会可作为协作、学习与平台支持；空劫夹命或化忌入命迁轴只表示需要重点观察的耗损、执着或环境张力。现代产品不沿用古籍中的死亡、灾祸必然断语。",
  },
];

const ALWAYS_INCLUDED = new Set(["NH-01", "NH-02", "NH-03", "NH-04", "NH-08", "SUP-02"]);
const PORTRAIT_QUERY_PATTERN = /命主|画像|前事|定盘|我是谁|什么样的人|判断命主/;

function focusedChartText(chartText: string, query: string) {
  try {
    const parsed = JSON.parse(chartText) as Record<string, unknown>;
    const charts = parsed.mode === "合盘"
      ? [parsed.primary, parsed.companion]
      : [parsed];
    const isPortrait = PORTRAIT_QUERY_PATTERN.test(query);
    const focused = charts.flatMap((value) => {
      if (!value || typeof value !== "object") return [];
      const chart = value as Record<string, unknown>;
      const basic = chart.basic && typeof chart.basic === "object" ? chart.basic as Record<string, unknown> : {};
      const focusPalace = typeof basic.focusPalace === "string" ? basic.focusPalace : "命宫";
      const palaces = Array.isArray(chart.palaces) ? chart.palaces : [];
      if (isPortrait) {
        const coreNames = new Set(["命宫", "身宫", "福德", "官禄", "财帛", focusPalace]);
        const corePalaces = palaces.filter((item) => {
          if (!item || typeof item !== "object") return false;
          const record = item as Record<string, unknown>;
          return coreNames.has(String(record.name ?? "")) || record.bodyPalace === true;
        });
        return [chart.nativeSummary, chart.decadalTimeline, ...corePalaces].filter(Boolean);
      }
      const palace = palaces.find((item) => item && typeof item === "object" && (item as Record<string, unknown>).name === focusPalace);
      return palace ? [palace] : [];
    });
    return JSON.stringify(focused).toLowerCase();
  } catch {
    return "";
  }
}

export function selectKnowledge(query: string, chartText: string, limit = 12) {
  const queryText = query.toLowerCase();
  const focusText = focusedChartText(chartText, query);
  const fullChartText = chartText.toLowerCase();
  const isPortrait = PORTRAIT_QUERY_PATTERN.test(query);
  return KNOWLEDGE_ENTRIES
    .map((entry) => {
      let queryScore = 0;
      let focusScore = 0;
      let fullScore = 0;
      for (const keyword of entry.keywords) {
        const normalized = keyword.toLowerCase();
        if (queryText.includes(normalized)) queryScore += 8;
        else if (focusText.includes(normalized)) focusScore += 4;
        else if (fullChartText.includes(normalized)) fullScore += 1;
      }
      // Cap peripheral chart-wide hits so unmatched generic stars cannot drown out focus-palace or portrait rules.
      const cappedFullScore = Math.min(fullScore, 2);
      const portraitBoost = isPortrait && ["NH-34", "NH-09", "NH-08", "NH-04", "NH-03"].includes(entry.id) ? 10 : 0;
      const baseScore = ALWAYS_INCLUDED.has(entry.id) ? 2 : 0;
      return {
        entry,
        score: baseScore + portraitBoost + queryScore + focusScore + cappedFullScore,
      };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry);
}

export function formatKnowledge(entries: KnowledgeEntry[]) {
  return entries
    .map((entry) => `[${entry.id}｜${entry.school}｜${entry.source}｜${entry.pages}] ${entry.content}`)
    .join("\n");
}
