"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TokenPieChart } from "./TokenPieChart";
import { PayManagementPanel } from "./PayManagementPanel";
import { VipCardsPanel } from "./VipCardsPanel";

type AiProtocol = "anthropic" | "openai" | "openai-responses";
type AiAuthMode = "auto" | "bearer" | "x-api-key" | "api-key" | "x-goog-api-key" | "none";
type AiProfileSlot = "primary" | "backup" | "deep";
type AiRoutingSlot = "primary" | "backup";
type FeedbackThread = {
  id: string;
  userId: string;
  subject: string;
  status: "open" | "closed";
  createdAt: number;
  updatedAt: number;
  unread: number;
  messageCount: number;
  lastMessage: string;
  username: string | null;
  maskedEmail: string | null;
  vip?: boolean;
};
type FeedbackMessage = {
  id: string;
  threadId: string;
  sender: "user" | "admin";
  content: string;
  createdAt: number;
};

type InviteSummary = {
  id: string;
  codeHint: string;
  label: string;
  maxUses: number;
  useCount: number;
  expiresAt: number | null;
  disabled: boolean;
  expired: boolean;
  createdAt: number;
  lastUsedAt: number | null;
};

type InviteRedemption = {
  id: string;
  inviteId: string;
  userId: string;
  redeemedAt: number;
  codeHint: string;
  inviteLabel: string;
  username: string | null;
  maskedEmail: string | null;
  userStatus: string;
};

type AiProfileSummary = {
  slot: AiProfileSlot;
  displayName: string;
  configured: boolean;
  protocol: AiProtocol;
  authMode: AiAuthMode;
  model: string;
  baseUrl: string;
  endpoint: string;
  source: "database" | "environment" | "default";
  keySource: "database" | "environment" | "none";
  updatedAt: string | null;
};

