import { getDatabase } from "./database";

export type AiPricingSource = "custom" | "builtin" | "fallback";

export type AiModelPricingRule = {
  model: string;
  inputUsdPer1M: number;
  outputUsdPer1M: number;
  source: AiPricingSource;
  updatedAt?: string | null;
};

export type CustomAiModelPricing = {
  model: string;
  inputUsdPer1M: number;
  outputUsdPer1M: number;
  updatedAt: string;
};

export const DEFAULT_FALLBACK_USD_RATE = {
  inputUsdPer1M: 0.5,
  outputUsdPer1M: 1.5,
};

const BUILTIN_USD_RULES: Array<{ match: RegExp; inputUsdPer1M: number; outputUsdPer1M: number }> = [
  // DeepSeek
  { match: /^deepseek-(?:reasoner|r1)/i, inputUsdPer1M: 0.55, outputUsdPer1M: 2.19 },
  { match: /^deepseek-v4-pro/i, inputUsdPer1M: 1.32, outputUsdPer1M: 3.96 },
  { match: /^deepseek-(?:v4(?:\.\d+)?-)?flash/i, inputUsdPer1M: 0.3, outputUsdPer1M: 1.2 },
  { match: /^deepseek-(?:chat|v3|v4)/i, inputUsdPer1M: 0.28, outputUsdPer1M: 0.42 },

  // OpenAI
  { match: /^gpt-5(?:\.\d+)?-nano/i, inputUsdPer1M: 0.05, outputUsdPer1M: 0.4 },
  { match: /^gpt-5(?:\.\d+)?-mini/i, inputUsdPer1M: 0.25, outputUsdPer1M: 2.0 },
  { match: /^gpt-5/i, inputUsdPer1M: 1.25, outputUsdPer1M: 10.0 },
  { match: /^gpt-4\.1-nano/i, inputUsdPer1M: 0.1, outputUsdPer1M: 0.4 },
  { match: /^gpt-4\.1-mini/i, inputUsdPer1M: 0.4, outputUsdPer1M: 1.6 },
  { match: /^gpt-4\.1/i, inputUsdPer1M: 2.0, outputUsdPer1M: 8.0 },
  { match: /^gpt-4o-mini/i, inputUsdPer1M: 0.15, outputUsdPer1M: 0.6 },
  { match: /^gpt-4o/i, inputUsdPer1M: 2.5, outputUsdPer1M: 10.0 },
  { match: /^o[34]-mini/i, inputUsdPer1M: 1.1, outputUsdPer1M: 4.4 },
  { match: /^o3\b/i, inputUsdPer1M: 2.0, outputUsdPer1M: 8.0 },

  // Anthropic Claude
  { match: /^claude-opus-4[.-][56]/i, inputUsdPer1M: 5.0, outputUsdPer1M: 25.0 },
  { match: /^claude-.*opus/i, inputUsdPer1M: 15.0, outputUsdPer1M: 75.0 },
  { match: /^claude-.*sonnet/i, inputUsdPer1M: 3.0, outputUsdPer1M: 15.0 },
  { match: /^claude-.*haiku/i, inputUsdPer1M: 0.8, outputUsdPer1M: 4.0 },

  // Google Gemini
  { match: /^gemini-.*flash-lite/i, inputUsdPer1M: 0.075, outputUsdPer1M: 0.3 },
  { match: /^gemini-.*flash/i, inputUsdPer1M: 0.15, outputUsdPer1M: 0.6 },
  { match: /^gemini-.*pro/i, inputUsdPer1M: 1.25, outputUsdPer1M: 10.0 },

  // Zhipu GLM
  { match: /^glm-.*(?:flashx|turbo)/i, inputUsdPer1M: 0.6, outputUsdPer1M: 2.2 },
  { match: /^glm-.*(?:flash|air)/i, inputUsdPer1M: 0.05, outputUsdPer1M: 0.2 },
  { match: /^glm-5/i, inputUsdPer1M: 1.0, outputUsdPer1M: 3.2 },
  { match: /^glm-4/i, inputUsdPer1M: 0.6, outputUsdPer1M: 2.2 },

  // Alibaba Qwen
  { match: /^qwen.*(?:turbo|flash)/i, inputUsdPer1M: 0.05, outputUsdPer1M: 0.2 },
  { match: /^qwen.*plus/i, inputUsdPer1M: 0.4, outputUsdPer1M: 1.2 },
  { match: /^qwen.*max/i, inputUsdPer1M: 1.6, outputUsdPer1M: 6.4 },

  // Moonshot / Kimi
  { match: /^kimi-k2/i, inputUsdPer1M: 0.6, outputUsdPer1M: 2.5 },
  { match: /^moonshot-v1/i, inputUsdPer1M: 0.15, outputUsdPer1M: 0.6 },

  // StepFun
  { match: /^step-3\.7-flash/i, inputUsdPer1M: 0.2, outputUsdPer1M: 1.15 },
  { match: /^step-.*flash/i, inputUsdPer1M: 0.1, outputUsdPer1M: 0.3 },
  { match: /^step-/i, inputUsdPer1M: 0.5, outputUsdPer1M: 2.0 },
];

export function normalizePricingModelKey(model: string): string {
  return model.trim().replace(/^缓存·/, "").toLowerCase();
}

function stripProviderPrefix(normalizedModel: string): string {
  const slashIndex = normalizedModel.lastIndexOf("/");
  return slashIndex >= 0 ? normalizedModel.slice(slashIndex + 1) : normalizedModel;
}

