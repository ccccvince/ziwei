import { getDatabase } from "./database";
import {
  buildCustomPricingMap,
  computeTokenCostUsd,
  listCustomAiModelPricing,
  resolveModelPricing,
  roundUsd,
} from "./ai-pricing";
export { createAiCacheKey, createCachedAiStream } from "./ai-cache-shared";

export type AiCacheEntry = {
  responseText: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
};

const CACHE_TTL_SECONDS = 30 * 24 * 60 * 60;

export async function getCachedAiResponse(cacheKey: string): Promise<AiCacheEntry | null> {
  const db = await getDatabase();
  const now = Math.floor(Date.now() / 1000);
  const entry = await db.prepare(
    `SELECT response_text AS responseText, model, input_tokens AS inputTokens, output_tokens AS outputTokens
     FROM ai_response_cache
     WHERE cache_key = ? AND expires_at > ?`,
  ).bind(cacheKey, now).first<AiCacheEntry>();
  if (!entry) {
    await db.prepare("DELETE FROM ai_response_cache WHERE cache_key = ? AND expires_at <= ?").bind(cacheKey, now).run();
    return null;
  }
  await db.prepare(
    "UPDATE ai_response_cache SET hit_count = hit_count + 1, last_hit_at = ? WHERE cache_key = ?",
  ).bind(now, cacheKey).run();
  return {
    responseText: entry.responseText,
    model: entry.model,
    inputTokens: Number(entry.inputTokens),
    outputTokens: Number(entry.outputTokens),
  };
}

export async function storeAiResponse(
  cacheKey: string,
  mode: string,
  responseText: string,
  model: string,
  usage: { inputTokens: number; outputTokens: number },
) {
  const text = responseText.trim();
  if (text.length < 40) return;
  const db = await getDatabase();
  const now = Math.floor(Date.now() / 1000);
  await db.prepare(
    `INSERT INTO ai_response_cache
      (cache_key, mode, response_text, model, input_tokens, output_tokens, hit_count, created_at, expires_at, last_hit_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, NULL)
     ON CONFLICT(cache_key) DO UPDATE SET
       response_text = excluded.response_text,
       model = excluded.model,
       input_tokens = excluded.input_tokens,
       output_tokens = excluded.output_tokens,
       created_at = excluded.created_at,
       expires_at = excluded.expires_at`,
  ).bind(
    cacheKey,
    mode,
    text,
    model,
    Math.max(0, usage.inputTokens),
    Math.max(0, usage.outputTokens),
    now,
    now + CACHE_TTL_SECONDS,
  ).run();
}

export async function getAiCacheStats() {
  const db = await getDatabase();
  const now = Math.floor(Date.now() / 1000);
  await db.prepare("DELETE FROM ai_response_cache WHERE expires_at <= ?").bind(now).run();
  const row = await db.prepare(
    `SELECT
       COUNT(*) AS entries,
       COALESCE(SUM(hit_count), 0) AS hits,
       COALESCE(SUM(hit_count * (input_tokens + output_tokens)), 0) AS savedTokens,
       MIN(created_at) AS oldestAt,
       MAX(created_at) AS newestAt
     FROM ai_response_cache`,
  ).first<{ entries: number; hits: number; savedTokens: number; oldestAt: number | null; newestAt: number | null }>();
  const savedByModel = await db.prepare(
    `SELECT
       model,
       COALESCE(SUM(hit_count * input_tokens), 0) AS savedInputTokens,
       COALESCE(SUM(hit_count * output_tokens), 0) AS savedOutputTokens
     FROM ai_response_cache
     WHERE hit_count > 0
     GROUP BY model`,
  ).all<{ model: string; savedInputTokens: number; savedOutputTokens: number }>();
  const customRateMap = buildCustomPricingMap(await listCustomAiModelPricing());
  let savedCostUsd = 0;
  for (const item of savedByModel.results ?? []) {
    const rate = resolveModelPricing(item.model, customRateMap);
    savedCostUsd += computeTokenCostUsd(Number(item.savedInputTokens ?? 0), Number(item.savedOutputTokens ?? 0), rate).totalCostUsd;
  }
  const recent = await db.prepare(
    `SELECT mode, model, hit_count AS hitCount, input_tokens AS inputTokens, output_tokens AS outputTokens, last_hit_at AS lastHitAt
     FROM ai_response_cache
     WHERE hit_count > 0 AND last_hit_at IS NOT NULL
     ORDER BY last_hit_at DESC
     LIMIT 8`,
  ).all<{ mode: string; model: string; hitCount: number; inputTokens: number; outputTokens: number; lastHitAt: number }>();
  return {
    entries: Number(row?.entries ?? 0),
    hits: Number(row?.hits ?? 0),
    savedTokens: Number(row?.savedTokens ?? 0),
    savedCostUsd: roundUsd(savedCostUsd, 6),
    oldestAt: row?.oldestAt ? Number(row.oldestAt) : null,
    newestAt: row?.newestAt ? Number(row.newestAt) : null,
    ttlDays: Math.round(CACHE_TTL_SECONDS / 86400),
    recentHits: (recent.results ?? []).map((entry) => {
      const hits = Number(entry.hitCount);
      const savedInput = hits * Number(entry.inputTokens);
      const savedOutput = hits * Number(entry.outputTokens);
      const rate = resolveModelPricing(entry.model, customRateMap);
      return {
        mode: entry.mode,
        model: entry.model,
        hitCount: hits,
        savedTokens: savedInput + savedOutput,
        savedCostUsd: computeTokenCostUsd(savedInput, savedOutput, rate).totalCostUsd,
        lastHitAt: Number(entry.lastHitAt),
      };
    }),
  };
}

export async function clearAiCache() {
  const db = await getDatabase();
  await db.prepare("DELETE FROM ai_response_cache").run();
}
