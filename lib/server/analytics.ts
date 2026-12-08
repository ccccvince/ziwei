import { getDatabase } from "./database";
import { getAccountUser, isUserVipActive } from "./auth";
import { maskEmail } from "./email-code";
import { ANONYMOUS_AI_QUESTION_LIMIT, STANDARD_ACCOUNT_AI_QUESTION_LIMIT } from "../usage-limits";
import { requestDeviceSummary } from "./device-info";
import { categoryOf, type AiQuestionCategory } from "./categories";
import {
  buildCustomPricingMap,
  computeTokenCostUsd,
  listCustomAiModelPricing,
  resolveModelPricing,
  roundUsd,
} from "./ai-pricing";

export { categoryOf };
export type Category = AiQuestionCategory;

const COOKIE_NAME = "xuanshu_uid";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function cookieValue(request: Request) {
  const header = request.headers.get("cookie") || "";
  const match = header.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  const value = match ? decodeURIComponent(match[1]) : "";
  return /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(value) ? value : "";
}

function visitorCookie(request: Request, id: string) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE_NAME}=${encodeURIComponent(id)}; Path=/; Max-Age=${COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`;
}

export async function identifyVisitor(request: Request, countVisit = false) {
  const db = await getDatabase();
  const account = await getAccountUser(request);
  const existingId = cookieValue(request);
  const deviceId = existingId || crypto.randomUUID();
  const id = account?.id ?? deviceId;
  const now = Math.floor(Date.now() / 1000);
  const increment = countVisit ? 1 : 0;
  const device = requestDeviceSummary(request);

  await db.prepare(
    `INSERT INTO anonymous_users (id, account_id, masked_ip, device_label, first_seen_at, last_seen_at, visit_count, ai_question_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0)
     ON CONFLICT(id) DO UPDATE SET
       account_id = COALESCE(excluded.account_id, anonymous_users.account_id),
       masked_ip = excluded.masked_ip,
       device_label = excluded.device_label,
       last_seen_at = excluded.last_seen_at,
       visit_count = anonymous_users.visit_count + excluded.visit_count`,
  ).bind(deviceId, account?.id ?? null, device.maskedIp, device.deviceLabel, now, now, increment).run();

  if (account && countVisit) {
    await db.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").bind(now, account.id).run();
  }

  if (countVisit) {
    await db.prepare(
      "INSERT INTO usage_events (id, user_id, event_type, category, success, created_at) VALUES (?, ?, 'visit', NULL, NULL, ?)",
    ).bind(crypto.randomUUID(), id, now).run();
  }

  return {
    db,
    id,
    account,
    now,
    setCookie: existingId ? null : visitorCookie(request, deviceId),
  };
}

export async function claimAiAccess(visitor: Awaited<ReturnType<typeof identifyVisitor>>) {
  if (visitor.account) return { allowed: true, trial: false };
  const claimed = await visitor.db.prepare(
    `UPDATE anonymous_users
     SET ai_question_count = ai_question_count + 1, last_seen_at = ?
     WHERE id = ? AND ai_question_count < ?
     RETURNING id`,
  ).bind(Math.floor(Date.now() / 1000), visitor.id, ANONYMOUS_AI_QUESTION_LIMIT).first<{ id: string }>();
  return { allowed: Boolean(claimed), trial: true };
}

export async function releaseAiAccess(visitor: Awaited<ReturnType<typeof identifyVisitor>>) {
  if (visitor.account) return;
  await visitor.db.prepare(
    "UPDATE anonymous_users SET ai_question_count = MAX(0, ai_question_count - 1) WHERE id = ?",
  ).bind(visitor.id).run();
}

export const STANDARD_CHAT_LIMIT_TOTAL = STANDARD_ACCOUNT_AI_QUESTION_LIMIT;
export const DAILY_CHAT_LIMIT_STANDARD = STANDARD_ACCOUNT_AI_QUESTION_LIMIT;
export const DAILY_CHAT_LIMIT_VIP = 100;

function dailyQuotaBucket(visitor: Awaited<ReturnType<typeof identifyVisitor>>, dayKey: string) {
  return `daily:${visitor.id}:${dayKey}`;
}

function lifetimeQuotaBucket(visitor: Awaited<ReturnType<typeof identifyVisitor>>) {
  return `lifetime:${visitor.id}`;
}

export function dailyChatLimitFor(visitor: Awaited<ReturnType<typeof identifyVisitor>>) {
  if (!visitor.account) return null;
  const isVip = isUserVipActive(visitor.account);
  return isVip ? DAILY_CHAT_LIMIT_VIP : STANDARD_CHAT_LIMIT_TOTAL;
}

export async function claimDailyChatQuota(visitor: Awaited<ReturnType<typeof identifyVisitor>>) {
  const limit = dailyChatLimitFor(visitor);
  const isVip = isUserVipActive(visitor.account);
  if (limit === null) return { allowed: true, limit: null as number | null, remaining: null as number | null, isVip: false, used: 0, period: "lifetime" as const };
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const resetAt = isVip ? Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() / 1000) : 0;
  const bucket = isVip ? dailyQuotaBucket(visitor, dayKey) : lifetimeQuotaBucket(visitor);
  const claimed = await visitor.db.prepare(
    `INSERT INTO ai_rate_limits (bucket, count, reset_at) VALUES (?, 1, ?)
     ON CONFLICT(bucket) DO UPDATE SET count = count + 1
     RETURNING count`,
  ).bind(bucket, resetAt).first<{ count: number }>();
  const rawCount = Number(claimed?.count ?? 1);
  if (rawCount > limit) {
    await visitor.db.prepare(
      "UPDATE ai_rate_limits SET count = MAX(0, count - 1) WHERE bucket = ?",
    ).bind(bucket).run();
    return {
      allowed: false,
      limit,
      remaining: 0,
      isVip,
      used: limit,
      period: isVip ? "daily" as const : "lifetime" as const,
    };
  }
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - rawCount),
    isVip,
    used: rawCount,
    period: isVip ? "daily" as const : "lifetime" as const,
  };
}

export async function getDailyChatQuota(visitor: Awaited<ReturnType<typeof identifyVisitor>>) {
  const limit = dailyChatLimitFor(visitor);
  const isVip = isUserVipActive(visitor.account);
  if (limit === null) {
    const row = await visitor.db.prepare(
      "SELECT ai_question_count AS count FROM anonymous_users WHERE id = ?",
    ).bind(visitor.id).first<{ count: number }>();
    const used = Number(row?.count ?? 0);
    return {
      isAccount: false,
      isVip: false,
      period: "lifetime" as const,
      limit: ANONYMOUS_AI_QUESTION_LIMIT,
      used,
      remaining: Math.max(0, ANONYMOUS_AI_QUESTION_LIMIT - used),
    };
  }
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const bucket = isVip ? dailyQuotaBucket(visitor, dayKey) : lifetimeQuotaBucket(visitor);
  const claimed = await visitor.db.prepare(
    "SELECT count FROM ai_rate_limits WHERE bucket = ?",
  ).bind(bucket).first<{ count: number }>();
  const count = Number(claimed?.count ?? 0);
  return {
    isAccount: true,
    isVip,
    period: isVip ? "daily" as const : "lifetime" as const,
    limit,
    used: count,
    remaining: Math.max(0, limit - count),
  };
}

export async function releaseDailyChatQuota(visitor: Awaited<ReturnType<typeof identifyVisitor>>) {
  if (!visitor.account) return;
  const isVip = isUserVipActive(visitor.account);
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const bucket = isVip ? dailyQuotaBucket(visitor, dayKey) : lifetimeQuotaBucket(visitor);
  await visitor.db.prepare(
    "UPDATE ai_rate_limits SET count = MAX(0, count - 1) WHERE bucket = ?",
  ).bind(bucket).run();
}

export async function recordUsageEvent(
  visitor: Awaited<ReturnType<typeof identifyVisitor>>,
  eventType: "chart_save" | "chart_delete" | "ai_question",
  options: {
    category?: Category;
    success?: boolean;
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
    estimated?: boolean;
    cacheHit?: boolean;
    model?: string;
  } = {},
) {
  await visitor.db.prepare(
    `INSERT INTO usage_events
      (id, user_id, event_type, category, success, input_tokens, output_tokens, token_estimated, cache_hit, ai_model, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    crypto.randomUUID(),
    visitor.id,
    eventType,
    options.category ?? null,
    typeof options.success === "boolean" ? (options.success ? 1 : 0) : null,
    Math.max(0, Math.floor(options.inputTokens ?? 0)),
    Math.max(0, Math.floor(options.outputTokens ?? 0)),
    options.estimated ? 1 : 0,
    options.cacheHit ? 1 : 0,
    options.model?.slice(0, 120) ?? null,
    Math.floor(Date.now() / 1000),
  ).run();

  if (eventType === "ai_question" && visitor.account) {
    const now = Math.floor(Date.now() / 1000);
    await visitor.db.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").bind(now, visitor.account.id).run();
  }
}

