import { categoryOf, type AiQuestionCategory } from "./categories";

export type Category = AiQuestionCategory;

type HostMetrics = {
  startedAt: string;
  totalChats: number;
  aiSuccesses: number;
  aiFailures: number;
  lastChatAt: string | null;
  categories: Record<Category, number>;
};

const createMetrics = (): HostMetrics => ({
  startedAt: new Date().toISOString(),
  totalChats: 0,
  aiSuccesses: 0,
  aiFailures: 0,
  lastChatAt: null,
  categories: {
    整体命格: 0,
    事业: 0,
    财务: 0,
    关系: 0,
    运势: 0,
    健康: 0,
    迁移: 0,
    周易起卦: 0,
    其他: 0,
  },
});

export type AiDiagnosticEvent = {
  id: string;
  time: number;
  slot: string;
  model: string;
  status: number;
  error?: string;
  latencyMs?: number;
  failover?: boolean;
};

const MAX_DIAGNOSTICS = 40;
const shared = globalThis as typeof globalThis & {
  __xuanshuHostMetrics?: HostMetrics;
  __xuanshuAiDiagnostics?: AiDiagnosticEvent[];
};
const metrics = shared.__xuanshuHostMetrics ?? createMetrics();
shared.__xuanshuHostMetrics = metrics;
const diagnostics = shared.__xuanshuAiDiagnostics ?? [];
shared.__xuanshuAiDiagnostics = diagnostics;

export function recordChatRequest(question: string, forcedCategory?: Category) {
  metrics.totalChats += 1;
  metrics.lastChatAt = new Date().toISOString();
  metrics.categories[forcedCategory ?? categoryOf(question)] += 1;
}

export function recordChatResult(ok: boolean) {
  if (ok) metrics.aiSuccesses += 1;
  else metrics.aiFailures += 1;
}

export function recordAiDiagnostic(event: Omit<AiDiagnosticEvent, "id" | "time">) {
  const item: AiDiagnosticEvent = {
    id: Math.random().toString(36).slice(2, 10),
    time: Math.floor(Date.now() / 1000),
    ...event,
  };
  diagnostics.unshift(item);
  if (diagnostics.length > MAX_DIAGNOSTICS) diagnostics.length = MAX_DIAGNOSTICS;
}

export function getRecentAiDiagnostics() {
  return [...diagnostics];
}

export function getHostMetrics() {
  return {
    ...metrics,
    categories: { ...metrics.categories },
    uptimeSeconds: Math.max(0, Math.floor((Date.now() - new Date(metrics.startedAt).getTime()) / 1000)),
    diagnostics: getRecentAiDiagnostics(),
  };
}
