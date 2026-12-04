import type { ChatHistoryMessage } from "./chat-history";

export type ChatMemoryScope = "ziwei" | "bazi" | "zhouyi";

type ChatMemoryDraft = {
  version: 1;
  fingerprint: string;
  threadId: string | null;
  messages: ChatHistoryMessage[];
  extra?: Record<string, unknown>;
  savedAt: number;
};

const MAX_STORED_MESSAGES = 40;
const MAX_USER_CONTENT = 500;
const MAX_ASSISTANT_CONTENT = 4000;

function storageKey(scope: ChatMemoryScope) {
  return `zhiwei-chat-draft:v1:${scope}`;
}

export function buildChatFingerprint(parts: Record<string, unknown>) {
  return JSON.stringify(parts);
}

function sanitizeMessages(messages: ChatHistoryMessage[]): ChatHistoryMessage[] {
  return messages
    .filter((message) => message.content.trim())
    .slice(-MAX_STORED_MESSAGES)
    .map((message) => ({
      role: message.role,
      content: message.role === "user"
        ? Array.from(message.content).slice(0, MAX_USER_CONTENT).join("")
        : message.content.slice(0, MAX_ASSISTANT_CONTENT),
      ...(message.mode ? { mode: message.mode } : {}),
      ...(message.cacheHit ? { cacheHit: true } : {}),
    }));
}

export function saveChatDraft(input: {
  scope: ChatMemoryScope;
  fingerprint: string;
  threadId: string | null;
  messages: ChatHistoryMessage[];
  extra?: Record<string, unknown>;
}) {
  if (typeof window === "undefined") return false;
  const messages = sanitizeMessages(input.messages);
  if (!messages.some((message) => message.role === "user")) return false;
  const draft: ChatMemoryDraft = {
    version: 1,
    fingerprint: input.fingerprint,
    threadId: input.threadId,
    messages,
    ...(input.extra ? { extra: input.extra } : {}),
    savedAt: Date.now(),
  };
  try {
    window.localStorage.setItem(storageKey(input.scope), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function loadChatDraft(scope: ChatMemoryScope, fingerprint?: string): ChatMemoryDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey(scope));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ChatMemoryDraft>;
    if (parsed.version !== 1 || !Array.isArray(parsed.messages) || typeof parsed.fingerprint !== "string") {
      return null;
    }
    if (fingerprint !== undefined && parsed.fingerprint !== fingerprint) return null;
    const messages = sanitizeMessages(parsed.messages as ChatHistoryMessage[]);
    if (!messages.length) return null;
    return {
      version: 1,
      fingerprint: parsed.fingerprint,
      threadId: typeof parsed.threadId === "string" ? parsed.threadId : null,
      messages,
      ...(parsed.extra && typeof parsed.extra === "object" ? { extra: parsed.extra } : {}),
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : 0,
    };
  } catch {
    return null;
  }
}

export function clearChatDraft(scope: ChatMemoryScope) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(storageKey(scope));
  } catch {
    // Storage unavailable.
  }
}
