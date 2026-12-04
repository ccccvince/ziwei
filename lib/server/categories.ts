export type AiQuestionCategory = "整体命格" | "事业" | "财务" | "关系" | "运势" | "健康" | "迁移" | "周易起卦" | "其他";

export function categoryOf(question: string): AiQuestionCategory {
  if (/周易|起卦|卦象|动爻|變卦|变卦|爻辞|卦辞/.test(question)) return "周易起卦";
  if (/命格|性格|整体|人生/.test(question)) return "整体命格";
  if (/事业|工作|职业|创业|升职|公职/.test(question)) return "事业";
  if (/财|收入|赚钱|投资|资源/.test(question)) return "财务";
  if (/感情|婚姻|伴侣|夫妻|恋爱/.test(question)) return "关系";
  if (/大限|流年|运势|今年|阶段/.test(question)) return "运势";
  if (/健康|身体|疾病|压力/.test(question)) return "健康";
  if (/迁移|外地|出国|城市|平台/.test(question)) return "迁移";
  return "其他";
}
