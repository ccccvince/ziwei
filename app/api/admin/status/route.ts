import { KNOWLEDGE_ENTRIES } from "../../../../lib/ziwei/knowledge";
import { BAZI_KNOWLEDGE_ENTRIES } from "../../../../lib/bazi/knowledge";
import { ZHOUYI_HEXAGRAMS } from "../../../../lib/zhouyi/calculate";
import { ZHOUYI_KNOWLEDGE_ENTRIES } from "../../../../lib/zhouyi/knowledge";
import { statSync, statfsSync } from "node:fs";
import { getHostMetrics } from "../../../../lib/server/metrics";
import { readAdminStatusCache, writeAdminStatusCache } from "../../../../lib/server/admin-status-cache";
import { getPersistentAdminStats } from "../../../../lib/server/analytics";
import { getAiConfigSummary } from "../../../../lib/server/ai-config";
import { isAdminRequest } from "../../../../lib/server/admin-auth";
import { listInviteCodes } from "../../../../lib/server/invites";
import { requestPublicOrigin } from "../../../../lib/server/request-origin";
import { getRegistrationSettings } from "../../../../lib/server/registration";
import { getAiCacheStats } from "../../../../lib/server/ai-cache";
import { getAnnouncement } from "../../../../lib/server/announcement";
import { getFeedbackAdminSummary } from "../../../../lib/server/feedback";

export const runtime = "edge";

function runtimeInfo() {
  try {
    const dbPath = process.env.SQLITE_PATH || "/data/ziwei.db";
    let dbBytes = statSync(dbPath).size;
    for (const suffix of ["-wal", "-shm"]) {
      try {
        dbBytes += statSync(`${dbPath}${suffix}`).size;
      } catch {
        // Optional sidecar file not present.
      }
    }
    const fs = statfsSync(dbPath);
    const diskTotalBytes = Number(fs.bsize) * Number(fs.blocks);
    const diskFreeBytes = Number(fs.bsize) * Number(fs.bavail);
    return { dbPath, dbBytes, diskTotalBytes, diskFreeBytes };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  }

  const respond = (payload: Record<string, unknown>) => Response.json({
    ...payload,
    service: {
      ...(payload.service as Record<string, unknown>),
      shareUrl: requestPublicOrigin(request),
    },
  }, { headers: { "cache-control": "no-store" } });

  const cached = readAdminStatusCache();
  if (cached) return respond(cached);

  const entries = KNOWLEDGE_ENTRIES.reduce<Record<string, number>>((summary, entry) => {
    summary[entry.school] = (summary[entry.school] ?? 0) + 1;
    return summary;
  }, {});
  for (const entry of BAZI_KNOWLEDGE_ENTRIES) {
    const group = `八字·${entry.group}`;
    entries[group] = (entries[group] ?? 0) + 1;
  }
  entries["周易·六十四卦"] = ZHOUYI_HEXAGRAMS.length;
  for (const entry of ZHOUYI_KNOWLEDGE_ENTRIES) {
    const group = `周易·${entry.group}`;
    entries[group] = (entries[group] ?? 0) + 1;
  }

  const liveMetrics = getHostMetrics();
  const aiConfig = await getAiConfigSummary();
  const registration = await getRegistrationSettings();
  let invites: Awaited<ReturnType<typeof listInviteCodes>> = [];
  let persistent: Awaited<ReturnType<typeof getPersistentAdminStats>> | null = null;
  let aiCache: Awaited<ReturnType<typeof getAiCacheStats>> | null = null;
  let announcement: Awaited<ReturnType<typeof getAnnouncement>> | null = null;
  let feedback: Awaited<ReturnType<typeof getFeedbackAdminSummary>> | null = null;
  try {
    [persistent, invites, aiCache] = await Promise.all([getPersistentAdminStats(), listInviteCodes(), getAiCacheStats()]);
    [announcement, feedback] = await Promise.all([getAnnouncement(true), getFeedbackAdminSummary()]);
  } catch {
    // Keep the host console available while a new database migration is applying.
  }

  const payload: Record<string, unknown> = {
    service: {
      online: true,
      version: "HOST-2026.08.18",
    },
    runtime: runtimeInfo(),
    ai: {
      ...aiConfig,
      diagnostics: liveMetrics.diagnostics ?? [],
    },
    registration,
    knowledge: {
      total: KNOWLEDGE_ENTRIES.length + BAZI_KNOWLEDGE_ENTRIES.length + ZHOUYI_HEXAGRAMS.length + ZHOUYI_KNOWLEDGE_ENTRIES.length,
      groups: entries,
      patternSource: "紫微主库：本地天纪附件去重摘要；格局：ziwei-doushu · MIT；八字：bazi-skill · MIT；周易：ZhouyiSimulator · Apache-2.0；易经笔记：用户 Word 附件摘要",
    },
    privacy: {
      storesQuestions: false,
      storesBirthData: true,
      note: "用户主动保存的命盘会持久保存；后台可见注册用户名、脱敏邮箱、脱敏 IP、设备摘要与使用汇总，不保存完整 IP，不展示命盘称呼、出生资料、问题原文或 AI 回答。",
    },
    metrics: {
      ...liveMetrics,
      totalChats: persistent?.totals.totalAiQuestions ?? liveMetrics.totalChats,
      aiSuccesses: persistent?.totals.aiSuccesses ?? liveMetrics.aiSuccesses,
      aiFailures: persistent?.totals.aiFailures ?? liveMetrics.aiFailures,
      categories: persistent?.categories ?? liveMetrics.categories,
    },
    audience: persistent?.totals ?? {
      totalUsers: 0,
      registeredUsers: 0,
      activeToday: 0,
      active7Days: 0,
      active30Days: 0,
      totalCharts: 0,
      totalVisits: 0,
      totalChartSaves: 0,
      totalAiQuestions: liveMetrics.totalChats,
      aiSuccesses: liveMetrics.aiSuccesses,
      aiFailures: liveMetrics.aiFailures,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      estimatedTokenQuestions: 0,
      cacheHitQuestions: 0,
    },
    trend: persistent?.trend ?? [],
    tokenModels: persistent?.tokenModels ?? [],
    aiCost: persistent?.aiCost
      ? {
          ...persistent.aiCost,
          savedCostUsd: aiCache?.savedCostUsd ?? 0,
        }
      : {
          currency: "USD",
          totalCostUsd: 0,
          inputCostUsd: 0,
          outputCostUsd: 0,
          todayCostUsd: 0,
          last7DaysCostUsd: 0,
          last30DaysCostUsd: 0,
          savedCostUsd: aiCache?.savedCostUsd ?? 0,
          billableQuestions: 0,
          avgCostPerQuestionUsd: 0,
          unmatchedModels: [],
          customRates: [],
        },
    aiCache: aiCache ?? { entries: 0, hits: 0, savedTokens: 0, savedCostUsd: 0, oldestAt: null, newestAt: null, ttlDays: 30, recentHits: [] },
    announcement: announcement ?? { title: "网站公告", content: "", enabled: false, updatedAt: 0 },
    feedback: feedback ?? { total: 0, open: 0, unread: 0 },
    chartGroups: persistent?.chartGroups ?? [],
    recentUsers: persistent?.recentUsers ?? [],
    invites,
  };

  writeAdminStatusCache(payload);
  return respond(payload);
}
