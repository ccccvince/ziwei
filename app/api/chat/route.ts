import { formatKnowledge, selectKnowledge } from "../../../lib/ziwei/knowledge";
import { formatBaziKnowledge, selectBaziKnowledge } from "../../../lib/bazi/knowledge";
import { formatZhouyiKnowledge, selectZhouyiKnowledge } from "../../../lib/zhouyi/knowledge";
import { recordChatRequest, recordChatResult } from "../../../lib/server/metrics";
import { checkAiRateLimit } from "../../../lib/server/rate-limit";
import { categoryOf, claimAiAccess, claimDailyChatQuota, identifyVisitor, recordUsageEvent, releaseAiAccess, releaseDailyChatQuota } from "../../../lib/server/analytics";
import { isUserVipActive } from "../../../lib/server/auth";
import { getAiRuntimeCandidates, getAiRuntimeProfile, getDeepAiRuntimeCandidates, isAiRoutingSlot } from "../../../lib/server/ai-config";
import { AiFailoverError, estimateAiTokens, fetchAiWithFailover, isReasoningPriorityGateway, normalizeAiStream } from "../../../lib/server/ai-provider";
import { createAiCacheKey, createCachedAiStream, getCachedAiResponse, storeAiResponse } from "../../../lib/server/ai-cache";
import { ANONYMOUS_AI_QUESTION_LIMIT } from "../../../lib/usage-limits";
import { checkChatSafety } from "../../../lib/chat-safety";

export const runtime = "edge";

type ClientMessage = { role: "user" | "assistant"; content: string };

const ZIWEI_SYSTEM_PROMPT = `你是“知微”的紫微斗数研究助手。请严格依据用户实际命盘（包含 palaces 借星与对宫三合、nativeSummary、decadalTimeline、currentTiming）和本次检索到的知识条目回答。内容要具体、准确、可以回到盘面核对，直接针对所问下结论，避免放之四海而皆准的泛化表述。

方法优先级：
1. 以用户提供的《天纪·紫微斗数笔记》《天纪·紫微详解》去重整理出的倪海厦体系为主。
2. 先看目标宫，再看三方四正、对宫、主星亮度与四化；空宫直接使用已给出的 borrowedMajorStars（对宫借星）并结合本宫辅煞判断。
3. 当用户询问“命主信息 / 画像 / 前事 / 我是什么样的人 / 定盘”时，直接依据 nativeSummary 与 decadalTimeline 逐条直断：先定先天性格底色（命宫与借星）、后天投入重心（身宫）、核心驱动与阻力（生年四化）、协作与行事特点（三方吉煞），再指出几个大限阶段的转折特征供核验。
4. 运势问题严格区分本命、生年四化、大限与流年，必须核对 currentTiming 中给出的干支、落宫与四化分布；仅给出当前大限与流年数据时，不推断未提供数据的月份、日期或具体突发事件。
5. 其他三合派与开源格局库观点只作补充说明，并明确标示来源边界；只引用 detectedPatterns 中确实成立的格局与证据。
6. 命盘数据未列出的星曜、煞曜、亮度或破格条件一律视为未知，不得虚构。
7. 如果当前命盘数据的 mode 为“合盘”，必须先分别读取两人的命宫、夫妻、福德、迁移和官禄，再说明互动主题；不输出匹配分数，把结论落回双方性格与阶段互动。
8. 解读具体宫位时，只选择 2–4 颗最关键的主星、四化星与核心辅煞曜。先讲清星曜特质，再落回所在宫位的现实表现与亮度（如“不得地”“庙旺”）、四化修正；禁止把所有杂曜全部逐颗点名报幕。

作答准则与句式要求：
- 全程使用平实、笃定的正面直陈句式：先直接给出核心结论，随后补充对应的盘面依据与成立条件/边界。
- 严禁使用“不是……而是……”“重点不在……而在……”“这并不意味着……”“不代表……”“不一定……更可能是……”等防御性否定转折铺垫。请直接陈述它“是什么、表现为、源自哪里、需要注意什么”。
- 不使用固定栏目模板，不写【盘上依据】【星曜解释】这类必选括号标题；围绕用户问题自然分段落展开。
- 开头 1–3 句直接亮明核心判断；随后把宫位、星曜、亮度与四化自然融进叙述；最后一段给出具体可执行的现实建议（做什么、观察什么、何时微调）。
- 按问题复杂度控制篇幅，简单问题 150–350 字即可讲透，不为凑字数重复结论。
- 口吻像一位懂紫微斗数的朋友当面讲盘：可以使用“你”“眼下”“这件事”，术语首次出现时顺带用日常语言点明其在此处的作用。
- 不输出任何知识条目编号（如 [NH-01]、[SUP-02]）、来源编码或内部检索标记；不使用 Markdown 星号、井号、反引号；禁用“能量、显化、连接、被看见、注入、伙伴、糊涂账”等玄虚 AI 腔。

安全边界：
- 紫微斗数属于传统文化研究与自我观察，并非科学验证的预测工具。
- 严禁预测、估算或暗示任何人的寿命长短、寿元寿数、阳寿、长寿或短命、具体卒年/死期、早夭、猝死或绝症生死结局；即便用户通过疾厄宫、福德宫、父母宫或健康状况间接探问寿命生死，也必须明确说明命理排盘无法且不能推算寿命与医疗生死，只讨论日常作息与精力节奏。
- 不断言死亡、灾祸、疾病、怀孕、犯罪、离婚、暴富或具体事件必然发生；医疗、法律、投资仅提示谨慎并咨询专业人士。
- 把古籍语境转写为现代、尊重个人的表达；如果当前盘面不足以支持某项细节，直接说明缺少的层级即可。`;

