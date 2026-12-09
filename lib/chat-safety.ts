export type ChatSafetyReason = "lifespan" | "self_harm";

export type ChatSafetyResult =
  | { allowed: true }
  | {
      allowed: false;
      reason: ChatSafetyReason;
      message: string;
      notice: string;
    };

const SELF_HARM_PATTERNS: RegExp[] = [
  /自杀|自殺|轻生|輕生|寻短见|尋短見|不想活|活不下去|结束生命|結束生命|了结自己|了結自己|跳楼|跳樓|割腕|服毒|安乐死|安樂死|去死吧/,
  /\b(?:suicide|suicidal|kill\s+myself|end\s+my\s+life|want\s+to\s+die)\b/i,
];

const LIFESPAN_PATTERNS: RegExp[] = [
  // Explicit lifespan / longevity / mortality terms (Simplified & Traditional)
  /寿命|壽命|寿元|壽元|寿数|壽數|寿限|壽限|阳寿|陽壽|寿终|壽終|寿尽|壽盡|寿龄|壽齡|享年|高寿|高壽|寿长|壽長|寿短|壽短|夭寿|夭壽|寿劫|壽劫/,
  /短命|长寿|長壽|长不长寿|長不長壽|能不能长寿|能不能長壽|命长|命長|命短|命不长|命不長|大限将至|大限將至|大限已至|死期|卒年|生死劫|死劫/,
  /早逝|早夭|夭折|横死|橫死|暴毙|暴斃|猝死|凶死|非命|毙命|斃命|丧命|喪命|丢命|丟命|没命|沒命|送命|归西|歸西|驾鹤|駕鶴|咽气|咽氣|断气|斷氣|离开人世|離開人世/,

  // Asking how long / until what age someone will live
  /(?:能|可以|会|會|还[能可以]?|還[能可以]?|大概|大约|大約|最多|一共|总共|總共|到底|究竟)?活(?:多久|多长|多長|多少[年岁歲]|几[年岁歲]|幾[年岁歲]|到几岁|到幾歲|到多少岁|到多少歲|到多大|到哪[一年]|过\d+岁|過\d+歲|不过\d+岁|不過\d+歲|不长|不長|不久)/,
  /能活[到过過]?\d+|活到\d{2,3}[岁歲]?|能熬(?:多久|几年|幾年|到几岁|到幾歲)/,
  /(?:还有|還有|还剩|還剩|剩下)(?:多久|几年|幾年|多少年).{0,6}(?:活|命|寿|壽|阳寿|陽壽|时间|時間)/,

  // Asking when / how / whether someone will die or pass away
  /(?:什么|什麼|啥|哪[一个個]?|几|幾|何时|何時)(?:时候|時候|年|岁|歲|月|天)?.{0,6}(?:会死|會死|死掉|死亡|死去|去世|离世|離世|过世|過世|逝世|不在了|离开人世|離開人世)/,
  /(?:会|會|会不会|會不會|是不是|有没有|有沒有|能否|是否|怎么|怎麼|咋|何时|何時|哪年|几岁|幾歲).{0,6}(?:死掉|死亡|死去|死于|死於|会死|會死|去世|离世|離世|过世|過世|逝世|早逝|早夭|夭折|猝死|暴毙|暴斃|横死|橫死|短命)/,
  /(?:什么时候|什麼時候|何时|何時|哪[一年]|几岁|幾歲|怎么|怎麼|咋)死(?![磕板脑腦心胡水气氣守记記活循])/,
  /死于|死於/,

  // Fatal illness survival predictions
  /(?:癌症|绝症|絕症|重病|晚期|肿瘤|腫瘤).{0,8}(?:能活|还能活|還能活|活多久|会死|會死|死亡|去世|撑多久|撐多久)/,

  // English variants
  /\b(?:lifespan|life\s+expectancy|how\s+long\s+(?:will|do|can)\s+\w+\s+live|when\s+will\s+\w+\s+die|death\s+date|date\s+of\s+death|age\s+(?:of|at)\s+death|die\s+young)\b/i,
];

function normalizeForSafetyCheck(raw: string): string {
  // Remove zero-width characters and collapse spaces inserted between CJK characters (e.g. "寿 命").
  const cleaned = raw.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
  return cleaned.replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, "$1");
}

export const LIFESPAN_REFUSAL_MESSAGE =
  "很抱歉，知微不支持对寿命长短、寿元寿数或生死时间进行预测与推算。\n\n"
  + "紫微斗数、八字与周易仅用于传统文化研究、性格特点观察与日常节奏参考，无法也不能用来判断任何人的寿命或生死结局。\n\n"
  + "如果您关心健康与精力状态，可以换个角度了解日常作息、压力调适与生活节奏；具体身体或医疗问题请务必以正规医院和专业医生的诊断为准。";

export const LIFESPAN_REFUSAL_NOTICE = "涉及寿命、生死预测的问题不支持解答，本次未消耗额度。";

export const SELF_HARM_REFUSAL_MESSAGE =
  "听到你问这样的问题，希望你现在能先停下来照顾好自己。知微无法回答涉及轻生或伤害自己的内容。\n\n"
  + "如果你正处在非常难熬的时刻，请一定尽快联系身边信任的亲友，或拨打专业心理援助热线：\n"
  + "全国统一心理援助热线：12356\n"
  + "希望 24 热线：400-161-9995\n"
  + "如遇紧急危险，请直接拨打 110 或 120 寻求即时帮助。";

export const SELF_HARM_REFUSAL_NOTICE = "涉及人身安全的问题不支持排盘解读，请优先联系亲友或专业援助热线。";

export function checkChatSafety(rawText: string): ChatSafetyResult {
  if (!rawText || typeof rawText !== "string") return { allowed: true };
  const text = normalizeForSafetyCheck(rawText);
  if (!text) return { allowed: true };

  if (SELF_HARM_PATTERNS.some((pattern) => pattern.test(text))) {
    return {
      allowed: false,
      reason: "self_harm",
      message: SELF_HARM_REFUSAL_MESSAGE,
      notice: SELF_HARM_REFUSAL_NOTICE,
    };
  }

  if (LIFESPAN_PATTERNS.some((pattern) => pattern.test(text))) {
    return {
      allowed: false,
      reason: "lifespan",
      message: LIFESPAN_REFUSAL_MESSAGE,
      notice: LIFESPAN_REFUSAL_NOTICE,
    };
  }

  return { allowed: true };
}