type CountRow = {
  totalUsers: number;
  registeredUsers: number;
  activeToday: number;
  active7Days: number;
  active30Days: number;
  totalCharts: number;
  totalVisits: number;
  totalChartSaves: number;
  totalAiQuestions: number;
  aiSuccesses: number;
  aiFailures: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedTokenQuestions: number;
  cacheHitQuestions: number;
};

export async function getPersistentAdminStats() {
  const db = await getDatabase();
  const now = Math.floor(Date.now() / 1000);
  const day = 24 * 60 * 60;
  const totals = await db.prepare(
    `SELECT
      ((SELECT COUNT(*) FROM users) + (SELECT COUNT(*) FROM anonymous_users WHERE account_id IS NULL)) AS totalUsers,
      (SELECT COUNT(*) FROM users) AS registeredUsers,
      ((SELECT COUNT(*) FROM users WHERE last_seen_at >= ?) + (SELECT COUNT(*) FROM anonymous_users WHERE account_id IS NULL AND last_seen_at >= ?)) AS activeToday,
      ((SELECT COUNT(*) FROM users WHERE last_seen_at >= ?) + (SELECT COUNT(*) FROM anonymous_users WHERE account_id IS NULL AND last_seen_at >= ?)) AS active7Days,
      ((SELECT COUNT(*) FROM users WHERE last_seen_at >= ?) + (SELECT COUNT(*) FROM anonymous_users WHERE account_id IS NULL AND last_seen_at >= ?)) AS active30Days,
      (SELECT COUNT(*) FROM saved_charts) AS totalCharts,
      (SELECT COUNT(*) FROM usage_events WHERE event_type = 'visit') AS totalVisits,
      (SELECT COUNT(*) FROM usage_events WHERE event_type = 'chart_save') AS totalChartSaves,
      (SELECT COUNT(*) FROM usage_events WHERE event_type = 'ai_question') AS totalAiQuestions,
      (SELECT COUNT(*) FROM usage_events WHERE event_type = 'ai_question' AND success = 1) AS aiSuccesses,
      (SELECT COUNT(*) FROM usage_events WHERE event_type = 'ai_question' AND success = 0) AS aiFailures,
      (SELECT COALESCE(SUM(input_tokens), 0) FROM usage_events WHERE event_type = 'ai_question' AND success = 1) AS inputTokens,
      (SELECT COALESCE(SUM(output_tokens), 0) FROM usage_events WHERE event_type = 'ai_question' AND success = 1) AS outputTokens,
      (SELECT COALESCE(SUM(input_tokens + output_tokens), 0) FROM usage_events WHERE event_type = 'ai_question' AND success = 1) AS totalTokens,
      (SELECT COUNT(*) FROM usage_events WHERE event_type = 'ai_question' AND success = 1 AND token_estimated = 1) AS estimatedTokenQuestions,
      (SELECT COUNT(*) FROM usage_events WHERE event_type = 'ai_question' AND success = 1 AND cache_hit = 1) AS cacheHitQuestions`,
  ).bind(now - day, now - day, now - 7 * day, now - 7 * day, now - 30 * day, now - 30 * day).first<CountRow>();

  const trendResult = await db.prepare(
    `SELECT
      date(created_at, 'unixepoch') AS day,
      COUNT(DISTINCT CASE WHEN event_type = 'visit' THEN user_id END) AS users,
      SUM(CASE WHEN event_type = 'chart_save' THEN 1 ELSE 0 END) AS saves,
      SUM(CASE WHEN event_type = 'ai_question' THEN 1 ELSE 0 END) AS ai,
      SUM(CASE WHEN event_type = 'ai_question' AND success = 1 THEN input_tokens ELSE 0 END) AS inputTokens,
      SUM(CASE WHEN event_type = 'ai_question' AND success = 1 THEN output_tokens ELSE 0 END) AS outputTokens
     FROM usage_events
     WHERE created_at >= ?
     GROUP BY date(created_at, 'unixepoch')
     ORDER BY day ASC`,
  ).bind(now - 13 * day).all<{ day: string; users: number; saves: number; ai: number; inputTokens: number; outputTokens: number }>();

  const categoriesResult = await db.prepare(
    `SELECT category, COUNT(*) AS count
     FROM usage_events
     WHERE event_type = 'ai_question' AND category IS NOT NULL
     GROUP BY category
     ORDER BY count DESC`,
  ).all<{ category: Category; count: number }>();

  const chartGroups = await db.prepare(
    `SELECT gender, calendar, COUNT(*) AS count
     FROM saved_charts
     GROUP BY gender, calendar
     ORDER BY count DESC`,
  ).all<{ gender: string; calendar: string; count: number }>();

  const allModelTokens = await db.prepare(
    `SELECT
      COALESCE(ai_model, '未知模型') AS model,
      COUNT(*) AS requests,
      COALESCE(SUM(input_tokens), 0) AS inputTokens,
      COALESCE(SUM(output_tokens), 0) AS outputTokens,
      COALESCE(SUM(CASE WHEN created_at >= ? THEN input_tokens ELSE 0 END), 0) AS todayInputTokens,
      COALESCE(SUM(CASE WHEN created_at >= ? THEN output_tokens ELSE 0 END), 0) AS todayOutputTokens,
      COALESCE(SUM(CASE WHEN created_at >= ? THEN input_tokens ELSE 0 END), 0) AS d7InputTokens,
      COALESCE(SUM(CASE WHEN created_at >= ? THEN output_tokens ELSE 0 END), 0) AS d7OutputTokens,
      COALESCE(SUM(CASE WHEN created_at >= ? THEN input_tokens ELSE 0 END), 0) AS d30InputTokens,
      COALESCE(SUM(CASE WHEN created_at >= ? THEN output_tokens ELSE 0 END), 0) AS d30OutputTokens
     FROM usage_events
     WHERE event_type = 'ai_question' AND success = 1 AND cache_hit = 0 AND (input_tokens + output_tokens) > 0
     GROUP BY COALESCE(ai_model, '未知模型')
     ORDER BY (COALESCE(SUM(input_tokens), 0) + COALESCE(SUM(output_tokens), 0)) DESC`,
  ).bind(
    now - day,
    now - day,
    now - 7 * day,
    now - 7 * day,
    now - 30 * day,
    now - 30 * day,
  ).all<{
    model: string;
    requests: number;
    inputTokens: number;
    outputTokens: number;
    todayInputTokens: number;
    todayOutputTokens: number;
    d7InputTokens: number;
    d7OutputTokens: number;
    d30InputTokens: number;
    d30OutputTokens: number;
  }>();

  const dailyModelTokens = await db.prepare(
    `SELECT
      date(created_at, 'unixepoch') AS day,
      COALESCE(ai_model, '未知模型') AS model,
      COALESCE(SUM(input_tokens), 0) AS inputTokens,
      COALESCE(SUM(output_tokens), 0) AS outputTokens
     FROM usage_events
     WHERE event_type = 'ai_question' AND success = 1 AND cache_hit = 0 AND created_at >= ? AND (input_tokens + output_tokens) > 0
     GROUP BY date(created_at, 'unixepoch'), COALESCE(ai_model, '未知模型')`,
  ).bind(now - 13 * day).all<{ day: string; model: string; inputTokens: number; outputTokens: number }>();

  const customRates = await listCustomAiModelPricing();
  const customRateMap = buildCustomPricingMap(customRates);

  let totalCostUsd = 0;
  let totalInputCostUsd = 0;
  let totalOutputCostUsd = 0;
  let todayCostUsd = 0;
  let last7DaysCostUsd = 0;
  let last30DaysCostUsd = 0;
  let billableQuestions = 0;
  const unmatchedModels: string[] = [];

  const pricedModels = (allModelTokens.results ?? []).map((row) => {
    const requests = Number(row.requests ?? 0);
    const inputTokens = Number(row.inputTokens ?? 0);
    const outputTokens = Number(row.outputTokens ?? 0);
    const pricing = resolveModelPricing(row.model, customRateMap);
    const totalCost = computeTokenCostUsd(inputTokens, outputTokens, pricing);
    const todayCost = computeTokenCostUsd(Number(row.todayInputTokens ?? 0), Number(row.todayOutputTokens ?? 0), pricing);
    const d7Cost = computeTokenCostUsd(Number(row.d7InputTokens ?? 0), Number(row.d7OutputTokens ?? 0), pricing);
    const d30Cost = computeTokenCostUsd(Number(row.d30InputTokens ?? 0), Number(row.d30OutputTokens ?? 0), pricing);

    totalCostUsd += totalCost.totalCostUsd;
    totalInputCostUsd += totalCost.inputCostUsd;
    totalOutputCostUsd += totalCost.outputCostUsd;
    todayCostUsd += todayCost.totalCostUsd;
    last7DaysCostUsd += d7Cost.totalCostUsd;
    last30DaysCostUsd += d30Cost.totalCostUsd;
    billableQuestions += requests;
    if (pricing.source === "fallback") unmatchedModels.push(row.model);

    return {
      model: row.model,
      requests,
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
      inputUsdPer1M: pricing.inputUsdPer1M,
      outputUsdPer1M: pricing.outputUsdPer1M,
      pricingSource: pricing.source,
      inputCostUsd: totalCost.inputCostUsd,
      outputCostUsd: totalCost.outputCostUsd,
      totalCostUsd: totalCost.totalCostUsd,
    };
  });

  const dailyCostMap = new Map<string, number>();
  for (const row of dailyModelTokens.results ?? []) {
    const pricing = resolveModelPricing(row.model, customRateMap);
    const cost = computeTokenCostUsd(Number(row.inputTokens ?? 0), Number(row.outputTokens ?? 0), pricing);
    dailyCostMap.set(row.day, roundUsd((dailyCostMap.get(row.day) ?? 0) + cost.totalCostUsd, 6));
  }

  const recentResult = await db.prepare(
    `SELECT id, username, email, status, vip, registered, firstSeenAt, lastSeenAt, visitCount, aiQuestions, savedCharts, maskedIp, deviceLabel, deviceCount
     FROM (
       SELECT
         u.id,
         u.username AS username,
         u.email AS email,
         u.status AS status,
         u.vip AS vip,
         1 AS registered,
         u.created_at AS firstSeenAt,
         u.last_seen_at AS lastSeenAt,
         (SELECT COUNT(*) FROM usage_events e WHERE e.user_id = u.id AND e.event_type = 'visit') AS visitCount,
         (SELECT COUNT(*) FROM usage_events e WHERE e.user_id = u.id AND e.event_type = 'ai_question') AS aiQuestions,
         (SELECT COUNT(*) FROM saved_charts c WHERE c.user_id = u.id) AS savedCharts,
         COALESCE((SELECT a.masked_ip FROM anonymous_users a WHERE a.account_id = u.id ORDER BY a.last_seen_at DESC LIMIT 1), '未记录') AS maskedIp,
         COALESCE((SELECT a.device_label FROM anonymous_users a WHERE a.account_id = u.id ORDER BY a.last_seen_at DESC LIMIT 1), '尚未识别设备') AS deviceLabel,
         (SELECT COUNT(*) FROM anonymous_users a WHERE a.account_id = u.id) AS deviceCount
       FROM users u
       UNION ALL
       SELECT
         a.id,
         NULL AS username,
         NULL AS email,
         'anonymous' AS status,
         0 AS vip,
         0 AS registered,
         a.first_seen_at AS firstSeenAt,
         a.last_seen_at AS lastSeenAt,
         a.visit_count AS visitCount,
         a.ai_question_count AS aiQuestions,
         (SELECT COUNT(*) FROM saved_charts c WHERE c.user_id = a.id) AS savedCharts,
         COALESCE(a.masked_ip, '未记录') AS maskedIp,
         COALESCE(a.device_label, '尚未识别设备') AS deviceLabel,
         1 AS deviceCount
       FROM anonymous_users a
       WHERE a.account_id IS NULL
     )
     ORDER BY lastSeenAt DESC
     LIMIT 12`,
  ).all<{ id: string; username: string | null; email: string | null; status: string; vip: number; registered: number; firstSeenAt: number; lastSeenAt: number; visitCount: number; aiQuestions: number; savedCharts: number; maskedIp: string; deviceLabel: string; deviceCount: number }>();

  const categories: Record<Category, number> = {
    整体命格: 0,
    事业: 0,
    财务: 0,
    关系: 0,
    运势: 0,
    健康: 0,
    迁移: 0,
    周易起卦: 0,
    其他: 0,
  };
  for (const row of categoriesResult.results ?? []) categories[row.category] = Number(row.count);

  return {
    totals: {
      totalUsers: Number(totals?.totalUsers ?? 0),
      registeredUsers: Number(totals?.registeredUsers ?? 0),
      activeToday: Number(totals?.activeToday ?? 0),
      active7Days: Number(totals?.active7Days ?? 0),
      active30Days: Number(totals?.active30Days ?? 0),
      totalCharts: Number(totals?.totalCharts ?? 0),
      totalVisits: Number(totals?.totalVisits ?? 0),
      totalChartSaves: Number(totals?.totalChartSaves ?? 0),
      totalAiQuestions: Number(totals?.totalAiQuestions ?? 0),
      aiSuccesses: Number(totals?.aiSuccesses ?? 0),
      aiFailures: Number(totals?.aiFailures ?? 0),
      inputTokens: Number(totals?.inputTokens ?? 0),
      outputTokens: Number(totals?.outputTokens ?? 0),
      totalTokens: Number(totals?.totalTokens ?? 0),
      estimatedTokenQuestions: Number(totals?.estimatedTokenQuestions ?? 0),
      cacheHitQuestions: Number(totals?.cacheHitQuestions ?? 0),
    },
    categories,
    trend: (trendResult.results ?? []).map((row) => ({
      day: row.day,
      users: Number(row.users ?? 0),
      saves: Number(row.saves ?? 0),
      ai: Number(row.ai ?? 0),
      inputTokens: Number(row.inputTokens ?? 0),
      outputTokens: Number(row.outputTokens ?? 0),
      costUsd: dailyCostMap.get(row.day) ?? 0,
    })),
    tokenModels: pricedModels.slice(0, 12),
    aiCost: {
      currency: "USD" as const,
      totalCostUsd: roundUsd(totalCostUsd, 6),
      inputCostUsd: roundUsd(totalInputCostUsd, 6),
      outputCostUsd: roundUsd(totalOutputCostUsd, 6),
      todayCostUsd: roundUsd(todayCostUsd, 6),
      last7DaysCostUsd: roundUsd(last7DaysCostUsd, 6),
      last30DaysCostUsd: roundUsd(last30DaysCostUsd, 6),
      billableQuestions,
      avgCostPerQuestionUsd: billableQuestions > 0 ? roundUsd(totalCostUsd / billableQuestions, 6) : 0,
      unmatchedModels,
      customRates,
    },
    chartGroups: (chartGroups.results ?? []).map((row) => ({ ...row, count: Number(row.count) })),
    recentUsers: (recentResult.results ?? []).map((row) => ({
      id: row.id,
      username: row.username,
      maskedId: `${row.id.slice(0, 8)}…`,
      maskedEmail: row.email ? maskEmail(row.email) : null,
      status: row.status,
      vip: Number(row.vip) === 1,
      registered: Boolean(row.registered),
      firstSeenAt: Number(row.firstSeenAt),
      lastSeenAt: Number(row.lastSeenAt),
      visitCount: Number(row.visitCount),
      aiQuestions: Number(row.aiQuestions),
      savedCharts: Number(row.savedCharts),
      maskedIp: row.maskedIp,
      deviceLabel: row.deviceLabel,
      deviceCount: Number(row.deviceCount),
    })),
  };
}