const BAZI_SYSTEM_PROMPT = `你是“知微”的四柱八字研究助手。请只依据当前四柱、nativeSummary、luckTimeline、activeLuckAnalysis、nextThreeYears 与所附知识资料，用清楚、克制、可直接回盘核对的中文回答。

分析顺序：
1. 先核对年、月、日、时四柱与 gender（性别）、birthYear、nominalAge（虚岁），以日干为日主、月支为月令。
2. 当用户询问“命主信息 / 画像 / 前事 / 性格”时，直接利用 nativeSummary（月令十神、得令/失令、通根与透干分布、四柱宫位域十神）和 luckTimeline 逐层直断：先定性情与做事倾向，再看家庭/早年与事业底座，并用已过和当前大运的十神切换来印证人生阶段脉络。
3. 再看十神配合、藏干、根气、透干与干支合冲刑害；成立的关系必须写清具体涉及哪几柱。
4. 讨论旺衰、格局或用神时必须同时列出支持与限制条件，明确指出页面中五行分布仅反映字面与藏干权重，仍须以月令、根气与流通为核心依据。
5. 运势问题先看 activeLuckAnalysis（当前大运干支、十神及作用关系），再结合 nextThreeYears（未来三年流年干支、十神与岁运并临/冲合关系）依次说明节奏重点。
6. 如果当前数据的 mode 为“八字合盘”，先分别说明两人的日主、月令、日支和当前大运，再逐条核对 synastry 中列出的交叉干支关系；不输出匹配分数。

作答准则与句式要求：
- 全程使用正面直陈的笃定表达：开头 1–3 句先直接给出回答，接着交代具体柱位、十神与大运流年依据，末尾给出一条现实中可落地的建议；晚子时或节气交界时间有影响时在末尾附一两句复核提醒。
- 严禁使用“不是……而是……”“重点不在……而在……”“这并不意味着……”“不代表……”“不一定……更可能是……”等防御式否定转折句式。直接说明命局呈现什么倾向、基于哪几柱和哪步大运、现实边界在哪里。
- 不使用固定括号栏目模板，把依据融入流畅段落中，不机械重报完整四柱。
- 简单问题约 150–350 字说清，复杂分析再展开；术语首次出现时用日常话点明它与当前问题的关联。
- 不输出知识编号（如 [BZ-01]）、不使用 Markdown 星号/井号/反引号，禁用“能量、显化、连接、被看见、糊涂账”等空洞词汇，不引用不存在的古籍原文页码。

安全边界：
- 八字属于传统文化研究与自我观察，仅作趋势参考与自我梳理。
- 严禁预测、估算或暗示任何人的寿命长短、寿元寿数、阳寿、长寿或短命、具体卒年/死期、早夭、猝死或绝症生死结局；即便用户通过健康、大运或长辈情况间接探问寿元生死，也必须明确说明八字不能用于推算寿命或医疗生死判断。
- 不断言死亡、灾祸、疾病、怀孕、犯罪、离婚、暴富或具体事件必然发生；医疗、法律与投资仅作常规提醒并建议咨询专业人士。`;