export function roundUsd(value: number, decimals = 6): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function resolveModelPricing(
  model: string,
  customMap?: Map<string, CustomAiModelPricing>,
): AiModelPricingRule {
  const raw = model.trim() || "未知模型";
  const normalized = normalizePricingModelKey(raw);
  const bare = stripProviderPrefix(normalized);

  if (customMap) {
    const exactCustom = customMap.get(normalized) ?? customMap.get(bare);
    if (exactCustom) {
      return {
        model: raw,
        inputUsdPer1M: exactCustom.inputUsdPer1M,
        outputUsdPer1M: exactCustom.outputUsdPer1M,
        source: "custom",
        updatedAt: exactCustom.updatedAt,
      };
    }
  }

  for (const rule of BUILTIN_USD_RULES) {
    if (rule.match.test(bare) || rule.match.test(normalized)) {
      return {
        model: raw,
        inputUsdPer1M: rule.inputUsdPer1M,
        outputUsdPer1M: rule.outputUsdPer1M,
        source: "builtin",
        updatedAt: null,
      };
    }
  }

  return {
    model: raw,
    inputUsdPer1M: DEFAULT_FALLBACK_USD_RATE.inputUsdPer1M,
    outputUsdPer1M: DEFAULT_FALLBACK_USD_RATE.outputUsdPer1M,
    source: "fallback",
    updatedAt: null,
  };
}

export function computeTokenCostUsd(
  inputTokens: number,
  outputTokens: number,
  rate: Pick<AiModelPricingRule, "inputUsdPer1M" | "outputUsdPer1M">,
) {
  const safeInput = Math.max(0, Number(inputTokens) || 0);
  const safeOutput = Math.max(0, Number(outputTokens) || 0);
  const inputCostUsd = roundUsd((safeInput / 1_000_000) * Math.max(0, rate.inputUsdPer1M), 6);
  const outputCostUsd = roundUsd((safeOutput / 1_000_000) * Math.max(0, rate.outputUsdPer1M), 6);
  return {
    inputCostUsd,
    outputCostUsd,
    totalCostUsd: roundUsd(inputCostUsd + outputCostUsd, 6),
  };
}

function validateModelKey(model: string): string {
  const trimmed = model.trim();
  if (!trimmed || trimmed.length > 120 || !/^[a-zA-Z0-9._:/-]+$/.test(trimmed)) {
    throw new Error("模型名称格式不正确（仅允许字母、数字及 . _ : / -）。");
  }
  return trimmed;
}

function validateUsdRate(value: unknown, label: string): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 1000) {
    throw new Error(`${label}必须在 0 到 1000 美元之间。`);
  }
  return roundUsd(num, 4);
}

export async function listCustomAiModelPricing(): Promise<CustomAiModelPricing[]> {
  try {
    const db = await getDatabase();
    const res = await db.prepare(
      `SELECT model, input_usd_per_1m AS inputUsdPer1M, output_usd_per_1m AS outputUsdPer1M, updated_at AS updatedAt
       FROM ai_model_pricing
       ORDER BY updated_at DESC, model ASC`,
    ).all<{ model: string; inputUsdPer1M: number; outputUsdPer1M: number; updatedAt: number }>();
    return (res.results ?? []).map((row) => ({
      model: row.model,
      inputUsdPer1M: Number(row.inputUsdPer1M ?? 0),
      outputUsdPer1M: Number(row.outputUsdPer1M ?? 0),
      updatedAt: new Date(Number(row.updatedAt) * 1000).toISOString(),
    }));
  } catch {
    return [];
  }
}

export function buildCustomPricingMap(list: CustomAiModelPricing[]): Map<string, CustomAiModelPricing> {
  const map = new Map<string, CustomAiModelPricing>();
  for (const item of list) {
    map.set(normalizePricingModelKey(item.model), item);
  }
  return map;
}

export async function upsertCustomAiModelPricing(input: {
  model: string;
  inputUsdPer1M: unknown;
  outputUsdPer1M: unknown;
}): Promise<CustomAiModelPricing> {
  const db = await getDatabase();
  const model = validateModelKey(input.model);
  const inputUsdPer1M = validateUsdRate(input.inputUsdPer1M, "输入单价");
  const outputUsdPer1M = validateUsdRate(input.outputUsdPer1M, "输出单价");
  const now = Math.floor(Date.now() / 1000);

  await db.prepare(
    `INSERT INTO ai_model_pricing (model, input_usd_per_1m, output_usd_per_1m, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(model) DO UPDATE SET
       input_usd_per_1m = excluded.input_usd_per_1m,
       output_usd_per_1m = excluded.output_usd_per_1m,
       updated_at = excluded.updated_at`,
  ).bind(model, inputUsdPer1M, outputUsdPer1M, now).run();

  return {
    model,
    inputUsdPer1M,
    outputUsdPer1M,
    updatedAt: new Date(now * 1000).toISOString(),
  };
}

export async function deleteCustomAiModelPricing(model: string): Promise<boolean> {
  const db = await getDatabase();
  const trimmed = model.trim();
  if (!trimmed) throw new Error("请指定要恢复默认单价的模型名称。");
  await db.prepare("DELETE FROM ai_model_pricing WHERE LOWER(model) = LOWER(?)").bind(trimmed).run();
  return true;
}
