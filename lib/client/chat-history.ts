export type ChatHistoryChartType = "ziwei" | "bazi" | "zhouyi" | "astrology";

export type ChatHistoryMessage = {
  role: "user" | "assistant";
  content: string;
  mode?: "ai" | "local" | "guard";
  cacheHit?: boolean;
};

export type ChatHistoryThread = {
  id: string;
  chartType: ChatHistoryChartType;
  title: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ChatHistoryList = {
  authenticated: boolean;
  threads: ChatHistoryThread[];
};

export type ChatHistoryDetail = {
  authenticated: boolean;
  thread: ChatHistoryThread;
  messages: ChatHistoryMessage[];
};

export async function fetchChatHistory(chartType: ChatHistoryChartType): Promise<ChatHistoryList> {
  const response = await fetch(`/api/chat/history?type=${chartType}`, { cache: "no-store" });
  if (!response.ok) throw new Error("历史对话暂时无法读取。");
  return response.json() as Promise<ChatHistoryList>;
}

export async function fetchChatHistoryDetail(id: string): Promise<ChatHistoryDetail> {
  const response = await fetch(`/api/chat/history?id=${encodeURIComponent(id)}`, { cache: "no-store" });
  if (!response.ok) throw new Error("这条历史对话暂时无法读取。");
  return response.json() as Promise<ChatHistoryDetail>;
}

export async function persistChatHistory(input: {
  chartType: ChatHistoryChartType;
  threadId: string | null;
  title: string;
  messages: ChatHistoryMessage[];
}) {
  const response = await fetch("/api/chat/history", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chartType: input.chartType,
      id: input.threadId || undefined,
      title: input.title,
      messages: input.messages,
    }),
  });
  if (response.status === 401) return { authenticated: false as const, thread: null };
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(payload.error || "历史对话保存失败。");
  }
  return response.json() as Promise<{ authenticated: true; thread: ChatHistoryThread | null }>;
}