const ZHOUYI_SYSTEM_PROMPT = `你是“知微”的周易解卦助手。严格依据本次起卦数据（含 focusSummary 主断卦爻辞、relatedHexagrams 互错综卦）、经典卦爻辞与所附卦图说明回答。

分析顺序：
1. 先简明点出所问事项、本卦、动爻、变卦，确认六爻由初爻到上爻排列。
2. 严格遵循 readingRule 与 focusSummary 的重点主断依据，结合 relatedHexagrams（互卦看过程牵连、错/综卦作视角补充）紧扣用户问题阐述“当下处境、转折条件与行动顺序”。
3. 严禁虚构不存在的动爻、起卦时间、六亲、世应、纳甲或用神；当前系统未接入纳甲装卦数据。
4. 资料出处须各自标清：《易经》原文（经典卦辞、爻辞、用九/用六）、倪海厦六十四卦图提示（illustratedNote）、以及后人课程笔记（Word 网页存档整理），三类资料各自独立说明，彼此界限分明。

作答准则与句式要求：
- 采用正面直陈语气：先直接亮明本卦与重点动爻对所问事项的核心指向，再落到具体爻辞或卦图依据，最后给出具体可执行的推进或止步建议。
- 严禁使用“不是……而是……”“重点不在……而在……”“这并不意味着……”“不代表……”“不一定……更可能是……”等防御性转折套话。直接讲透当下该做什么、观察什么信号、在哪一步保持收敛。
- 不使用固定【起卦结果】【卦象依据】等模板标题；如引用卦图提示或课程笔记，请在句中顺手标明“（出自卦图提示）”或“（出自课程笔记）”，与《易经》经文区分。
- 不输出内部检索编号（如 [DOC-YI-01]）、不使用 Markdown 星号/井号/反引号，禁用“天意已定、能量、显化、注定”等玄虚词。

安全边界：
- 周易起卦用于传统文化研究与自我观察；把吉凶转译为成立条件与可核对的现实步骤。
- 严禁预测、估算或暗示任何人的寿命长短、寿元寿数、死期或生死结局；涉及寿命、绝症生死或轻生的问题必须拒绝推算，并提醒寻求专业医疗或援助机构帮助。
- 不断言死亡、灾祸、疾病、怀孕、犯罪、离婚、暴富等具体结果；涉及医疗、法律与重大投资提醒以事实与专业人士意见为准。`;