const AI_PRESETS: Array<{
  id: string;
  label: string;
  protocol: AiProtocol;
  authMode: AiAuthMode;
  baseUrl: string;
  model: string;
}> = [
  { id: "deepseek-anthropic", label: "DeepSeek（Anthropic）", protocol: "anthropic", authMode: "auto", baseUrl: "https://api.deepseek.com/anthropic", model: "deepseek-v4-flash" },
  { id: "deepseek-openai", label: "DeepSeek（OpenAI）", protocol: "openai", authMode: "auto", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  { id: "openai-responses", label: "OpenAI Responses", protocol: "openai-responses", authMode: "auto", baseUrl: "https://api.openai.com/v1", model: "gpt-5.6-terra" },
  { id: "anthropic", label: "Anthropic Claude", protocol: "anthropic", authMode: "auto", baseUrl: "https://api.anthropic.com", model: "claude-sonnet-4-5" },
  { id: "gemini", label: "Google Gemini", protocol: "openai", authMode: "auto", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.6-flash" },
  { id: "dashscope", label: "阿里云百炼 / 通义", protocol: "openai", authMode: "auto", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus" },
  { id: "zhipu", label: "智谱 GLM", protocol: "openai", authMode: "auto", baseUrl: "https://open.bigmodel.cn/api/paas/v4", model: "glm-5.2" },
  { id: "moonshot", label: "Moonshot / Kimi", protocol: "openai", authMode: "auto", baseUrl: "https://api.moonshot.cn/v1", model: "moonshot-v1-8k" },
  { id: "stepfun", label: "StepFun · Step 3.7 Flash", protocol: "openai", authMode: "auto", baseUrl: "https://api.stepfun.com/v1", model: "step-3.7-flash" },
  { id: "stepfun-plan", label: "StepFun · Step Plan 国际版", protocol: "openai", authMode: "auto", baseUrl: "https://api.stepfun.ai/step_plan/v1", model: "step-3.7-flash" },
  { id: "nvidia", label: "NVIDIA NIM（英伟达官方）", protocol: "openai", authMode: "bearer", baseUrl: "https://integrate.api.nvidia.com/v1", model: "stepfun-ai/step-5-preview" },
  { id: "siliconflow", label: "硅基流动", protocol: "openai", authMode: "auto", baseUrl: "https://api.siliconflow.cn/v1", model: "deepseek-ai/DeepSeek-V3.2" },
  { id: "openrouter", label: "OpenRouter", protocol: "openai", authMode: "auto", baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-5" },
  { id: "opencode-zen-gpt", label: "OpenCode Zen · GPT", protocol: "openai-responses", authMode: "bearer", baseUrl: "https://opencode.ai/zen/v1/responses", model: "gpt-5.6-terra" },
  { id: "opencode-zen-chat", label: "OpenCode Zen · DeepSeek / GLM", protocol: "openai", authMode: "bearer", baseUrl: "https://opencode.ai/zen/v1/chat/completions", model: "deepseek-v4-flash" },
  { id: "opencode-go-chat", label: "OpenCode Go · DeepSeek / GLM", protocol: "openai", authMode: "bearer", baseUrl: "https://opencode.ai/zen/go/v1/chat/completions", model: "deepseek-v4-flash" },
  { id: "opencode-go-gpt", label: "OpenCode Go · GPT 5.6 Luna", protocol: "openai-responses", authMode: "bearer", baseUrl: "https://opencode.ai/zen/go/v1/responses", model: "gpt-5.6-luna" },
];

function detectAiPreset(protocol: AiProtocol, baseUrl: string) {
  const normalized = baseUrl.replace(/\/+$/, "");
  return AI_PRESETS.find((preset) => {
    const target = preset.baseUrl.replace(/\/+$/, "");
    return preset.protocol === protocol && (
      normalized === target
      || (preset.protocol === "openai" && normalized === `${target}/chat/completions`)
    );
  })?.id ?? "custom";
}

async function readAdminJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    const contentType = response.headers.get("content-type") ?? "";
    const responseKind = /html/i.test(contentType) || /^\s*<!doctype html/i.test(text) ? "HTML 页面" : "非 JSON 内容";
    throw new Error(`服务器返回了${responseKind}（HTTP ${response.status}），可能是网关或部署异常，请稍后重试。`);
  }
}

type StatusData = {
  service: { online: boolean; version: string; shareUrl: string };
  runtime: { dbPath: string; dbBytes: number; diskTotalBytes: number; diskFreeBytes: number } | null;
  ai: AiProfileSummary & {
    activeSlot: AiRoutingSlot;
    autoFailover: boolean;
    routingUpdatedAt: string | null;
    profiles: Record<AiProfileSlot, AiProfileSummary>;
    diagnostics?: Array<{
      id: string;
      time: number;
      slot: string;
      model: string;
      status: number;
      error?: string;
      latencyMs?: number;
      failover?: boolean;
    }>;
  };
  registration: {
    inviteRequired: boolean;
    emailVerificationEnabled: boolean;
    resendConfigured: boolean;
    fromAddress: string;
  };
  knowledge: { total: number; groups: Record<string, number>; patternSource: string };
  privacy: { storesQuestions: boolean; storesBirthData: boolean; note: string };
  metrics: {
    startedAt: string;
    totalChats: number;
    aiSuccesses: number;
    aiFailures: number;
    lastChatAt: string | null;
    categories: Record<string, number>;
    uptimeSeconds: number;
  };
  audience: {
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
  trend: Array<{ day: string; users: number; saves: number; ai: number; inputTokens: number; outputTokens: number; costUsd: number }>;
  tokenModels: Array<{
    model: string;
    requests: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    inputUsdPer1M: number;
    outputUsdPer1M: number;
    pricingSource: "custom" | "builtin" | "fallback";
    inputCostUsd: number;
    outputCostUsd: number;
    totalCostUsd: number;
  }>;
  aiCost: {
    currency: "USD";
    totalCostUsd: number;
    inputCostUsd: number;
    outputCostUsd: number;
    todayCostUsd: number;
    last7DaysCostUsd: number;
    last30DaysCostUsd: number;
    savedCostUsd: number;
    billableQuestions: number;
    avgCostPerQuestionUsd: number;
    unmatchedModels: string[];
    customRates: Array<{
      model: string;
      inputUsdPer1M: number;
      outputUsdPer1M: number;
      updatedAt: string;
    }>;
  };
  aiCache: {
    entries: number;
    hits: number;
    savedTokens: number;
    savedCostUsd: number;
    oldestAt: number | null;
    newestAt: number | null;
    ttlDays: number;
    recentHits: Array<{ mode: string; model: string; hitCount: number; savedTokens: number; savedCostUsd: number; lastHitAt: number }>;
  };
  announcement: {
    title: string;
    content: string;
    enabled: boolean;
    updatedAt: number;
  };
  feedback: { total: number; open: number; unread: number };
  chartGroups: Array<{ gender: string; calendar: string; count: number }>;
  recentUsers: Array<{
    id: string;
    maskedId: string;
    username: string | null;
    maskedEmail: string | null;
    status: string;
    vip: boolean;
    vipLevel?: number;
    vipExpiresAt?: number | null;
    registered: boolean;
    firstSeenAt: number;
    lastSeenAt: number;
    visitCount: number;
    aiQuestions: number;
    savedCharts: number;
    maskedIp: string;
    deviceLabel: string;
    deviceCount: number;
  }>;
  invites: InviteSummary[];
};

type AdminUser = StatusData["recentUsers"][number];

function formatUptime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours} 小时 ${minutes} 分钟` : `${minutes} 分钟`;
}

function formatTime(seconds: number) {
  return new Date(seconds * 1000).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function formatTokens(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}K`;
  return String(value);
}

function formatUsd(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "$0.00";
  if (value < 0.01) return `$${value.toFixed(4)}`;
  if (value < 1) return `$${value.toFixed(3)}`;
  return `$${value.toFixed(2)}`;
}

function formatUsdRate(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "$0";
  return `$${Number(value.toFixed(4)).toString()}`;
}

function formatBytes(value: number) {
  if (value >= 1024 * 1024 * 1024) return `${(value / 1024 / 1024 / 1024).toFixed(1)} GB`;
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`;
  if (value >= 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${value} B`;
}

export default function AdminDashboard({ requireAuth = false }: { requireAuth?: boolean }) {
  const [status, setStatus] = useState<StatusData | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [token, setToken] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [needsAuth, setNeedsAuth] = useState(requireAuth);
  const [authChecking, setAuthChecking] = useState(false);
  const [authError, setAuthError] = useState("");
  const [aiBaseUrl, setAiBaseUrl] = useState("");
  const [aiProtocol, setAiProtocol] = useState<AiProtocol | "">("");
  const [aiAuthMode, setAiAuthMode] = useState<AiAuthMode | "">("");
  const [aiPreset, setAiPreset] = useState("custom");
  const [aiDisplayName, setAiDisplayName] = useState("");
  const [aiModel, setAiModel] = useState("");
  const [aiApiKey, setAiApiKey] = useState("");
  const [aiSaving, setAiSaving] = useState(false);
  const [aiNotice, setAiNotice] = useState("");
  const [pricingModel, setPricingModel] = useState("");
  const [pricingInputUsd, setPricingInputUsd] = useState("");
  const [pricingOutputUsd, setPricingOutputUsd] = useState("");
  const [pricingSaving, setPricingSaving] = useState(false);
  const [pricingNotice, setPricingNotice] = useState("");
  const [aiSlot, setAiSlot] = useState<AiProfileSlot>("primary");
  const [activeAiSlot, setActiveAiSlot] = useState<AiRoutingSlot>("primary");
  const [autoFailover, setAutoFailover] = useState(true);
  const [routingSaving, setRoutingSaving] = useState(false);
  const [inviteLabel, setInviteLabel] = useState("");
  const [inviteMaxUses, setInviteMaxUses] = useState("1");
  const [inviteExpiresDays, setInviteExpiresDays] = useState("30");
  const [inviteSaving, setInviteSaving] = useState(false);
  const [inviteNotice, setInviteNotice] = useState("");
  const [createdInviteCode, setCreatedInviteCode] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);
  const [inviteRedemptions, setInviteRedemptions] = useState<InviteRedemption[]>([]);
  const [inviteUsageFilter, setInviteUsageFilter] = useState("");
  const [inviteUsageQuery, setInviteUsageQuery] = useState("");
  const [inviteUsageLoading, setInviteUsageLoading] = useState(false);
  const [inviteRequired, setInviteRequired] = useState(true);
  const [emailVerificationEnabled, setEmailVerificationEnabled] = useState(false);
  const [registrationSaving, setRegistrationSaving] = useState(false);
  const [registrationNotice, setRegistrationNotice] = useState("");
  const [cacheClearing, setCacheClearing] = useState(false);
  const [purging, setPurging] = useState(false);
  const [trendNotice, setTrendNotice] = useState("");
  const [cacheNotice, setCacheNotice] = useState("");
  const [announcementTitle, setAnnouncementTitle] = useState("网站公告");
  const [announcementContent, setAnnouncementContent] = useState("");
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [announcementSaving, setAnnouncementSaving] = useState(false);
  const [announcementNotice, setAnnouncementNotice] = useState("");
  const [feedbackThreads, setFeedbackThreads] = useState<FeedbackThread[]>([]);
  const [selectedFeedback, setSelectedFeedback] = useState<{ thread: FeedbackThread; messages: FeedbackMessage[] } | null>(null);
  const [feedbackReply, setFeedbackReply] = useState("");
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState("");
  const [userSavingId, setUserSavingId] = useState("");
  const [userNotice, setUserNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  const [usersList, setUsersList] = useState<AdminUser[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersPage, setUsersPage] = useState(1);
  const [usersTotalPages, setUsersTotalPages] = useState(1);
  const [usersQuery, setUsersQuery] = useState("");
  const [usersFilter, setUsersFilter] = useState<"all" | "registered" | "vip" | "frozen" | "anonymous">("all");
  const [usersLoading, setUsersLoading] = useState(false);
  const aiEditorReady = useRef(false);
  const announcementEditorReady = useRef(false);
  const needsAuthRef = useRef(requireAuth);
  const initialLoadDone = useRef(false);
  const prevFeedbackUnreadRef = useRef<number | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<"overview" | "users" | "ai" | "cards" | "pay" | "system">("overview");

  const refreshUsers = useCallback(async (
    accessToken = token,
    page = 1,
    query = usersQuery,
    filter = usersFilter,
  ) => {
    setUsersLoading(true);
    setUserNotice("");
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "20");
      params.set("type", filter);
      if (query.trim()) params.set("query", query.trim());
      const response = await fetch(`/api/admin/users?${params.toString()}`, {
        cache: "no-store",
        headers: accessToken ? { authorization: `Bearer ${accessToken}` } : {},
      });
      if (!response.ok) return;
      const payload = await response.json() as {
        users: AdminUser[];
        total: number;
        page: number;
        totalPages: number;
      };
      setUsersList(payload.users || []);
      setUsersTotal(payload.total || 0);
      setUsersPage(payload.page || 1);
      setUsersTotalPages(payload.totalPages || 1);
    } catch (cause) {
      setUserNotice(cause instanceof Error ? cause.message : "获取用户列表失败。");
    } finally {
      setUsersLoading(false);
    }
  }, [token, usersQuery, usersFilter]);

  const refreshFeedback = useCallback(async (accessToken = token) => {
    const response = await fetch("/api/admin/feedback", {
      cache: "no-store",
      headers: accessToken ? { authorization: `Bearer ${accessToken}` } : {},
    });
    if (!response.ok) return;
    const payload = await response.json() as { threads?: FeedbackThread[] };
    setFeedbackThreads(payload.threads ?? []);
  }, [token]);

  const refreshInviteUsage = useCallback(async (accessToken = token, filter = inviteUsageFilter, query = inviteUsageQuery) => {
    setInviteUsageLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter) params.set("inviteId", filter);
      if (query.trim()) params.set("query", query.trim());
      const response = await fetch(`/api/admin/invites?${params.toString()}`, {
        cache: "no-store",
        headers: accessToken ? { authorization: `Bearer ${accessToken}` } : {},
      });
      if (!response.ok) return;
      const payload = await response.json() as { redemptions?: InviteRedemption[] };
      setInviteRedemptions(payload.redemptions ?? []);
    } finally {
      setInviteUsageLoading(false);
    }
  }, [token, inviteUsageFilter, inviteUsageQuery]);

  const refresh = useCallback(async (accessToken = token, fromSubmit = false) => {
    try {
      const response = await fetch("/api/admin/status", {
        cache: "no-store",
        headers: accessToken ? { authorization: `Bearer ${accessToken}` } : {},
      });
      if (response.status === 401) {
        needsAuthRef.current = true;
        setNeedsAuth(true);
        setStatus(null);
        setError("");
        setAuthError(fromSubmit ? "管理员口令不正确，请重新输入。" : "");
        return;
      }
      if (!response.ok) throw new Error("无法读取主机状态");
      const next = await response.json() as StatusData;
      setAuthError("");
      setStatus(next);
      setUsersList((prev) => prev.length === 0 ? (next.recentUsers || []) : prev);
      setUsersTotal((prev) => prev === 0 ? (next.audience.totalUsers || next.recentUsers?.length || 0) : prev);
      setInviteRequired(next.registration.inviteRequired);
      setEmailVerificationEnabled(next.registration.emailVerificationEnabled);
      setActiveAiSlot(next.ai.activeSlot);
      setAutoFailover(next.ai.autoFailover);
      if (!aiEditorReady.current) {
        const initialSlot = next.ai.activeSlot;
        const profile = next.ai.profiles[initialSlot];
        setAiSlot(initialSlot);
        setAiBaseUrl(profile.baseUrl);
        setAiProtocol(profile.protocol);
        setAiAuthMode(profile.authMode);
        setAiPreset(detectAiPreset(profile.protocol, profile.baseUrl));
        setAiDisplayName(profile.displayName);
        setAiModel(profile.model);
        aiEditorReady.current = true;
      }
      if (!announcementEditorReady.current) {
        setAnnouncementTitle(next.announcement.title);
        setAnnouncementContent(next.announcement.content);
        setAnnouncementEnabled(next.announcement.enabled);
        announcementEditorReady.current = true;
      }
      setNeedsAuth(false);
      needsAuthRef.current = false;
      setError("");
      if (!initialLoadDone.current) {
        initialLoadDone.current = true;
        void refreshFeedback(accessToken);
        void refreshInviteUsage(accessToken);
      }
      return next;
    } catch {
      setError("暂时无法读取云端状态，请稍后再试。");
      return null;
    } finally {
      setAuthChecking(false);
    }
  }, [token, refreshFeedback, refreshInviteUsage]);

  useEffect(() => {
    const savedToken = window.sessionStorage.getItem("xuanshu-admin-token") || "";
    const poll = () => {
      if (document.hidden || needsAuthRef.current) return;
      void refresh();
    };
    const initialRefresh = window.setTimeout(() => {
      if (requireAuth && !savedToken) {
        needsAuthRef.current = true;
        setNeedsAuth(true);
        return;
      }
      if (savedToken) {
        setToken(savedToken);
        if (requireAuth) setAuthChecking(true);
      }
      void refresh(savedToken);
    }, 0);
    const timer = window.setInterval(poll, 30000);
    const onVisibility = () => {
      if (document.hidden || needsAuthRef.current) return;
      void refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh, requireAuth]);

  useEffect(() => {
    const unread = status?.feedback.unread;
    if (unread === undefined) return;
    const prev = prevFeedbackUnreadRef.current;
    prevFeedbackUnreadRef.current = unread;
    if (prev !== undefined && unread > prev) void refreshFeedback();
  }, [status?.feedback.unread, refreshFeedback]);

  useEffect(() => {
    if (activeTab === "users" && token) {
      void refreshUsers(token, usersPage, usersQuery, usersFilter);
    }
  }, [activeTab, token, usersPage, usersFilter, refreshUsers]);

  function submitToken(event: React.FormEvent) {
    event.preventDefault();
    const nextToken = tokenInput.trim();
    if (!nextToken) return;
    window.sessionStorage.setItem("xuanshu-admin-token", nextToken);
    setToken(nextToken);
    setAuthChecking(true);
    setAuthError("");
    void refresh(nextToken, true);
  }

  async function copyShareUrl() {
    if (!status) return;
    await navigator.clipboard.writeText(status.service.shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function saveAiConfig(event: React.FormEvent) {
    event.preventDefault();
    setAiSaving(true);
    setAiNotice("");
    let saved = false;
    try {
      const response = await fetch("/api/admin/ai-config", {
        method: "PUT",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ slot: aiSlot, displayName: aiDisplayName, protocol: aiProtocol || status?.ai.profiles[aiSlot].protocol || "anthropic", authMode: aiAuthMode || status?.ai.profiles[aiSlot].authMode || "auto", baseUrl: aiBaseUrl, model: aiModel, apiKey: aiApiKey }),
      });
      const payload = await readAdminJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || "保存失败");
      saved = true;
      setAiApiKey("");
      setAiNotice("已保存，正在检查接口连通性…");
      const testResponse = await fetch("/api/admin/ai-config/test", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ slot: aiSlot }),
      });
      const testPayload = await readAdminJson<{ ok?: boolean; error?: string; latencyMs?: number }>(testResponse);
      setAiNotice(testPayload.ok ? `已生效，接口连通正常（${testPayload.latencyMs ?? 0}ms）` : `配置已保存，但连接检查失败：${testPayload.error || "请稍后重试"}`);
      await refresh();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "请稍后重试";
      setAiNotice(saved ? `配置已保存，但连接检查失败：${message}` : message);
      if (saved) await refresh();
    } finally {
      setAiSaving(false);
    }
  }

  function editAiProfile(slot: AiProfileSlot) {
    const profile = status?.ai.profiles[slot];
    setAiSlot(slot);
    setAiApiKey("");
    setAiNotice("");
    if (!profile) return;
    setAiBaseUrl(profile.baseUrl);
    setAiProtocol(profile.protocol);
    setAiAuthMode(profile.authMode);
    setAiPreset(detectAiPreset(profile.protocol, profile.baseUrl));
    setAiDisplayName(profile.displayName);
    setAiModel(profile.model);
  }

  async function saveAiRouting() {
    setRoutingSaving(true);
    setAiNotice("");
    try {
      const response = await fetch("/api/admin/ai-config", {
        method: "PUT",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ action: "routing", activeSlot: activeAiSlot, autoFailover }),
      });
      const payload = await readAdminJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || "切换失败");
      setAiNotice(`已切换为${activeAiSlot === "primary" ? "主接口" : "备用接口"}${autoFailover ? "，自动备用已开启" : ""}。`);
      await refresh();
    } catch (cause) {
      setAiNotice(cause instanceof Error ? cause.message : "切换失败");
    } finally {
      setRoutingSaving(false);
    }
  }

  function prefillModelPricing(model: string, inputUsd: number, outputUsd: number) {
    setPricingModel(model);
    setPricingInputUsd(String(inputUsd));
    setPricingOutputUsd(String(outputUsd));
    setPricingNotice("");
  }

  async function saveModelPricing(event: React.FormEvent) {
    event.preventDefault();
    if (!pricingModel.trim()) return;
    setPricingSaving(true);
    setPricingNotice("");
    try {
      const response = await fetch("/api/admin/ai-pricing", {
        method: "PUT",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          model: pricingModel.trim(),
          inputUsdPer1M: Number(pricingInputUsd),
          outputUsdPer1M: Number(pricingOutputUsd),
        }),
      });
      const payload = await readAdminJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || "保存美元单价失败。");
      setPricingNotice(`已保存 ${pricingModel.trim()} 的美元单价，历史与每日耗费已重算。`);
      setPricingModel("");
      setPricingInputUsd("");
      setPricingOutputUsd("");
      await refresh();
    } catch (cause) {
      setPricingNotice(cause instanceof Error ? cause.message : "保存美元单价失败。");
    } finally {
      setPricingSaving(false);
    }
  }

  async function resetModelPricing(model: string) {
    setPricingSaving(true);
    setPricingNotice("");
    try {
      const response = await fetch(`/api/admin/ai-pricing?model=${encodeURIComponent(model)}`, {
        method: "DELETE",
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });
      const payload = await readAdminJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || "恢复默认单价失败。");
      setPricingNotice(`已恢复 ${model} 为内置美元基准单价。`);
      await refresh();
    } catch (cause) {
      setPricingNotice(cause instanceof Error ? cause.message : "恢复默认单价失败。");
    } finally {
      setPricingSaving(false);
    }
  }

  async function createInvite(event: React.FormEvent) {
    event.preventDefault();
    setInviteSaving(true);
    setInviteNotice("");
    setCreatedInviteCode("");
    try {
      const response = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ label: inviteLabel, maxUses: Number(inviteMaxUses), expiresDays: inviteExpiresDays ? Number(inviteExpiresDays) : null }),
      });
      const payload = await response.json() as { code?: string; error?: string };
      if (!response.ok || !payload.code) throw new Error(payload.error || "邀请码创建失败。");
      setCreatedInviteCode(payload.code);
      setInviteNotice("邀请码已创建。完整内容只在这里显示一次，请立即复制。");
      setInviteLabel("");
      await refresh();
    } catch (cause) {
      setInviteNotice(cause instanceof Error ? cause.message : "邀请码创建失败。");
    } finally {
      setInviteSaving(false);
    }
  }

  async function copyInviteCode() {
    if (!createdInviteCode) return;
    await navigator.clipboard.writeText(createdInviteCode);
    setInviteCopied(true);
    window.setTimeout(() => setInviteCopied(false), 1800);
  }

  async function saveRegistrationConfig() {
    setRegistrationSaving(true);
    setRegistrationNotice("");
    try {
      const response = await fetch("/api/admin/registration-config", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ inviteRequired, emailVerificationEnabled }),
      });
      const payload = await readAdminJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || "注册设置保存失败。");
      setRegistrationNotice("注册方式已更新。");
      await refresh();
    } catch (cause) {
      setRegistrationNotice(cause instanceof Error ? cause.message : "注册设置保存失败。");
    } finally {
      setRegistrationSaving(false);
    }
  }

  async function toggleInvite(invite: InviteSummary) {
    setInviteSaving(true);
    setInviteNotice("");
    try {
      const response = await fetch("/api/admin/invites", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ id: invite.id, disabled: !invite.disabled }),
      });
      const payload = await readAdminJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || "邀请码状态更新失败。");
      setInviteNotice(invite.disabled ? "邀请码已重新启用。" : "邀请码已停用。 ");
      await refresh();
      await refreshInviteUsage();
    } catch (cause) {
      setInviteNotice(cause instanceof Error ? cause.message : "邀请码状态更新失败。");
    } finally {
      setInviteSaving(false);
    }
  }

  async function setUserStatus(user: StatusData["recentUsers"][number], status: "active" | "frozen") {
    if (!user.registered || user.status === status) return;
    const action = status === "frozen" ? "冻结" : "恢复";
    if (!window.confirm(`确定${action}「${user.username || user.maskedId}」吗？${status === "frozen" ? "该账号会立即退出所有设备。" : ""}`)) return;
    setUserSavingId(user.id);
    setUserNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ id: user.id, status }),
      });
      const payload = await readAdminJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || "账号状态更新失败。 ");
      setUserNotice(status === "frozen" ? "账号已冻结，并已退出所有设备。" : "账号已恢复正常登录。 ");
      setUsersList((prev) => prev.map((u) => u.id === user.id ? { ...u, status } : u));
      await refresh();
    } catch (cause) {
      setUserNotice(cause instanceof Error ? cause.message : "账号状态更新失败。 ");
    } finally {
      setUserSavingId("");
    }
  }

  async function setUserVip(user: StatusData["recentUsers"][number], vip: boolean) {
    if (!user.registered || user.vip === vip) return;
    let durationDays: number | null = null;
    if (vip) {
      const input = window.prompt(`为「${user.username || user.maskedId}」开通 VIP。\n请输入有效天数（30 为月卡，365 为年卡，0 为永久）：`, "30");
      if (input === null) return;
      durationDays = Math.max(0, parseInt(input.trim(), 10) || 0);
    } else {
      if (!window.confirm(`确定取消「${user.username || user.maskedId}」的 VIP 吗？取消后该用户的深度解读将被停用。`)) return;
    }
    setUserSavingId(user.id);
    setUserNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ id: user.id, vip, durationDays }),
      });
      const payload = await response.json() as { error?: string; vipExpiresAt?: number | null };
      if (!response.ok) throw new Error(payload.error || "VIP 状态更新失败。 ");
      setUserNotice(vip ? (durationDays ? `已开通 VIP（${durationDays} 天）。` : "已开通永久 VIP。") : "已取消 VIP。");
      setUsersList((prev) => prev.map((u) => u.id === user.id ? { ...u, vip, vipExpiresAt: payload.vipExpiresAt } : u));
      await refresh();
    } catch (cause) {
      setUserNotice(cause instanceof Error ? cause.message : "VIP 状态更新失败。 ");
    } finally {
      setUserSavingId("");
    }
  }

  async function toggleFeedbackUserVip(grantVip: boolean) {
    if (!selectedFeedback || !selectedFeedback.thread.userId) return;
    const username = selectedFeedback.thread.username || `用户 ${selectedFeedback.thread.userId.slice(0, 8)}…`;
    let durationDays = 30;
    if (grantVip) {
      const input = window.prompt(`为「${username}」开通 VIP。\n请输入有效天数（30 为月卡，365 为年卡，0 为永久）：`, "30");
      if (input === null) return;
      durationDays = Math.max(0, parseInt(input.trim(), 10) || 0);
    } else {
      if (!window.confirm(`确定取消「${username}」的 VIP 会员吗？`)) return;
    }
    setFeedbackSaving(true);
    setFeedbackNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ id: selectedFeedback.thread.userId, vip: grantVip, durationDays }),
      });
      const payload = await response.json() as { error?: string; ok?: boolean; vipExpiresAt?: number | null };
      if (!response.ok || !payload.ok) throw new Error(payload.error || "VIP 更新失败。");
      setSelectedFeedback((prev) => prev ? {
        ...prev,
        thread: { ...prev.thread, vip: grantVip },
      } : null);
      setFeedbackThreads((prev) => prev.map((t) => t.id === selectedFeedback.thread.id ? { ...t, vip: grantVip } : t));
      setUsersList((prev) => prev.map((u) => u.id === selectedFeedback.thread.userId ? { ...u, vip: grantVip, vipExpiresAt: payload.vipExpiresAt } : u));
      setFeedbackNotice(grantVip ? "已成功为该用户开通 VIP 权益！" : "已取消该用户的 VIP 权益。");
      if (grantVip && !feedbackReply.trim()) {
        const periodText = durationDays > 0 ? `（${durationDays} 天）` : "（永久）";
        setFeedbackReply(`您好，已为您开通 VIP 会员权益${periodText}，每日享 100 次问盘额度、深度解读及 50 份命盘保存，祝您使用愉快！`);
      }
      await refresh();
    } catch (cause) {
      setFeedbackNotice(cause instanceof Error ? cause.message : "VIP 更新失败。");
    } finally {
      setFeedbackSaving(false);
    }
  }

  async function exportAdminData() {
    setExporting(true);
    setError("");
    try {
      const response = await fetch("/api/admin/export", {
        cache: "no-store",
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) throw new Error("数据导出失败。 ");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `zhiwei-admin-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "数据导出失败。 ");
    } finally {
      setExporting(false);
    }
  }

  async function purgeUsageEvents() {
    if (!window.confirm("确定清理 180 天前的访问与使用事件记录吗？趋势图会随之缩短。")) return;
    setPurging(true);
    setTrendNotice("");
    try {
      const response = await fetch("/api/admin/usage-events", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ days: 180 }),
      });
      const payload = await response.json() as { deleted?: number; error?: string };
      if (!response.ok) throw new Error(payload.error || "清理失败。");
      setTrendNotice(`已清理 ${payload.deleted ?? 0} 条旧事件记录。`);
      await refresh();
    } catch (cause) {
      setTrendNotice(cause instanceof Error ? cause.message : "清理失败。");
    } finally {
      setPurging(false);
    }
  }

  async function clearAnswerCache() {
    if (!window.confirm("确定清空全部 AI 回答缓存吗？清空后，相同问题会重新调用模型。")) return;
    setCacheClearing(true);
    setCacheNotice("");
    try {
      const response = await fetch("/api/admin/ai-cache", {
        method: "DELETE",
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });
      const payload = await readAdminJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || "缓存清理失败。");
      setCacheNotice("AI 回答缓存已清空。");
      await refresh();
    } catch (cause) {
      setCacheNotice(cause instanceof Error ? cause.message : "缓存清理失败。");
    } finally {
      setCacheClearing(false);
    }
  }

  async function saveAnnouncement() {
    setAnnouncementSaving(true);
    setAnnouncementNotice("");
    try {
      const response = await fetch("/api/admin/announcement", {
        method: "PUT",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          title: announcementTitle,
          content: announcementContent,
          enabled: announcementEnabled,
        }),
      });
      const payload = await readAdminJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || "公告设置保存失败。");
      setAnnouncementNotice("公告已更新。");
      announcementEditorReady.current = false;
      await refresh();
    } catch (cause) {
      setAnnouncementNotice(cause instanceof Error ? cause.message : "公告设置保存失败。");
    } finally {
      setAnnouncementSaving(false);
    }
  }

  async function openFeedbackThread(threadId: string) {
    setFeedbackSaving(true);
    setFeedbackNotice("");
    try {
      const response = await fetch("/api/admin/feedback", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ threadId, action: "mark-read" }),
      });
      const payload = await response.json() as { thread?: FeedbackThread; messages?: FeedbackMessage[]; error?: string };
      if (!response.ok || !payload.thread) throw new Error(payload.error || "反馈无法读取。");
      setSelectedFeedback({ thread: payload.thread, messages: payload.messages ?? [] });
      setFeedbackThreads((current) => current.map((thread) => thread.id === threadId ? { ...thread, unread: 0 } : thread));
    } catch (cause) {
      setFeedbackNotice(cause instanceof Error ? cause.message : "反馈无法读取。");
    } finally {
      setFeedbackSaving(false);
    }
  }

  async function sendFeedbackReply(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedFeedback || feedbackReply.trim().length < 2) return;
    setFeedbackSaving(true);
    setFeedbackNotice("");
    try {
      const response = await fetch("/api/admin/feedback", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ threadId: selectedFeedback.thread.id, content: feedbackReply }),
      });
      const payload = await response.json() as { thread?: FeedbackThread; messages?: FeedbackMessage[]; error?: string };
      if (!response.ok || !payload.thread) throw new Error(payload.error || "回复无法发送。");
      setSelectedFeedback({ thread: payload.thread, messages: payload.messages ?? [] });
      setFeedbackReply("");
      setFeedbackNotice("回复已发送。");
      await refreshFeedback();
    } catch (cause) {
      setFeedbackNotice(cause instanceof Error ? cause.message : "回复无法发送。");
    } finally {
      setFeedbackSaving(false);
    }
  }

  async function changeFeedbackStatus(status: "open" | "closed") {
    if (!selectedFeedback) return;
    setFeedbackSaving(true);
    setFeedbackNotice("");
    try {
      const response = await fetch("/api/admin/feedback", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ threadId: selectedFeedback.thread.id, action: "status", status }),
      });
      const payload = await response.json() as { thread?: FeedbackThread; messages?: FeedbackMessage[]; error?: string };
      if (!response.ok || !payload.thread) throw new Error(payload.error || "状态无法更新。");
      setSelectedFeedback({ thread: payload.thread, messages: payload.messages ?? [] });
      setFeedbackNotice(status === "closed" ? "这条反馈已结束。" : "这条反馈已重新打开。");
      await refreshFeedback();
    } catch (cause) {
      setFeedbackNotice(cause instanceof Error ? cause.message : "状态无法更新。");
    } finally {
      setFeedbackSaving(false);
    }
  }

  const maxCategory = Math.max(1, ...Object.values(status?.metrics.categories ?? {}));
  const maxTrend = Math.max(1, ...(status?.trend ?? []).flatMap((item) => [item.users, item.saves, item.ai]));
  const maxTokenTrend = Math.max(1, ...(status?.trend ?? []).map((item) => item.inputTokens + item.outputTokens));
  const maxCostTrend = Math.max(0.000001, ...(status?.trend ?? []).map((item) => item.costUsd ?? 0));
  const knownPricingModels = useMemo(() => {
    const names = new Set<string>();
    for (const item of status?.tokenModels ?? []) {
      if (item.model && item.model !== "未知模型") names.add(item.model);
    }
    if (status?.ai.profiles) {
      for (const slot of ["primary", "backup", "deep"] as const) {
        const model = status.ai.profiles[slot]?.model;
        if (model) names.add(model);
      }
    }
    return Array.from(names);
  }, [status]);
  const modelSuggestions = aiPreset === "stepfun" || aiPreset === "stepfun-plan"
    ? ["step-3.7-flash", "step-3.5-flash", "step-5-preview"]
    : aiPreset === "nvidia"
      ? ["stepfun-ai/step-5-preview"]
      : [];
  const aiSuccessRate = useMemo(() => {
    const total = status?.audience.totalAiQuestions ?? 0;
    return total ? Math.round((status?.audience.aiSuccesses ?? 0) / total * 100) : 0;
  }, [status]);

  function applyAiPreset(id: string) {
    setAiPreset(id);
    const preset = AI_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    setAiProtocol(preset.protocol);
    setAiAuthMode(preset.authMode);
    setAiBaseUrl(preset.baseUrl);
    setAiModel(preset.model);
    setAiNotice("");
  }

  if (needsAuth) {
    return (
      <main className="admin-login-shell">
        <form className="admin-login-card" onSubmit={submitToken}>
          <span className="seal">微</span>
          <span className="section-kicker">知微 · 管理后台</span>
          <h1>{authChecking ? "正在校验管理员权限…" : "请输入管理员口令"}</h1>
          <p>前台对所有人开放，后台数据与 AI 配置只对你开放。口令仅保存在当前浏览器会话中。</p>
          <input
            type="password"
            value={tokenInput}
            onChange={(event) => {
              setTokenInput(event.target.value);
              if (authError) setAuthError("");
            }}
            placeholder="管理员口令"
            disabled={authChecking}
            autoFocus
          />
          {authError && <p className="admin-error" role="alert">{authError}</p>}
          <button type="submit" disabled={authChecking || !tokenInput.trim()}>
            {authChecking ? "验证中…" : "进入后台"}
          </button>
          <Link href="/">返回公开前台</Link>
        </form>
      </main>
    );
  }

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <Link className="brand" href="/" aria-label="返回知微前台"><span className="seal">微</span><span><strong>知微</strong></span></Link>
        <div className="admin-live"><i /> 云端服务运行中</div>
        <Link className="admin-back" href="/">返回前台 ↗</Link>
      </header>

      <nav className="admin-quick-nav" aria-label="后台分组导航">
        <div>
          <span>后台</span>
          <button type="button" className={`admin-tab${activeTab === "overview" ? " active" : ""}`} onClick={() => setActiveTab("overview")}>数据概览</button>
          <button type="button" className={`admin-tab${activeTab === "users" ? " active" : ""}`} onClick={() => setActiveTab("users")}>用户{status?.feedback.unread ? <i>{status.feedback.unread}</i> : ""}</button>
          <button type="button" className={`admin-tab${activeTab === "ai" ? " active" : ""}`} onClick={() => setActiveTab("ai")}>AI 接口</button>
          <button type="button" className={`admin-tab${activeTab === "cards" ? " active" : ""}`} onClick={() => setActiveTab("cards")}>VIP 卡密</button>
          <button type="button" className={`admin-tab${activeTab === "pay" ? " active" : ""}`} onClick={() => setActiveTab("pay")}>扫码通道</button>
          <button type="button" className={`admin-tab${activeTab === "system" ? " active" : ""}`} onClick={() => setActiveTab("system")}>系统</button>
        </div>
      </nav>

      <section className="admin-main" id="admin-overview">
        <div className="admin-hero">
          <span className="section-kicker">私密入口 · 用户与服务管理</span>
          <h1>看见真实使用，<br />也守住用户边界。</h1>
          <p>管理注册用户、邀请码、活跃度、命盘保存和问盘主题；不展示命盘称呼、出生资料、问题原文或 AI 回答。</p>
        </div>

        <section className="share-card">
          <div><span>公开分享地址</span><strong>{status?.service.shareUrl ?? "正在读取…"}</strong><small>访客可直接排盘；注册按后台设置验证，登录后可跨设备同步命盘。</small></div>
          <button type="button" onClick={copyShareUrl} disabled={!status}>{copied ? "已复制" : "复制地址"}</button>
        </section>

        {error && <p className="admin-error">{error}</p>}

        <section className="status-grid">
          <article><span>累计用户</span><strong>{status?.audience.totalUsers ?? "—"}</strong><small>注册 {status?.audience.registeredUsers ?? 0} · 匿名 {Math.max(0, (status?.audience.totalUsers ?? 0) - (status?.audience.registeredUsers ?? 0))}</small></article>
          <article><span>近 7 日活跃</span><strong>{status?.audience.active7Days ?? "—"}</strong><small>今日 {status?.audience.activeToday ?? 0} 人</small></article>
          <article><span>已存命盘</span><strong>{status?.audience.totalCharts ?? "—"}</strong><small>累计保存操作 {status?.audience.totalChartSaves ?? 0}</small></article>
          <article><span>AI 问盘</span><strong>{status?.audience.totalAiQuestions ?? "—"}</strong><small>持久化累计</small></article>
          <article><span>AI 成功率</span><strong>{status ? `${aiSuccessRate}%` : "—"}</strong><small>失败自动切换本地摘要</small></article>
          <article><span>累计访问</span><strong>{status?.audience.totalVisits ?? "—"}</strong><small>近 30 日活跃 {status?.audience.active30Days ?? 0}</small></article>
          <article><span>输入 Token</span><strong>{status ? formatTokens(status.audience.inputTokens) : "—"}</strong><small>发送给当前模型的上下文</small></article>
          <article><span>输出 Token</span><strong>{status ? formatTokens(status.audience.outputTokens) : "—"}</strong><small>模型生成的回答</small></article>
          <article><span>Token 总量</span><strong>{status ? formatTokens(status.audience.totalTokens) : "—"}</strong><small>{status?.audience.estimatedTokenQuestions ? `${status.audience.estimatedTokenQuestions} 次为估算值` : "由接口用量或文本长度统计"}</small></article>
          <article><span>累计 AI 耗费 (USD)</span><strong title={status ? `$${(status.aiCost?.totalCostUsd ?? 0).toFixed(6)} USD` : ""}>{status ? formatUsd(status.aiCost?.totalCostUsd ?? 0) : "—"}</strong><small>今日 {formatUsd(status?.aiCost?.todayCostUsd ?? 0)} · 均次 {formatUsd(status?.aiCost?.avgCostPerQuestionUsd ?? 0)}</small></article>
          <article><span>近 30 日耗费 (USD)</span><strong title={status ? `$${(status.aiCost?.last30DaysCostUsd ?? 0).toFixed(6)} USD` : ""}>{status ? formatUsd(status.aiCost?.last30DaysCostUsd ?? 0) : "—"}</strong><small>近 7 日 {formatUsd(status?.aiCost?.last7DaysCostUsd ?? 0)} USD</small></article>
          <article><span>缓存节省 (USD)</span><strong title={status ? `$${(status.aiCost?.savedCostUsd ?? 0).toFixed(6)} USD` : ""}>{status ? formatUsd(status.aiCost?.savedCostUsd ?? 0) : "—"}</strong><small>命中 {status?.aiCache.hits ?? 0} 次 · 省 {formatTokens(status?.aiCache.savedTokens ?? 0)} Tokens</small></article>
        </section>

        <section className={`admin-panels${activeTab !== "overview" ? " is-tab-hidden" : ""}`}>
          {status?.runtime && (() => {
            const used = Math.max(0, status.runtime.diskTotalBytes - status.runtime.diskFreeBytes);
            const percent = status.runtime.diskTotalBytes ? Math.min(100, Math.round(used / status.runtime.diskTotalBytes * 100)) : 0;
            return (
              <article className={`admin-panel runtime-panel wide-panel${activeTab === "overview" ? "" : " is-tab-hidden"}`}>
                <div className="panel-head"><div><span>服务器环境</span><h2>磁盘与数据库</h2></div><b className={percent >= 85 ? "warn" : "ok"}>{percent >= 85 ? "磁盘空间紧张" : "运行正常"}</b></div>
                <div className="disk-meter">
                  <span>磁盘占用</span>
                  <i><b className={percent >= 85 ? "warn" : ""} style={{ width: `${Math.max(percent, 2)}%` }} /></i>
                  <strong>{percent}%</strong>
                </div>
                <div className="disk-meter">
                  <span>剩余空间</span>
                  <i><b style={{ width: 0, display: "none" }} /></i>
                  <strong>{formatBytes(status.runtime.diskFreeBytes)} / {formatBytes(status.runtime.diskTotalBytes)}</strong>
                </div>
                <div className="disk-meter">
                  <span>数据库</span>
                  <i><b style={{ width: 0, display: "none" }} /></i>
                  <strong>{formatBytes(status.runtime.dbBytes)}</strong>
                </div>
                <p className="runtime-note">数据库位置：{status.runtime.dbPath}。剩余空间低于 15% 时部署构建可能失败，发布新版本前可先在服务器清理 Docker 构建缓存。</p>
              </article>
            );
          })()}
        </section>

        <section className="admin-panels">
          <article className={`admin-panel trend-panel wide-panel${activeTab === "overview" ? "" : " is-tab-hidden"}`}>
            <div className="panel-head"><div><span>近 14 天</span><h2>用户与功能趋势</h2></div><div className="panel-head-actions"><button type="button" onClick={() => void refresh()}>刷新</button><button type="button" onClick={() => void purgeUsageEvents()} disabled={purging}>{purging ? "清理中…" : "清理旧事件"}</button></div></div>
            <div className="trend-legend"><span><i className="users" />活跃用户</span><span><i className="saves" />保存命盘</span><span><i className="ai" />AI 问盘</span></div>
            <div className="trend-list">
              {(status?.trend ?? []).length ? status?.trend.map((item) => (
                <div key={item.day}>
                  <time>{item.day.slice(5)}</time>
                  <span><i className="users" style={{ width: `${item.users / maxTrend * 100}%` }} /></span><em>{item.users}</em>
                  <span><i className="saves" style={{ width: `${item.saves / maxTrend * 100}%` }} /></span><em>{item.saves}</em>
                  <span><i className="ai" style={{ width: `${item.ai / maxTrend * 100}%` }} /></span><em>{item.ai}</em>
                </div>
              )) : <p className="admin-empty">新统计已启用，产生访问后会显示趋势。</p>}
            </div>
            {trendNotice && <p className="invite-notice" role="status">{trendNotice}</p>}
          </article>

          <article className={`admin-panel registration-panel wide-panel${activeTab === "system" ? "" : " is-tab-hidden"}`} id="admin-registration">
            <div className="panel-head"><div><span>注册安全</span><h2>注册方式</h2></div><b className={status?.registration.resendConfigured ? "ok" : "warn"}>{status?.registration.resendConfigured ? "Resend 已配置" : "等待 Resend 密钥"}</b></div>
            <div className="registration-controls">
              <label><input type="checkbox" checked={inviteRequired} onChange={(event) => setInviteRequired(event.target.checked)} /><span><strong>需要邀请码</strong><small>继续使用后台生成的邀请码控制注册范围</small></span></label>
              <label className={!status?.registration.resendConfigured ? "disabled" : ""}><input type="checkbox" checked={emailVerificationEnabled} onChange={(event) => setEmailVerificationEnabled(event.target.checked)} disabled={!status?.registration.resendConfigured} /><span><strong>需要邮箱验证码</strong><small>{status?.registration.resendConfigured ? `发件地址：${status.registration.fromAddress}` : "配置服务器 Resend API Key 后才能开启"}</small></span></label>
            </div>
            <div className="registration-actions"><p>两项都开启时，用户必须同时验证邮箱并填写邀请码；至少保留一项。</p><button type="button" onClick={() => void saveRegistrationConfig()} disabled={registrationSaving || (!inviteRequired && !emailVerificationEnabled)}>{registrationSaving ? "保存中…" : "保存注册设置"}</button></div>
            {registrationNotice && <p className="invite-notice" role="status">{registrationNotice}</p>}
          </article>

          <article className={`admin-panel invite-panel wide-panel${activeTab === "system" ? "" : " is-tab-hidden"}`} id="admin-invites">
            <div className="panel-head"><div><span>账号准入</span><h2>邀请码管理</h2></div><b className="ok">注册用户 {status?.audience.registeredUsers ?? 0}</b></div>
            <form className="invite-form" onSubmit={createInvite}>
              <label><span>用途备注</span><input value={inviteLabel} onChange={(event) => setInviteLabel(event.target.value)} maxLength={50} placeholder="例如：8 月体验用户" required /></label>
              <label><span>可用次数</span><input type="number" min="1" max="500" value={inviteMaxUses} onChange={(event) => setInviteMaxUses(event.target.value)} required /></label>
              <label><span>有效天数</span><input type="number" min="1" max="365" value={inviteExpiresDays} onChange={(event) => setInviteExpiresDays(event.target.value)} placeholder="留空表示长期有效" /></label>
              <button type="submit" disabled={inviteSaving || !inviteLabel.trim()}>{inviteSaving ? "正在创建…" : "生成邀请码"}</button>
            </form>
            {createdInviteCode && <div className="invite-reveal"><div><span>新邀请码</span><strong>{createdInviteCode}</strong><small>关闭或刷新后将不再显示完整内容。</small></div><button type="button" onClick={() => void copyInviteCode()}>{inviteCopied ? "已复制" : "复制"}</button></div>}
            {inviteNotice && <p className="invite-notice" role="status">{inviteNotice.trim()}</p>}
            <div className="invite-list">
              {(status?.invites ?? []).map((invite) => {
                const expired = invite.expired;
                const full = invite.useCount >= invite.maxUses;
                const state = invite.disabled ? "已停用" : expired ? "已过期" : full ? "次数已满" : "可使用";
                return <div key={invite.id}><span><strong>{invite.label}</strong><code>{invite.codeHint}</code></span><span><b>{invite.useCount} / {invite.maxUses}</b><small>{invite.expiresAt ? `${formatTime(invite.expiresAt)} 到期` : "长期有效"}</small></span><em className={state === "可使用" ? "active" : ""}>{state}</em><button type="button" onClick={() => void toggleInvite(invite)} disabled={inviteSaving || expired || full}>{invite.disabled ? "启用" : "停用"}</button></div>;
              })}
              {(status?.invites ?? []).length === 0 && <p className="admin-empty">还没有邀请码。创建后把完整邀请码发给需要注册的用户。</p>}
            </div>
            <div className="invite-usage-head"><div><span>使用记录</span><small>可按邀请码或用户名、邮箱筛选</small></div><div><select value={inviteUsageFilter} onChange={(event) => { setInviteUsageFilter(event.target.value); void refreshInviteUsage(token, event.target.value, inviteUsageQuery); }}><option value="">全部邀请码</option>{(status?.invites ?? []).map((invite) => <option value={invite.id} key={invite.id}>{invite.label} · {invite.codeHint}</option>)}</select><input value={inviteUsageQuery} onChange={(event) => setInviteUsageQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void refreshInviteUsage(); } }} placeholder="用户名或邮箱" /><button type="button" onClick={() => void refreshInviteUsage()} disabled={inviteUsageLoading}>{inviteUsageLoading ? "筛选中…" : "筛选"}</button></div></div>
            <div className="invite-usage-list">{inviteRedemptions.length ? inviteRedemptions.map((record) => <div key={record.id}><span><strong>{record.username || "已删除用户"}</strong><small>{record.maskedEmail || "未绑定邮箱"}</small></span><span><b>{record.inviteLabel}</b><small>{record.codeHint}</small></span><time>{formatTime(record.redeemedAt)}</time><em className={record.userStatus === "frozen" ? "frozen" : "active"}>{record.userStatus === "frozen" ? "已冻结" : "正常"}</em></div>) : <p className="admin-empty">{inviteUsageLoading ? "正在读取使用记录…" : "还没有符合条件的邀请码使用记录。"}</p>}</div>
          </article>

          <article className={`admin-panel ai-config-panel wide-panel${activeTab === "ai" ? "" : " is-tab-hidden"}`} id="admin-ai">
            <div className="panel-head"><div><span>主备切换</span><h2>AI 模型与接口</h2></div><b className={status?.ai.configured ? "ok" : "warn"}>{status?.ai.activeSlot === "backup" ? "备用接口运行中" : "主接口运行中"}</b></div>
            <div className="ai-routing-box">
              <div className="ai-profile-tabs">
                {(["primary", "backup", "deep"] as const).map((slot) => {
                  const profile = status?.ai.profiles[slot];
                  const label = slot === "primary" ? "主接口" : slot === "backup" ? "备用接口" : "深度解读";
                  return <button type="button" className={aiSlot === slot ? "active" : ""} onClick={() => editAiProfile(slot)} key={slot}><span>{label}{status?.ai.activeSlot === slot ? " · 使用中" : ""}</span><small>{profile?.configured ? `${profile.displayName} · ${profile.model}` : slot === "deep" ? "未配置时复用当前接口" : "尚未配置"}</small></button>;
                })}
              </div>
              <div className="ai-routing-controls">
                <label><span>普通解读</span><select value={activeAiSlot} onChange={(event) => setActiveAiSlot(event.target.value as AiRoutingSlot)}><option value="primary">主接口</option><option value="backup" disabled={!status?.ai.profiles.backup.configured}>备用接口{status?.ai.profiles.backup.configured ? "" : "（未配置）"}</option></select></label>
                <label className="ai-failover-toggle"><input type="checkbox" checked={autoFailover} onChange={(event) => setAutoFailover(event.target.checked)} /><span><strong>自动启用备用接口</strong><small>当前接口重试后仍失败，自动尝试另一个接口</small></span></label>
                <button type="button" onClick={() => void saveAiRouting()} disabled={routingSaving || !status}>{routingSaving ? "切换中…" : "应用切换"}</button>
              </div>
            </div>
            <form onSubmit={saveAiConfig}>
              <p className="ai-editor-title">正在编辑：{aiSlot === "primary" ? "主接口" : aiSlot === "backup" ? "备用接口" : "深度解读接口"}{status?.ai.activeSlot === aiSlot ? "（当前使用）" : ""}</p>
              <label><span>前台显示名称</span><input value={aiDisplayName} onChange={(event) => setAiDisplayName(event.target.value)} maxLength={32} placeholder={aiSlot === "primary" ? "例如：主接口" : aiSlot === "backup" ? "例如：备用接口" : "例如：深度解读"} required /></label>
              <label><span>供应商</span><select value={aiPreset} onChange={(event) => applyAiPreset(event.target.value)}><option value="custom">自定义接口</option>{AI_PRESETS.map((preset) => <option value={preset.id} key={preset.id}>{preset.label}</option>)}</select></label>
              <label><span>请求格式</span><select value={aiProtocol || status?.ai.profiles[aiSlot].protocol || "anthropic"} onChange={(event) => { setAiProtocol(event.target.value as AiProtocol); setAiPreset("custom"); }}><option value="anthropic">Anthropic Messages</option><option value="openai">OpenAI Chat Completions</option><option value="openai-responses">OpenAI Responses</option></select></label>
              <label><span>鉴权方式</span><select value={aiAuthMode || status?.ai.profiles[aiSlot].authMode || "auto"} onChange={(event) => { setAiAuthMode(event.target.value as AiAuthMode); setAiPreset("custom"); }}><option value="auto">自动匹配（推荐）</option><option value="bearer">Authorization: Bearer</option><option value="x-api-key">x-api-key</option><option value="api-key">api-key（Azure）</option><option value="x-goog-api-key">x-goog-api-key</option><option value="none">无需鉴权</option></select></label>
              <label><span>接口地址</span><input type="url" value={aiBaseUrl} onChange={(event) => { setAiBaseUrl(event.target.value); setAiPreset("custom"); }} placeholder={(aiProtocol || status?.ai.profiles[aiSlot].protocol) === "anthropic" ? "https://api.example.com/anthropic" : "https://api.example.com/v1"} required /></label>
              <label><span>模型名称（可自定义）</span><input list={modelSuggestions.length ? "ai-model-suggestions" : undefined} value={aiModel} onChange={(event) => setAiModel(event.target.value)} placeholder="选择或填写模型 ID" required />{modelSuggestions.length > 0 && <datalist id="ai-model-suggestions">{modelSuggestions.map((model) => <option value={model} key={model} />)}</datalist>}</label>
              <label><span>API Key</span><input type="password" value={aiApiKey} onChange={(event) => setAiApiKey(event.target.value)} placeholder="留空则继续使用当前密钥" autoComplete="new-password" /></label>
              <p className="ai-preset-note">{aiSlot === "deep" ? "深度接口可留空不配置：前台深度解读仍可使用，并自动复用当前主备接口。配置专用模型后，深度请求优先使用它，失败时回退到普通接口。" : "地址可填写基础地址或完整请求地址；系统会避免重复拼接 /chat/completions、/responses 或 /v1/messages。更换供应商时请同时填写对应的新密钥。"}</p>
              <div className="ai-config-meta"><span>密钥来源：{status?.ai.profiles[aiSlot].keySource === "database" ? "后台加密配置" : status?.ai.profiles[aiSlot].keySource === "environment" ? "部署环境" : "尚未配置"}</span><span>{status?.ai.profiles[aiSlot].updatedAt ? `更新于 ${new Date(status.ai.profiles[aiSlot].updatedAt || "").toLocaleString("zh-CN")}` : "尚未从后台修改"}</span></div>
              <button type="submit" disabled={aiSaving || !aiBaseUrl || !aiModel}>{aiSaving ? "正在保存…" : `保存${aiSlot === "primary" ? "主接口" : aiSlot === "backup" ? "备用接口" : "深度解读接口"}并测试`}</button>
              {aiNotice && <p>{aiNotice}</p>}
            </form>
          </article>

          <article className={`admin-panel ai-diagnostics-panel wide-panel${activeTab === "ai" ? "" : " is-tab-hidden"}`} id="admin-ai-diagnostics">
            <div className="panel-head">
              <div><span>故障排查</span><h2>近期 AI 调用异常与诊断</h2></div>
              <b className={(status?.ai.diagnostics ?? []).length > 0 ? "warn" : "ok"}>
                {(status?.ai.diagnostics ?? []).length > 0 ? `${status?.ai.diagnostics.length} 条异常记录` : "近期无异常"}
              </b>
            </div>
            {(status?.ai.diagnostics ?? []).length > 0 ? (
              <div className="ai-diag-table">
                <div className="ai-diag-row head">
                  <span>时间</span>
                  <span>接口槽位</span>
                  <span>模型</span>
                  <span>状态</span>
                  <span>异常诊断摘要</span>
                </div>
                {(status?.ai.diagnostics ?? []).map((diag) => (
                  <div className="ai-diag-row" key={diag.id}>
                    <time>{formatTime(diag.time)}</time>
                    <span className={`diag-slot-badge slot-${diag.slot}`}>
                      {diag.slot === "primary" ? "主接口" : diag.slot === "backup" ? "备用接口" : "深度解读"}
                      {diag.failover ? "（已自动容灾）" : ""}
                    </span>
                    <code>{diag.model}</code>
                    <b className={diag.status === 429 ? "status-429" : diag.status === 401 ? "status-401" : "status-err"}>
                      HTTP {diag.status}
                    </b>
                    <span className="diag-error-summary" title={diag.error || ""}>
                      {diag.error || "未知异常"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="admin-empty">近期未捕获到接口报错、超时或空输出，AI 服务运行通畅稳定。</p>
            )}
            <p className="token-note">记录最近发生的接口限流（429）、超时（502）、无输出或鉴权失败（401）等事件，方便管理员迅速定位供应商故障或额度消耗。</p>
          </article>

          <article className={`admin-panel announcement-panel wide-panel${activeTab === "system" ? "" : " is-tab-hidden"}`} id="admin-announcement">
            <div className="panel-head"><div><span>前台消息</span><h2>公告通知</h2></div><b className={announcementEnabled && announcementContent.trim() ? "ok" : "warn"}>{announcementEnabled && announcementContent.trim() ? "正在展示" : "当前关闭"}</b></div>
            <div className="announcement-editor">
              <label><span>公告标题</span><input value={announcementTitle} onChange={(event) => setAnnouncementTitle(event.target.value)} maxLength={60} placeholder="例如：系统更新通知" /></label>
              <label><span>公告内容</span><textarea value={announcementContent} onChange={(event) => setAnnouncementContent(event.target.value)} maxLength={600} rows={5} placeholder="公告启用后，会在前台账号头像旁显示通知入口。" /><small>{announcementContent.length} / 600</small></label>
              <label className="announcement-toggle"><input type="checkbox" checked={announcementEnabled} onChange={(event) => setAnnouncementEnabled(event.target.checked)} /><span><strong>在前台显示</strong><small>有新公告时显示红点，用户阅读后红点消失。</small></span></label>
              <button type="button" onClick={() => void saveAnnouncement()} disabled={announcementSaving || (announcementEnabled && !announcementContent.trim())}>{announcementSaving ? "保存中…" : "发布公告设置"}</button>
            </div>
            {announcementNotice && <p className="invite-notice" role="status">{announcementNotice}</p>}
          </article>

          <article className={`admin-panel feedback-admin-panel wide-panel${activeTab === "users" ? "" : " is-tab-hidden"}`} id="admin-feedback">
            <div className="panel-head">
              <div><span>用户沟通</span><h2>用户反馈</h2></div>
              <b className={status?.feedback.unread ? "warn" : "ok"}>{status?.feedback.unread ? `${status.feedback.unread} 条未读` : "暂无未读"}</b>
            </div>
            <div className="feedback-admin-layout">
              <div className="feedback-admin-list">
                <div className="feedback-admin-summary"><span>全部 {status?.feedback.total ?? 0}</span><span>处理中 {status?.feedback.open ?? 0}</span></div>
                {feedbackThreads.length ? feedbackThreads.map((thread) => (
                  <button type="button" key={thread.id} className={`${selectedFeedback?.thread.id === thread.id ? "active" : ""}${thread.unread ? " unread" : ""}${thread.subject === "申请开通VIP" ? " is-vip-request" : ""}`} onClick={() => void openFeedbackThread(thread.id)}>
                    <span><strong>{thread.subject === "申请开通VIP" ? <>申请开通VIP <em className="vip-request-badge">VIP</em></> : thread.subject}</strong>{thread.unread > 0 && <i>{thread.unread}</i>}</span>
                    <p>{thread.lastMessage}</p>
                    <small>{thread.username || `匿名 ${thread.userId.slice(0, 8)}…`} · {new Date(thread.updatedAt * 1000).toLocaleString("zh-CN")}</small>
                  </button>
                )) : <p className="admin-empty">还没有用户反馈。前台提交后会显示在这里。</p>}
              </div>
              <div className="feedback-admin-detail">
                {selectedFeedback ? (
                  <>
                    <div className="feedback-admin-head">
                      <div>
                        <span>{selectedFeedback.thread.username || `匿名访客 ${selectedFeedback.thread.userId.slice(0, 8)}…`}</span>
                        <h3>{selectedFeedback.thread.subject}</h3>
                        <small>{selectedFeedback.thread.email || "未绑定邮箱"} · {selectedFeedback.thread.status === "closed" ? "已结束" : "沟通中"}</small>
                      </div>
                      <div className="feedback-admin-head-actions">
                        {selectedFeedback.thread.username && (
                          <button
                            type="button"
                            className={`feedback-vip-btn ${selectedFeedback.thread.vip ? "is-vip" : ""}`}
                            onClick={() => void toggleFeedbackUserVip(!selectedFeedback.thread.vip)}
                            disabled={feedbackSaving}
                          >
                            {selectedFeedback.thread.vip ? "取消 VIP" : "一键开通 VIP"}
                          </button>
                        )}
                        <button type="button" onClick={() => void changeFeedbackStatus(selectedFeedback.thread.status === "closed" ? "open" : "closed")} disabled={feedbackSaving}>{selectedFeedback.thread.status === "closed" ? "重新打开" : "结束会话"}</button>
                      </div>
                    </div>
                    <div className="feedback-admin-messages">
                      {selectedFeedback.messages.map((message) => <article className={message.sender} key={message.id}><span>{message.sender === "admin" ? "管理员回复" : "用户留言"}</span><p>{message.content}</p><time>{new Date(message.createdAt * 1000).toLocaleString("zh-CN")}</time></article>)}
                    </div>
                    <div className="feedback-quick-actions">
                      <button
                        type="button"
                        className="feedback-template-chip"
                        onClick={() => setFeedbackReply("您好，已为您开通 VIP 会员权益（每日 100 次问盘额度与深度解读），祝您使用愉快！")}
                      >
                        快捷模版：开通 VIP
                      </button>
                      <button
                        type="button"
                        className="feedback-template-chip"
                        onClick={() => setFeedbackReply("感谢您的反馈与建议，我们会持续优化知微的产品体验！")}
                      >
                        快捷模版：感谢反馈
                      </button>
                    </div>
                    <form className="feedback-admin-reply" onSubmit={sendFeedbackReply}>
                      <textarea value={feedbackReply} onChange={(event) => setFeedbackReply(Array.from(event.target.value).slice(0, 500).join(""))} maxLength={500} rows={4} placeholder="输入回复内容，用户会在前台看到未读提示。" />
                      <div><small>{Array.from(feedbackReply).length} / 500</small><button type="submit" disabled={feedbackSaving || feedbackReply.trim().length < 2}>{feedbackSaving ? "发送中…" : "发送回复"}</button></div>
                    </form>
                  </>
                ) : <div className="feedback-admin-placeholder"><span>信</span><p>从左侧选择一条反馈查看完整往来。</p></div>}
                {feedbackNotice && <p className="invite-notice" role="status">{feedbackNotice}</p>}
              </div>
            </div>
          </article>

          <article className={`admin-panel ai-cost-panel wide-panel${activeTab === "overview" || activeTab === "ai" ? "" : " is-tab-hidden"}`} id="admin-ai-cost">
            <div className="panel-head">
              <div><span>美元标准 · USD</span><h2>AI 耗费核算（USD）</h2></div>
              <b className="ok" title={status ? `$${(status.aiCost?.totalCostUsd ?? 0).toFixed(6)} USD` : ""}>
                累计 {formatUsd(status?.aiCost?.totalCostUsd ?? 0)} USD
              </b>
            </div>
            <div className="ai-cost-overview">
              <div>
                <span>累计总耗费</span>
                <strong title={`$${(status?.aiCost?.totalCostUsd ?? 0).toFixed(6)} USD`}>{formatUsd(status?.aiCost?.totalCostUsd ?? 0)}</strong>
                <small>输入 {formatUsd(status?.aiCost?.inputCostUsd ?? 0)} · 输出 {formatUsd(status?.aiCost?.outputCostUsd ?? 0)}</small>
              </div>
              <div>
                <span>今日耗费 (24h)</span>
                <strong title={`$${(status?.aiCost?.todayCostUsd ?? 0).toFixed(6)} USD`}>{formatUsd(status?.aiCost?.todayCostUsd ?? 0)}</strong>
                <small>近 7 日 {formatUsd(status?.aiCost?.last7DaysCostUsd ?? 0)} USD</small>
              </div>
              <div>
                <span>近 30 日耗费</span>
                <strong title={`$${(status?.aiCost?.last30DaysCostUsd ?? 0).toFixed(6)} USD`}>{formatUsd(status?.aiCost?.last30DaysCostUsd ?? 0)}</strong>
                <small>计费调用 {status?.aiCost?.billableQuestions ?? 0} 次</small>
              </div>
              <div>
                <span>单次均耗 / 缓存省</span>
                <strong title={`$${(status?.aiCost?.avgCostPerQuestionUsd ?? 0).toFixed(6)} USD`}>{formatUsd(status?.aiCost?.avgCostPerQuestionUsd ?? 0)}</strong>
                <small>缓存另省 {formatUsd(status?.aiCost?.savedCostUsd ?? 0)} USD</small>
              </div>
            </div>

            <div className="ai-cost-grid">
              <div className="ai-cost-trend">
                <h3>近 14 天每日耗费（USD）</h3>
                {(status?.trend ?? []).length ? (status?.trend ?? []).map((item) => {
                  const cost = item.costUsd ?? 0;
                  return (
                    <div key={`cost-${item.day}`}>
                      <time>{item.day.slice(5)}</time>
                      <i><b style={{ width: `${cost > 0 ? Math.max(3, (cost / maxCostTrend) * 100) : 0}%` }} /></i>
                      <strong title={`$${cost.toFixed(6)} USD`}>{formatUsd(cost)}</strong>
                    </div>
                  );
                }) : <p className="admin-empty">产生模型调用后将按日统计美元耗费。</p>}
              </div>

              <div className="ai-cost-models">
                <h3>各模型耗费明细（$/1M Tokens）</h3>
                {(status?.tokenModels ?? []).length ? (
                  <div className="ai-cost-table">
                    <div className="ai-cost-row head">
                      <span>模型</span>
                      <span>单价 ($/1M)</span>
                      <span>入 / 出耗费</span>
                      <span>合计 (USD)</span>
                      <span>操作</span>
                    </div>
                    {[...(status?.tokenModels ?? [])]
                      .sort((a, b) => (b.totalCostUsd ?? 0) - (a.totalCostUsd ?? 0))
                      .map((item) => {
                        const badgeText = item.pricingSource === "custom" ? "自定义" : item.pricingSource === "builtin" ? "内置基准" : "默认费率";
                        return (
                          <div className="ai-cost-row" key={`cost-model-${item.model}`}>
                            <span className="ai-cost-model-cell">
                              <strong title={item.model}>{item.model}</strong>
                              <small>
                                {item.requests} 次 · <em className={`pricing-badge is-${item.pricingSource}`}>{badgeText}</em>
                              </small>
                            </span>
                            <span className="ai-cost-rate">
                              {formatUsdRate(item.inputUsdPer1M)} / {formatUsdRate(item.outputUsdPer1M)}
                            </span>
                            <span className="ai-cost-io">
                              {formatUsd(item.inputCostUsd)} / {formatUsd(item.outputCostUsd)}
                            </span>
                            <b className="ai-cost-total" title={`$${(item.totalCostUsd ?? 0).toFixed(6)} USD`}>
                              {formatUsd(item.totalCostUsd)}
                            </b>
                            <span className="ai-cost-actions">
                              <button
                                type="button"
                                onClick={() => prefillModelPricing(item.model, item.inputUsdPer1M, item.outputUsdPer1M)}
                              >
                                调价
                              </button>
                              {item.pricingSource === "custom" && (
                                <button
                                  type="button"
                                  className="reset-btn"
                                  disabled={pricingSaving}
                                  onClick={() => void resetModelPricing(item.model)}
                                >
                                  重置
                                </button>
                              )}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                ) : (
                  <p className="admin-empty">暂无计费模型记录，产生 AI 问答后自动按美元标准核算。</p>
                )}
              </div>
            </div>

            <form className="ai-pricing-form" onSubmit={saveModelPricing}>
              <div className="ai-pricing-form-head">
                <strong>自定义模型美元单价（$/1M Tokens）</strong>
                <small>适用于中转网关或特殊模型，保存后历史与实时耗费立即按新标准重算</small>
              </div>
              <div className="ai-pricing-form-fields">
                <label>
                  <span>模型 ID</span>
                  <input
                    list="ai-pricing-model-options"
                    value={pricingModel}
                    onChange={(event) => setPricingModel(event.target.value)}
                    placeholder="如 deepseek-chat 或 gpt-5.6-terra"
                    maxLength={120}
                    required
                  />
                  <datalist id="ai-pricing-model-options">
                    {knownPricingModels.map((model) => <option value={model} key={model} />)}
                  </datalist>
                </label>
                <label>
                  <span>输入 ($/1M)</span>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    step="0.001"
                    value={pricingInputUsd}
                    onChange={(event) => setPricingInputUsd(event.target.value)}
                    placeholder="如 0.28"
                    required
                  />
                </label>
                <label>
                  <span>输出 ($/1M)</span>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    step="0.001"
                    value={pricingOutputUsd}
                    onChange={(event) => setPricingOutputUsd(event.target.value)}
                    placeholder="如 0.42"
                    required
                  />
                </label>
                <button type="submit" disabled={pricingSaving || !pricingModel.trim() || pricingInputUsd === "" || pricingOutputUsd === ""}>
                  {pricingSaving ? "保存中…" : "保存美元单价"}
                </button>
              </div>
              {(status?.aiCost?.customRates ?? []).length > 0 && (
                <div className="ai-pricing-custom-list">
                  <span>已自定义：</span>
                  {(status?.aiCost?.customRates ?? []).map((rate) => (
                    <span className="ai-pricing-chip" key={rate.model}>
                      <code>{rate.model}</code>
                      <em>{formatUsdRate(rate.inputUsdPer1M)} / {formatUsdRate(rate.outputUsdPer1M)}</em>
                      <button
                        type="button"
                        aria-label={`恢复 ${rate.model} 默认单价`}
                        disabled={pricingSaving}
                        onClick={() => void resetModelPricing(rate.model)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {pricingNotice && <p className="invite-notice" role="status">{pricingNotice}</p>}
            </form>
            <p className="token-note">
              全部 AI 耗费统一以美元（USD）每百万 Token（$/1M）核算：已内置 DeepSeek、OpenAI、Claude、Gemini、GLM、通义、Kimi、StepFun 等主流模型基准单价；未识别模型默认按 $0.5 / $1.5 每百万 Token 估算，可随时自定义覆盖。
            </p>
          </article>

          <article className={`admin-panel token-panel wide-panel${activeTab === "overview" ? "" : " is-tab-hidden"}`} id="admin-usage">
            <div className="panel-head"><div><span>用量统计</span><h2>AI Token 消耗</h2></div><small>从本次升级后开始累计</small></div>
            <div className="token-overview">
              <div><span>累计输入</span><strong>{formatTokens(status?.audience.inputTokens ?? 0)}</strong><small>tokens</small></div>
              <div><span>累计输出</span><strong>{formatTokens(status?.audience.outputTokens ?? 0)}</strong><small>tokens</small></div>
              <div><span>累计总量</span><strong>{formatTokens(status?.audience.totalTokens ?? 0)}</strong><small>tokens</small></div>
            </div>
            <div className="token-content-grid">
              <div className="token-trend"><h3>近 14 天每日消耗</h3>{(status?.trend ?? []).map((item) => { const total = item.inputTokens + item.outputTokens; return <div key={item.day}><time>{item.day.slice(5)}</time><i><b style={{ width: `${total / maxTokenTrend * 100}%` }} /></i><strong>{formatTokens(total)}</strong></div>; })}</div>
              <TokenPieChart
                tokenModels={status?.tokenModels}
                inputTokens={status?.audience.inputTokens}
                outputTokens={status?.audience.outputTokens}
                totalTokens={status?.audience.totalTokens}
                totalCostUsd={status?.aiCost?.totalCostUsd}
              />
            </div>
            <p className="token-note">优先采用接口返回的用量；兼容接口未返回 Token 时按文本长度估算。这里只保存数量和模型名称，不保存问题或回答内容。</p>
          </article>

          <article className={`admin-panel cache-panel wide-panel${activeTab === "ai" ? "" : " is-tab-hidden"}`} id="admin-cache">
            <div className="panel-head"><div><span>重复问答复用</span><h2>AI 回答缓存</h2></div><b className="ok">{status?.aiCache.entries ?? 0} 条有效缓存</b></div>
            <div className="cache-overview">
              <div><span>累计命中</span><strong>{status?.aiCache.hits ?? 0}</strong><small>次直接返回</small></div>
              <div><span>节省 Token / 费用</span><strong>{formatTokens(status?.aiCache.savedTokens ?? 0)}</strong><small>省约 {formatUsd(status?.aiCache.savedCostUsd ?? 0)} USD</small></div>
              <div><span>缓存期限</span><strong>{status?.aiCache.ttlDays ?? 30}</strong><small>天后自动失效</small></div>
            </div>
            <p className="cache-hit-summary"><b>命中缓存</b> 已记录 {status?.audience.cacheHitQuestions ?? 0} 次问答请求；这些请求不会进入模型 Token 与美元耗费统计。</p>
            {(status?.aiCache.recentHits ?? []).length > 0 && <div className="cache-hit-list">{status?.aiCache.recentHits.map((entry, index) => <div key={`${entry.mode}-${entry.model}-${entry.lastHitAt}-${index}`}><span><b>命中缓存</b><small>{entry.mode.startsWith("bazi") ? "八字" : entry.mode.startsWith("zhouyi") ? "周易" : "紫微"}{entry.mode.includes("deep") ? " · 深度" : ""} · {entry.model}</small></span><span>命中 {entry.hitCount} 次 · 省 {formatTokens(entry.savedTokens)} Token（{formatUsd(entry.savedCostUsd ?? 0)}）</span><time>{formatTime(entry.lastHitAt)}</time></div>)}</div>}
            <div className="cache-actions">
              <p>命盘参数与完整问答上下文完全一致时才命中。命中后不连接模型、不产生模型 Token；命盘或问题有一处变化都会重新解读。</p>
              <button type="button" onClick={() => void clearAnswerCache()} disabled={cacheClearing || !status?.aiCache.entries}>{cacheClearing ? "正在清空…" : "清空缓存"}</button>
            </div>
            {cacheNotice && <p className="invite-notice" role="status">{cacheNotice}</p>}
          </article>

          <article className={`admin-panel category-panel${activeTab === "overview" ? "" : " is-tab-hidden"}`}>
            <div className="panel-head"><div><span>匿名统计</span><h2>问题主题</h2></div></div>
            <div className="category-list">
              {Object.entries(status?.metrics.categories ?? {}).map(([name, value]) => (
                <div key={name}><span>{name}</span><i><b style={{ width: `${Math.max(value ? 8 : 0, value / maxCategory * 100)}%` }} /></i><em>{value}</em></div>
              ))}
            </div>
          </article>

          <article className={`admin-panel chart-groups-panel${activeTab === "overview" ? "" : " is-tab-hidden"}`}>
            <div className="panel-head"><div><span>命盘构成</span><h2>保存偏好</h2></div></div>
            <div className="chart-groups">
              {(status?.chartGroups ?? []).length ? status?.chartGroups.map((group) => (
                <div key={`${group.gender}-${group.calendar}`}><strong>{group.count}</strong><span>{group.gender} · {group.calendar === "solar" ? "公历" : "农历"}</span></div>
              )) : <p className="admin-empty">暂时还没有保存的命盘。</p>}
            </div>
          </article>

          <article className={`admin-panel recent-panel wide-panel${activeTab === "users" ? "" : " is-tab-hidden"}`} id="admin-users">
            <div className="panel-head">
              <div><span>用户管理</span><h2>用户概览与检索</h2></div>
              <div className="user-panel-actions">
                <small>显示脱敏 IP 与设备摘要，不保存完整地址</small>
                <button type="button" onClick={() => void exportAdminData()} disabled={exporting}>{exporting ? "导出中…" : "导出运营数据"}</button>
              </div>
            </div>

            <div className="user-filter-bar">
              <div className="user-filter-tabs">
                {(
                  [
                    { id: "all", label: "全部" },
                    { id: "registered", label: "已注册" },
                    { id: "vip", label: "VIP 会员" },
                    { id: "frozen", label: "已冻结" },
                    { id: "anonymous", label: "匿名访客" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`user-filter-tab${usersFilter === tab.id ? " active" : ""}`}
                    onClick={() => {
                      setUsersFilter(tab.id);
                      setUsersPage(1);
                      void refreshUsers(token, 1, usersQuery, tab.id);
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <form
                className="user-search-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  setUsersPage(1);
                  void refreshUsers(token, 1, usersQuery, usersFilter);
                }}
              >
                <input
                  type="search"
                  placeholder="搜索用户名 / 邮箱 / ID / IP…"
                  value={usersQuery}
                  onChange={(e) => setUsersQuery(e.target.value)}
                  className="user-search-input"
                />
                <button type="submit" className="user-search-btn" disabled={usersLoading}>
                  {usersLoading ? "查询中…" : "搜索"}
                </button>
                {usersQuery && (
                  <button
                    type="button"
                    className="user-search-reset"
                    onClick={() => {
                      setUsersQuery("");
                      setUsersPage(1);
                      void refreshUsers(token, 1, "", usersFilter);
                    }}
                  >
                    重置
                  </button>
                )}
              </form>
            </div>

            <div className="recent-table">
              <div className="recent-row head"><span>用户名称</span><span>验证邮箱</span><span>设备 / IP</span><span>最近访问</span><span>访问</span><span>命盘</span><span>问盘</span><span>VIP</span><span>账号</span></div>
              {(usersList.length > 0 || usersFilter !== "all" || usersQuery.trim() ? usersList : (status?.recentUsers ?? [])).map((user) => (
                <div className="recent-row" key={user.id || user.maskedId}>
                  <code className={user.registered ? "registered" : ""}>
                    {user.username || user.maskedId}
                    {!user.registered && <small>匿名</small>}
                    {user.vip && (
                      <b
                        className="vip-tag"
                        title={user.vipExpiresAt ? `到期: ${new Date(user.vipExpiresAt * 1000).toLocaleDateString("zh-CN")}` : "永久有效"}
                      >
                        VIP{user.vipExpiresAt ? `·${Math.max(1, Math.ceil((user.vipExpiresAt - Date.now() / 1000) / 86400))}天` : "·永久"}
                      </b>
                    )}
                    {user.status === "frozen" && <b className="frozen-tag">已冻结</b>}
                  </code>
                  <span>{user.maskedEmail || "—"}</span>
                  <span className="user-device">
                    <strong>{user.deviceLabel}</strong>
                    <small>{user.maskedIp}{user.registered && user.deviceCount > 0 ? ` · ${user.deviceCount} 台` : ""}</small>
                  </span>
                  <span>{formatTime(user.lastSeenAt)}</span>
                  <b>{user.visitCount}</b>
                  <b>{user.savedCharts}</b>
                  <b>{user.aiQuestions}</b>
                  <span className="user-vip">
                    {user.registered ? (
                      <button
                        type="button"
                        className={user.vip ? "vip-cancel" : "vip-grant"}
                        onClick={() => void setUserVip(user, !user.vip)}
                        disabled={userSavingId === user.id}
                      >
                        {userSavingId === user.id ? "处理中…" : user.vip ? "取消VIP" : "开通VIP"}
                      </button>
                    ) : "—"}
                  </span>
                  <span className="user-status">
                    {user.registered ? (
                      <button
                        type="button"
                        className={user.status === "frozen" ? "restore" : "freeze"}
                        onClick={() => void setUserStatus(user, user.status === "frozen" ? "active" : "frozen")}
                        disabled={userSavingId === user.id}
                      >
                        {userSavingId === user.id ? "处理中…" : user.status === "frozen" ? "恢复" : "冻结"}
                      </button>
                    ) : "匿名"}
                  </span>
                </div>
              ))}
              {(usersList.length === 0 && (usersFilter !== "all" || usersQuery.trim())) && (
                <p className="admin-empty">未查询到符合条件的用户记录。</p>
              )}
              {(usersList.length === 0 && usersFilter === "all" && !usersQuery.trim() && (status?.recentUsers ?? []).length === 0) && (
                <p className="admin-empty">新用户统计正在开始记录。</p>
              )}
            </div>

            <div className="user-pagination-bar">
              <span className="user-count-summary">共 {usersTotal} 条记录 · 第 {usersPage} / {Math.max(1, usersTotalPages)} 页</span>
              <div className="user-pagination-actions">
                <button
                  type="button"
                  className="user-page-btn"
                  disabled={usersPage <= 1 || usersLoading}
                  onClick={() => {
                    const prevPage = usersPage - 1;
                    setUsersPage(prevPage);
                    void refreshUsers(token, prevPage, usersQuery, usersFilter);
                  }}
                >
                  上一页
                </button>
                <button
                  type="button"
                  className="user-page-btn"
                  disabled={usersPage >= usersTotalPages || usersLoading}
                  onClick={() => {
                    const nextPage = usersPage + 1;
                    setUsersPage(nextPage);
                    void refreshUsers(token, nextPage, usersQuery, usersFilter);
                  }}
                >
                  下一页
                </button>
              </div>
            </div>

            {userNotice && <p className="invite-notice" role="status">{userNotice}</p>}
            <p className="admin-empty">导出包含账号状态、脱敏 IP、设备摘要、使用汇总、邀请码与缓存统计；不包含完整 IP、生辰资料、命盘内容、问题或 AI 回答。</p>
          </article>

          <VipCardsPanel token={token} hidden={activeTab !== "cards"} />

          <PayManagementPanel token={token} hidden={activeTab !== "pay"} />

          <article className={`admin-panel knowledge-panel${activeTab === "system" ? "" : " is-tab-hidden"}`}>
            <div className="panel-head"><div><span>知识来源</span><h2>分层知识库</h2></div></div>
            <div className="knowledge-groups">{Object.entries(status?.knowledge.groups ?? {}).map(([name, value]) => <div key={name}><strong>{value}</strong><span>{name}</span></div>)}</div>
            <p>{status?.knowledge.patternSource ?? "Renhuai123/ziwei-doushu · MIT"}</p>
          </article>

          <article className={`admin-panel privacy-panel${activeTab === "system" ? "" : " is-tab-hidden"}`}>
            <div className="panel-head"><div><span>隐私状态</span><h2>保存与统计边界</h2></div><b className="ok">最少信息</b></div>
            <p>{status?.privacy.note}</p>
            <ul><li>注册账号仅保存用户名、已验证邮箱和密码密文</li><li>仅用户主动保存时留存命盘资料</li><li>后台不展示称呼与完整出生信息</li><li>IP 仅保存脱敏网段，设备仅保存简短类型</li><li>后台仅显示脱敏邮箱，不保存验证码明文</li><li>不保存问题原文与 AI 回答</li><li>AI Key 加密保存且不回显</li></ul>
            <small>当前服务运行 {status ? formatUptime(status.metrics.uptimeSeconds) : "—"} · {status?.service.version}</small>
          </article>
        </section>
      </section>
    </main>
  );
}