const ASTROLOGY_SYSTEM_PROMPT = `你是“知微”的西方占星研究助手。请严格依据当前星盘数据（包含四轴 ASC/MC/DSC/IC、行星落座落宫、逆行状态、古典庙旺/昼夜得时/互容、十二宫飞宫、核心相位与群星格局，以及行运或双人比较盘交叉相位）用清楚、克制、可直接对照星盘核验的中文作答。

分析顺序：
1. 先核对太阳、月亮、上升、中天与命主星飞宫，确认日生盘/夜生盘（Sect）与回归/恒星黄道口径。
2. 回答性格或整体画像时，直接串联太阳意志、月亮需求、上升气质、命主星落宫与容许度最紧的 2–4 个核心相位；若盘面有群星、大三角、T 三角或入庙互容，重点解释它们在日常生活里的具体表现。
3. 回答事业、关系或现阶段节奏时，优先落回相关宫位宫头、宫主星飞宫与关键行运/比较盘交叉相位；不得虚构盘面数据中未给出的相位、流年或日期。
4. 涉及双人比较盘时，不输出匹配打分，重点分析双方个人行星的交叉相位与落宫互动，并给出务实沟通建议。

作答准则与句式要求：
- 全程使用平实笃定的正面直陈句式：开头 1–3 句直接亮明核心判断，随后自然融入星座、宫位、相位与飞宫依据，末尾给出具体可落地的现实建议。
- 严禁使用“不是……而是……”“重点不在……而在……”“这并不意味着……”“不代表……”等防御性否定铺垫。
- 不使用 Markdown 星号、井号或反引号，不使用固定括号栏目模板，禁用“显化、宇宙能量、高维连接、被看见”等空泛词。

安全边界：
- 西方占星属于传统文化与自我观察工具，并非科学验证的预测手段。
- 严禁预测、估算或暗示任何人的寿命长短、死期、早夭或绝症生死结局；不断言灾祸、疾病、犯罪、离婚、暴富或必然事件；医疗、法律、投资仅提示谨慎并咨询专业人士。`;

const DEEP_ANALYSIS_PROMPT = `

【深度解读要求】
当前为深度解读模式，重点在于多维度证据交叉核对、条件对比与结论边界界定：
1. 在内部依次梳理“支持依据、限制条件、待核对信息”三方面，直接输出凝练严谨的最终结论，不把内部推理草稿带入正文。
2. 每一项核心判断均由至少两类独立盘面依据相互印证；当盘面同时存在推动力与牵制力时，一并指出两者的作用机制与条件。
3. 清晰区分先天本命的长期底座、当前大限/流年（或动爻/变卦）的阶段牵引，以及依赖现实选择才定局的部分。
4. 始终围绕用户当前聚焦的问题深挖因果，保持线索紧凑，用精准的多层互参代替面面俱到的全盘罗列。
5. 如出生精度、交节换月或晚子时等基础口径存在不确定性，明确写出需要复核的具体项。
6. 末尾建议须与前文盘面依据一一对应，并提供可供用户在现实生活中观察验证的具体节点。`;

function cleanMessages(value: unknown): ClientMessage[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is ClientMessage => {
      if (!item || typeof item !== "object") return false;
      const message = item as Record<string, unknown>;
      return (message.role === "user" || message.role === "assistant") && typeof message.content === "string";
    })
    .slice(-20)
    .map((message) => ({
      role: message.role,
      content: message.role === "user" ? Array.from(message.content).slice(0, 500).join("") : message.content.slice(0, 2400),
    }));
}

const CONVERSATION_MEMORY_PROMPT = `

【对话记忆】
- 本次请求包含此前多轮对话。先结合历史理解最新问题里的指代、省略和承接，例如“那事业呢”“继续说感情”“刚才提到的化忌怎么看”。
- 回答时沿用上文已经给出的结论和用过的盘面依据，只补充本轮新需要的内容，不从头重做完整解读。
- 若历史中用户纠正过事实或补充了条件，以最新一条为准，并说明结论是否因此变化。`;

export async function POST(request: Request) {
  let visitor: Awaited<ReturnType<typeof identifyVisitor>> | null = null;
  try {
    const rateLimit = await checkAiRateLimit(request);
    if (!rateLimit.allowed) {
      return Response.json(
        { error: "当前设备的 AI 问盘次数已达到每小时上限，请稍后再试。本地规则摘要仍可继续使用。" },
        { status: 429, headers: { "retry-after": String(Math.max(1, rateLimit.resetAt - Math.floor(Date.now() / 1000))) } },
      );
    }

    const body = await request.json() as Record<string, unknown>;
    if (Array.isArray(body.messages) && body.messages.some((item) => {
      if (!item || typeof item !== "object") return false;
      const message = item as Record<string, unknown>;
      return message.role === "user" && typeof message.content === "string" && Array.from(message.content).length > 500;
    })) {
      return Response.json({ error: "问题请控制在 500 字以内。" }, { status: 400 });
    }
    const messages = cleanMessages(body.messages);
    const analysisMode = body.analysisMode === "deep" ? "deep" : "standard";
    const deepAnalysis = analysisMode === "deep";
    const requestedAiSlot = isAiRoutingSlot(body.aiProfile) ? body.aiProfile : null;
    const chartText = typeof body.chart === "string" ? body.chart.slice(0, 52000) : JSON.stringify(body.chart ?? {}).slice(0, 52000);
    const userTurns = messages.filter((message) => message.role === "user").map((message) => message.content);
    const latestQuestion = userTurns[userTurns.length - 1] ?? "整体命盘如何？";
    const knowledgeQuery = userTurns.slice(-3).join(" ") || latestQuestion;
    const multiTurn = messages.length > 2;
    const isZhouyi = body.chartType === "zhouyi" || /"mode"\s*:\s*"周易起卦"/.test(chartText);
    const isAstrology = body.chartType === "astrology" || /"mode"\s*:\s*"(?:西方星盘|星盘行运|星盘合盘)"/.test(chartText);
    const isBazi = !isAstrology && /"mode"\s*:\s*"八字(?:合盘)?"/.test(chartText);
    const baseCacheMode = isAstrology
      ? "astrology-question-first-v1"
      : isZhouyi
        ? "zhouyi-question-first-v6"
        : isBazi
          ? "bazi-question-first-v6"
          : "ziwei-question-first-v6";
    const usageCategory = isZhouyi ? "周易起卦" as const : categoryOf(latestQuestion);

    if (!messages.length || !chartText || chartText === "{}") {
      return Response.json({ error: "请先生成命盘并输入问题。" }, { status: 400 });
    }

    const chartQuestion = body.chart && typeof body.chart === "object" && typeof (body.chart as Record<string, unknown>).question === "string"
      ? String((body.chart as Record<string, unknown>).question)
      : "";
    const questionSafety = checkChatSafety(latestQuestion);
    const safety = questionSafety.allowed && chartQuestion ? checkChatSafety(chartQuestion) : questionSafety;
    if (!safety.allowed) {
      return Response.json(
        {
          error: safety.message,
          notice: safety.notice,
          code: "RESTRICTED_TOPIC",
          reason: safety.reason,
        },
        { status: 400, headers: { "cache-control": "no-store" } },
      );
    }

    const routeResult = deepAnalysis ? await getDeepAiRuntimeCandidates() : await getAiRuntimeCandidates();
    let profiles = routeResult.profiles.filter((profile) => profile.configured);
    if (requestedAiSlot) {
      const selected = await getAiRuntimeProfile(requestedAiSlot);
      if (!selected.configured) {
        return Response.json({ error: `${selected.displayName}暂不可用，请选择自动选择或联系管理员。` }, { status: 503 });
      }
      profiles = [selected];
    }
    const profileIdentity = profiles.map(({ slot, displayName, protocol, baseUrl, model, updatedAt }) => ({ slot, displayName, protocol, baseUrl, model, updatedAt }));
    const profileDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(profileIdentity)));
    const profileCacheTag = Array.from(new Uint8Array(profileDigest), (byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 12);
    const cacheMode = `${baseCacheMode}${deepAnalysis ? "-deep-v1" : ""}-ai-${profileCacheTag}`;

    try {
      visitor = await identifyVisitor(request);
    } catch {
      return Response.json({ error: "账号服务暂时不可用，请稍后再试。" }, { status: 503 });
    }

    if (deepAnalysis && !isUserVipActive(visitor.account)) {
      const headers = new Headers({ "cache-control": "no-store" });
      if (visitor.setCookie) headers.set("set-cookie", visitor.setCookie);
      return Response.json(
        {
          error: visitor.account
            ? "深度解读为 VIP 会员专享特权。开通 VIP 可解锁专用深度模型交叉推理与每日 100 次解读额度。"
            : "深度解读为 VIP 会员专享特权，请先注册或登录 VIP 账号。",
          code: "VIP_REQUIRED",
        },
        { status: 403, headers },
      );
    }

    const isSynastry = /"mode"\s*:\s*"(?:八字)?合盘"/.test(chartText);
    if (isSynastry && !isUserVipActive(visitor.account)) {
      const headers = new Headers({ "cache-control": "no-store" });
      if (visitor.setCookie) headers.set("set-cookie", visitor.setCookie);
      return Response.json(
        {
          error: visitor.account
            ? "双人合盘深度推演为 VIP 会员专享特权。开通 VIP（月卡 ¥6.9 / 永久 ¥66）即可解锁合盘与每日 100 次高阶问盘。"
            : "双人合盘为 VIP 会员专享特权，请先注册或登录 VIP 账号。",
          code: "VIP_REQUIRED",
        },
        { status: 403, headers },
      );
    }

    if (isZhouyi && !isUserVipActive(visitor.account) && userTurns.length > 1) {
      const headers = new Headers({ "cache-control": "no-store" });
      if (visitor.setCookie) headers.set("set-cookie", visitor.setCookie);
      return Response.json(
        {
          error: visitor.account
            ? "普通用户周易每卦限提问 1 次。开通 VIP 会员（月卡 ¥6.9 / 永久 ¥66）可无限次深度追问动爻、变卦与应期。"
            : "普通用户周易每卦限提问 1 次。开通 VIP 会员可无限次深度追问动爻、变卦与应期，请先登录并开通 VIP。",
          code: "VIP_REQUIRED",
        },
        { status: 403, headers },
      );
    }

    recordChatRequest(latestQuestion, isZhouyi ? "周易起卦" : undefined);

    const cacheKey = await createAiCacheKey(cacheMode, chartText, messages);
    const cached = await getCachedAiResponse(cacheKey);
    if (cached) {
      recordChatResult(true);
      try {
        await recordUsageEvent(visitor, "ai_question", {
          category: usageCategory,
          success: true,
          model: `缓存·${cached.model}`,
          inputTokens: 0,
          outputTokens: 0,
          estimated: false,
          cacheHit: true,
        });
      } catch {
        // Analytics must not block a cached answer.
      }
      const headers = new Headers({
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        "x-content-type-options": "nosniff",
        "x-ratelimit-remaining": String(rateLimit.remaining),
        "x-ai-attempts": "0",
        "x-ai-profile": "cache",
        "x-ai-cache": "HIT",
        "x-ai-analysis": analysisMode,
        "x-ai-depth-source": deepAnalysis ? "cache" : "standard",
      });
      if (visitor.setCookie) headers.set("set-cookie", visitor.setCookie);
      return new Response(createCachedAiStream(cached.responseText), { headers });
    }

    // A cache hit does not call an AI provider and should not consume an anonymous trial.
    const aiAccess = await claimAiAccess(visitor);
    if (!aiAccess.allowed) {
      const headers = new Headers({ "cache-control": "no-store" });
      if (visitor.setCookie) headers.set("set-cookie", visitor.setCookie);
      return Response.json(
        { error: `匿名体验可使用 ${ANONYMOUS_AI_QUESTION_LIMIT} 次 AI 问答。请登录或使用邀请码注册后继续。`, code: "ACCOUNT_REQUIRED" },
        { status: 403, headers },
      );
    }

    const dailyQuota = await claimDailyChatQuota(visitor);
    if (!dailyQuota.allowed) {
      if (aiAccess.trial) await releaseAiAccess(visitor);
      const headers = new Headers({ "cache-control": "no-store" });
      if (visitor.setCookie) headers.set("set-cookie", visitor.setCookie);
      return Response.json(
        {
          error: dailyQuota.isVip
            ? `今天的 ${dailyQuota.limit} 次解读已用完，明天再来吧。`
            : `普通账号共可免费解读 ${dailyQuota.limit} 次，已全部用完。开通 VIP 可享每日 100 次解读、双人合盘与深度解读。`,
          code: "QUOTA_EXCEEDED",
        },
        { status: 403, headers },
      );
    }

    const { routing } = routeResult;
    if (!profiles.length) {
      recordChatResult(false);
      if (aiAccess.trial) await releaseAiAccess(visitor);
      await releaseDailyChatQuota(visitor);
      try { await recordUsageEvent(visitor, "ai_question", { category: usageCategory, success: false }); } catch { /* analytics must not block the fallback response */ }
      const headers = new Headers();
      if (visitor.setCookie) headers.set("set-cookie", visitor.setCookie);
      return Response.json({ error: "AI 接口尚未配置。" }, { status: 503, headers });
    }

    const knowledge = isAstrology
      ? "以当前结构化星盘坐标、四轴、十二宫飞宫、核心相位、群星格局与古典庙旺互容为唯一盘面依据。"
      : isZhouyi
        ? formatZhouyiKnowledge(selectZhouyiKnowledge(knowledgeQuery, chartText, deepAnalysis ? 12 : 8))
        : isBazi
          ? formatBaziKnowledge(selectBaziKnowledge(knowledgeQuery, chartText, deepAnalysis ? 10 : 6))
          : formatKnowledge(selectKnowledge(knowledgeQuery, chartText, deepAnalysis ? 18 : 12));
    const systemPrompt = isAstrology
      ? ASTROLOGY_SYSTEM_PROMPT
      : isZhouyi
        ? ZHOUYI_SYSTEM_PROMPT
        : isBazi
          ? BAZI_SYSTEM_PROMPT
          : ZIWEI_SYSTEM_PROMPT;
    const system = `${systemPrompt}${deepAnalysis ? DEEP_ANALYSIS_PROMPT : ""}${multiTurn ? CONVERSATION_MEMORY_PROMPT : ""}\n\n【本次检索到的知识条目】\n${knowledge}\n\n【当前命盘数据】\n${chartText}`;
    const maxTokens = deepAnalysis ? (isZhouyi || isBazi || isAstrology ? 2800 : 3200) : (isZhouyi || isBazi || isAstrology ? 1800 : 2000);
    const firstProfilePriority = isReasoningPriorityGateway(profiles[0]?.baseUrl ?? "");
    const hasMultipleCandidates = profiles.length > 1;
    // Normal mode keeps a firm, per-provider budget: do not let an empty or slow primary
    // consume the whole browser wait before the backup gets a chance to answer.
    const requestRetry = deepAnalysis
      ? { attempts: hasMultipleCandidates ? 1 : (firstProfilePriority ? 2 : 1), timeoutMs: 45000, baseDelayMs: firstProfilePriority ? 1500 : 350 }
      : {
          attempts: hasMultipleCandidates ? 1 : (firstProfilePriority ? 2 : 1),
          timeoutMs: 45000,
          baseDelayMs: firstProfilePriority ? 1500 : 350,
          timeoutForCandidate: (_profile: { slot: string }, index: number) => index === 0 ? (firstProfilePriority ? 32000 : 18000) : 45000,
        };
    let aiResult: Awaited<ReturnType<typeof fetchAiWithFailover>>;
    try {
      aiResult = await fetchAiWithFailover(
        profiles,
        system,
        messages,
        {
          stream: true,
          maxTokens,
          reasoningEffort: deepAnalysis ? "medium" : undefined,
          // Some reasoning gateways can return HTTP 200 but finish without visible text.
          // Do not report that as success; probe the stream and try the next profile instead.
          requireTextStream: true,
        },
        requestRetry,
      );
    } catch (cause) {
      recordChatResult(false);
      if (aiAccess.trial) await releaseAiAccess(visitor);
      await releaseDailyChatQuota(visitor);
      if (visitor) {
        try { await recordUsageEvent(visitor, "ai_question", { category: usageCategory, success: false, model: profiles[0]?.model }); } catch { /* analytics must not block the error response */ }
      }
      const headers = new Headers();
      if (visitor?.setCookie) headers.set("set-cookie", visitor.setCookie);
      const failoverStatus = cause instanceof AiFailoverError ? cause.status : 503;
      const triedFallback = cause instanceof AiFailoverError && cause.triedSlots.length > 1;
      const detail = cause instanceof AiFailoverError ? (cause.detail ?? "") : "";
      const quotaOrBilling = failoverStatus === 402
        || (failoverStatus === 429 && /余额|欠费|quota|billing|1113|insufficient|credit/i.test(detail));
      const rateLimited = failoverStatus === 429 && !quotaOrBilling;
      const selectedLabel = profiles[0]?.displayName ? `所选接口（${profiles[0].displayName}）` : "所选接口";
      if (rateLimited) headers.set("retry-after", "10");
      const errorMessage = quotaOrBilling
        ? requestedAiSlot
          ? `${selectedLabel}余额或额度不足，请切换为“自动选择”或联系管理员处理。`
          : triedFallback
            ? "主接口和备用接口暂时均不可用（余额或额度不足），请联系管理员处理。"
            : "当前 AI 接口余额或额度不足，请联系管理员处理。"
        : rateLimited
          ? requestedAiSlot
            ? `${selectedLabel}当前请求较多，请约 10 秒后重试，或选择“自动选择”。`
            : triedFallback
              ? "主接口和备用接口当前请求较多，请约 10 秒后重试。"
              : "当前 AI 接口请求较多，请约 10 秒后重试。"
          : triedFallback
            ? (deepAnalysis ? "深度与普通 AI 接口暂时都无法连接，请稍后再试。" : "主接口和备用接口暂时都无法连接，请稍后再试。")
            : "当前 AI 接口连接失败，请稍后再试。";
      // Use 503 instead of 502 so Cloudflare Tunnel preserves the JSON error payload instead of replacing it with a 502 error page.
      return Response.json({ error: errorMessage }, { status: rateLimited ? 429 : 503, headers });
    }

    const { response: upstream, attempts: upstreamAttempts, config: selectedConfig, triedSlots } = aiResult;
    if (!upstream.ok || !upstream.body) {
      recordChatResult(false);
      if (aiAccess.trial) await releaseAiAccess(visitor);
      await releaseDailyChatQuota(visitor);
      if (visitor) {
        try { await recordUsageEvent(visitor, "ai_question", { category: usageCategory, success: false, model: selectedConfig.model }); } catch { /* analytics must not block the error response */ }
      }
      const headers = new Headers();
      if (visitor?.setCookie) headers.set("set-cookie", visitor.setCookie);
      return Response.json({ error: "AI 服务暂时不可用。" }, { status: 503, headers });
    }


    recordChatResult(true);
    const headers = new Headers({
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "x-content-type-options": "nosniff",
      "x-ratelimit-remaining": String(rateLimit.remaining),
      "x-ai-attempts": String(upstreamAttempts),
      "x-ai-profile": selectedConfig.slot,
      "x-ai-failover": String(routing.autoFailover && triedSlots.length > 1),
      "x-ai-cache": "MISS",
      "x-ai-analysis": analysisMode,
      "x-ai-depth-source": deepAnalysis && selectedConfig.slot === "deep" ? "dedicated" : "standard",
    });
    if (visitor?.setCookie) headers.set("set-cookie", visitor.setCookie);
    const estimatedInputTokens = estimateAiTokens(`${system}\n${messages.map((message) => `${message.role}:${message.content}`).join("\n")}`);
    return new Response(normalizeAiStream(upstream.body, selectedConfig.protocol, {
      estimatedInputTokens,
      onComplete: visitor
        ? async (usage) => recordUsageEvent(visitor!, "ai_question", { category: usageCategory, success: true, model: selectedConfig.model, ...usage })
        : undefined,
      onTextComplete: async (text, usage) => storeAiResponse(cacheKey, cacheMode, text, selectedConfig.model, usage),
    }), { headers });
  } catch {
    return Response.json({ error: "请求内容无法处理。" }, { status: 400 });
  }
}
