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

const sharedDiagnostics = globalThis as typeof globalThis & {
  __xuanshuAiDiagnostics?: AiDiagnosticEvent[];
};

export function recordAiDiagnostic(event: Omit<AiDiagnosticEvent, "id" | "time">) {
  if (!sharedDiagnostics.__xuanshuAiDiagnostics) {
    sharedDiagnostics.__xuanshuAiDiagnostics = [];
  }
  const list = sharedDiagnostics.__xuanshuAiDiagnostics;
  list.unshift({
    ...event,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    time: Math.floor(Date.now() / 1000),
  });
  if (list.length > 40) {
    list.pop();
  }
}

export function getRecentAiDiagnostics(): AiDiagnosticEvent[] {
  return [...(sharedDiagnostics.__xuanshuAiDiagnostics ?? [])];
}

export const AI_PROTOCOLS = ["anthropic", "openai", "openai-responses"] as const;
export type AiProtocol = typeof AI_PROTOCOLS[number];

export const AI_AUTH_MODES = ["auto", "bearer", "x-api-key", "api-key", "x-goog-api-key", "none"] as const;
export type AiAuthMode = typeof AI_AUTH_MODES[number];

export type AiMessage = { role: "user" | "assistant"; content: string };

export type AiProviderConfig = {
  protocol: AiProtocol;
  authMode: AiAuthMode;
  baseUrl: string;
  model: string;
  apiKey: string;
};

export type AiTokenUsage = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimated: boolean;
};

export function isAiProtocol(value: unknown): value is AiProtocol {
  return typeof value === "string" && AI_PROTOCOLS.includes(value as AiProtocol);
}

export function isAiAuthMode(value: unknown): value is AiAuthMode {
  return typeof value === "string" && AI_AUTH_MODES.includes(value as AiAuthMode);
}

function defaultAuthMode(protocol: AiProtocol): Exclude<AiAuthMode, "auto"> {
  return protocol === "anthropic" ? "x-api-key" : "bearer";
}

function endpointPath(protocol: AiProtocol) {
  if (protocol === "anthropic") return "v1/messages";
  if (protocol === "openai-responses") return "responses";
  return "chat/completions";
}

function alreadyHasEndpoint(pathname: string, protocol: AiProtocol) {
  const path = pathname.replace(/\/+$/, "");
  if (protocol === "anthropic") return /\/(?:v1\/)?messages$/i.test(path);
  if (protocol === "openai-responses") return /\/responses$/i.test(path);
  return /\/chat\/completions$/i.test(path);
}

export function resolveAiEndpoint(config: Pick<AiProviderConfig, "protocol" | "baseUrl">) {
  const url = new URL(config.baseUrl);
  if (!alreadyHasEndpoint(url.pathname, config.protocol)) {
    const prefix = url.pathname.replace(/\/+$/, "");
    url.pathname = `${prefix}/${endpointPath(config.protocol)}`.replace(/\/{2,}/g, "/");
  }
  return url.toString();
}

export function isStepFunHost(hostname: string) {
  return /(?:^|\.)stepfun\.(?:ai|com)$/i.test(hostname);
}

export function isNvidiaHost(hostname: string) {
  return /(?:^|\.)nvidia\.com$/i.test(hostname);
}

/** Check whether an upstream host routes via a slower reasoning-priority gateway (StepFun / NVIDIA NIM). */
export function isReasoningPriorityGateway(baseUrl: string) {
  try {
    const hostname = new URL(baseUrl).hostname;
    return isStepFunHost(hostname) || isNvidiaHost(hostname);
  } catch {
    return false;
  }
}

export function createAiHeaders(config: AiProviderConfig, acceptStream?: boolean) {
  const headers = new Headers({ "content-type": "application/json" });
  if (typeof acceptStream === "boolean") {
    headers.set("accept", acceptStream ? "text/event-stream" : "application/json");
  }
  if (config.protocol === "anthropic") headers.set("anthropic-version", "2023-06-01");
  const authMode = config.authMode === "auto" ? defaultAuthMode(config.protocol) : config.authMode;
  if (!config.apiKey || authMode === "none") return headers;
  if (authMode === "bearer") headers.set("authorization", `Bearer ${config.apiKey}`);
  else headers.set(authMode, config.apiKey);
  return headers;
}

export function buildAiRequest(
  config: AiProviderConfig,
  system: string,
  messages: AiMessage[],
  options: { stream: boolean; maxTokens: number; reasoningEffort?: "low" | "medium" | "high" },
) {
  const common = { model: config.model, stream: options.stream };
  const hostname = new URL(config.baseUrl).hostname;
  const isDeepSeekAnthropic = config.protocol === "anthropic" && /(?:^|\.)deepseek\.com$/i.test(hostname);
  const isOpenAiReasoning = /(?:^|\.)openai\.com$/i.test(hostname) && /^gpt-5(?:\.|-|$)/i.test(config.model);
  const isStepFun = isStepFunHost(hostname);
  const isNvidiaOpenAi = isNvidiaHost(hostname) && config.protocol === "openai";
  const isStepFunReasoning = isStepFun && /^step-(?:3\.7-flash|5-preview)(?:-|$)/i.test(config.model);
  const isStepFive = (isStepFun || isNvidiaHost(hostname)) && /(?:^|\/)step-5-preview(?:-|$)/i.test(config.model);
  const reasoningEffort = options.reasoningEffort ?? (isStepFunReasoning ? "low" : undefined);
  const maxTokens = isStepFive
    ? Math.max(options.maxTokens, reasoningEffort === "medium" || reasoningEffort === "high" ? 8192 : 4096)
    : options.maxTokens;
  const body = config.protocol === "anthropic"
    ? {
        ...common,
        max_tokens: maxTokens,
        ...(isDeepSeekAnthropic ? { thinking: { type: "disabled" } } : {}),
        system,
        messages,
      }
    : config.protocol === "openai-responses"
      ? {
        ...common,
        instructions: system,
        input: messages,
        max_output_tokens: maxTokens,
        ...(reasoningEffort && isOpenAiReasoning ? { reasoning: { effort: reasoningEffort } } : {}),
      }
      : {
        ...common,
        max_tokens: maxTokens,
        ...(isNvidiaOpenAi ? { temperature: 0.5, top_p: 1, frequency_penalty: 0, presence_penalty: 0 } : {}),
        ...(reasoningEffort && (isOpenAiReasoning || isStepFunReasoning) ? { reasoning_effort: reasoningEffort } : {}),
        messages: [{ role: "system", content: system }, ...messages],
      };

  return {
    url: resolveAiEndpoint(config),
    init: {
      method: "POST",
      headers: createAiHeaders(config, options.stream),
      body: JSON.stringify(body),
    } satisfies RequestInit,
  };
}

function textFromOpenAiContent(content: unknown) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((part) => {
    if (!part || typeof part !== "object") return "";
    const item = part as Record<string, unknown>;
    return typeof item.text === "string" ? item.text : "";
  }).join("");
}

export function extractAiTextDelta(protocol: AiProtocol, value: unknown) {
  if (!value || typeof value !== "object") return "";
  const event = value as Record<string, unknown>;

  if (protocol === "anthropic") {
    const delta = event.delta && typeof event.delta === "object" ? event.delta as Record<string, unknown> : null;
    return event.type === "content_block_delta" && typeof delta?.text === "string" ? delta.text : "";
  }

  if (protocol === "openai-responses") {
    return event.type === "response.output_text.delta" && typeof event.delta === "string" ? event.delta : "";
  }

  const choices = Array.isArray(event.choices) ? event.choices : [];
  const first = choices[0] && typeof choices[0] === "object" ? choices[0] as Record<string, unknown> : null;
  const delta = first?.delta && typeof first.delta === "object" ? first.delta as Record<string, unknown> : null;
  const message = first?.message && typeof first.message === "object" ? first.message as Record<string, unknown> : null;
  return textFromOpenAiContent(delta?.content ?? message?.content);
}

function finiteTokenCount(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.floor(number) : undefined;
}

export function estimateAiTokens(text: string) {
  if (!text) return 0;
  const cjk = (text.match(/[\u3400-\u9fff\uf900-\ufaff]/g) ?? []).length;
  return Math.max(1, Math.ceil(cjk + (text.length - cjk) / 4));
}

export function extractAiTokenUsage(protocol: AiProtocol, value: unknown) {
  if (!value || typeof value !== "object") return {};
  const event = value as Record<string, unknown>;

  if (protocol === "anthropic") {
    const message = event.message && typeof event.message === "object" ? event.message as Record<string, unknown> : null;
    const usage = event.usage && typeof event.usage === "object"
      ? event.usage as Record<string, unknown>
      : message?.usage && typeof message.usage === "object"
        ? message.usage as Record<string, unknown>
        : null;
    if (!usage) return {};
    const ordinaryInput = finiteTokenCount(usage.input_tokens);
    const cacheCreated = finiteTokenCount(usage.cache_creation_input_tokens) ?? 0;
    const cacheRead = finiteTokenCount(usage.cache_read_input_tokens) ?? 0;
    const outputTokens = finiteTokenCount(usage.output_tokens);
    return {
      inputTokens: ordinaryInput === undefined ? undefined : ordinaryInput + cacheCreated + cacheRead,
      outputTokens,
    };
  }

  const response = event.response && typeof event.response === "object" ? event.response as Record<string, unknown> : null;
  const usage = event.usage && typeof event.usage === "object"
    ? event.usage as Record<string, unknown>
    : response?.usage && typeof response.usage === "object"
      ? response.usage as Record<string, unknown>
      : null;
  if (!usage) return {};
  return protocol === "openai-responses"
    ? { inputTokens: finiteTokenCount(usage.input_tokens), outputTokens: finiteTokenCount(usage.output_tokens) }
    : { inputTokens: finiteTokenCount(usage.prompt_tokens), outputTokens: finiteTokenCount(usage.completion_tokens) };
}

export function isRetryableAiStatus(status: number) {
  return status === 408 || status === 409 || status === 425 || status === 429
    || status === 500 || status === 502 || status === 503 || status === 504
    || (status >= 520 && status <= 530);
}

export async function safeProviderError(response: Response) {
  try {
    const text = await response.clone().text();
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const errorObj = parsed.error && typeof parsed.error === "object" ? parsed.error as Record<string, unknown> : null;
    const message = typeof errorObj?.message === "string"
      ? errorObj.message
      : typeof parsed.error === "string"
        ? parsed.error
        : typeof parsed.message === "string"
          ? parsed.message
          : typeof parsed.detail === "string"
            ? parsed.detail
            : "";
    const code = typeof errorObj?.code === "string" || typeof errorObj?.code === "number"
      ? String(errorObj.code)
      : typeof parsed.code === "string" || typeof parsed.code === "number"
        ? String(parsed.code)
        : "";
    return [code, message].filter(Boolean).join(": ").replace(/[\r\n]+/g, " ").slice(0, 300);
  } catch {
    return "";
  }
}

function retryDelay(response: Response | null, attempt: number, baseDelayMs: number) {
  const retryAfter = response?.headers.get("retry-after");
  const seconds = retryAfter ? Number(retryAfter) : Number.NaN;
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(8000, seconds * 1000);
  return baseDelayMs * Math.max(1, attempt);
}

export async function fetchAiWithRetry(
  url: string,
  init: RequestInit,
  options: {
    attempts?: number;
    timeoutMs?: number;
    baseDelayMs?: number;
    fetcher?: typeof fetch;
    wait?: (milliseconds: number) => Promise<void>;
  } = {},
) {
  const attempts = Math.max(1, options.attempts ?? 3);
  const timeoutMs = Math.max(1000, options.timeoutMs ?? 45000);
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? 350);
  const fetcher = options.fetcher ?? fetch;
  const wait = options.wait ?? ((milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds)));
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response | null = null;
    try {
      response = await fetcher(url, { ...init, signal: controller.signal });
      if (response.ok || !isRetryableAiStatus(response.status) || attempt === attempts) {
        return { response, attempts: attempt };
      }
    } catch (cause) {
      lastError = cause;
      if (attempt === attempts) throw cause;
    } finally {
      clearTimeout(timeout);
    }

    const delay = retryDelay(response, attempt, baseDelayMs);
    try { await response?.body?.cancel(); } catch { /* ignore cleanup errors before retrying */ }
    if (delay > 0) await wait(delay);
  }

  throw lastError instanceof Error ? lastError : new Error("AI 接口连接失败");
}

async function probeAiStreamForText(
  body: ReadableStream<Uint8Array>,
  protocol: AiProtocol,
  timeoutMs: number,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const chunks: Uint8Array[] = [];
  const diagnostics = new Set<string>();
  let buffer = "";
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    void reader.cancel("AI stream did not produce text in time");
  }, Math.max(1000, timeoutMs));

  function lineHasText(line: string) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith(":")) return false;
    const payload = trimmed.startsWith("data:") ? trimmed.slice(5).trim() : trimmed;
    if (!payload || payload === "[DONE]" || !payload.startsWith("{")) return false;
    try {
      const event = JSON.parse(payload) as Record<string, unknown>;
      const choices = Array.isArray(event.choices) ? event.choices : [];
      const first = choices[0] && typeof choices[0] === "object" ? choices[0] as Record<string, unknown> : null;
      const delta = first?.delta && typeof first.delta === "object" ? first.delta as Record<string, unknown> : null;
      const error = event.error && typeof event.error === "object" ? event.error as Record<string, unknown> : null;
      const signature = [
        typeof event.type === "string" ? `type=${event.type}` : "",
        first?.finish_reason ? `finish=${String(first.finish_reason)}` : "",
        delta ? `delta=${Object.keys(delta).sort().join(",")}` : "",
        error?.code ? `error=${String(error.code)}` : "",
      ].filter(Boolean).join(" ");
      if (signature) diagnostics.add(signature.slice(0, 180));
      return Boolean(extractAiTextDelta(protocol, event));
    } catch {
      return false;
    }
  }

  try {
    while (!timedOut) {
      const { value, done } = await reader.read();
      if (value) {
        chunks.push(value);
        buffer += decoder.decode(value, { stream: !done });
        while (true) {
          const newline = buffer.indexOf("\n");
          if (newline < 0) break;
          const line = buffer.slice(0, newline);
          buffer = buffer.slice(newline + 1);
          if (lineHasText(line)) {
            return {
              hasText: true,
              diagnostic: [...diagnostics].slice(0, 8).join(" | "),
              body: new ReadableStream<Uint8Array>({
                start(controller) {
                  for (const chunk of chunks) controller.enqueue(chunk);
                },
                async pull(controller) {
                  try {
                    const next = await reader.read();
                    if (next.done) controller.close();
                    else if (next.value) controller.enqueue(next.value);
                  } catch (error) {
                    controller.error(error);
                  }
                },
                async cancel(reason) {
                  await reader.cancel(reason);
                },
              }),
            };
          }
        }
      }
      if (done) {
        buffer += decoder.decode();
        return { hasText: lineHasText(buffer), body: null, diagnostic: [...diagnostics].slice(0, 8).join(" | ") };
      }
    }
    return { hasText: false, body: null, diagnostic: [...diagnostics].slice(0, 8).join(" | ") };
  } finally {
    clearTimeout(timeout);
  }
}

export class AiFailoverError extends Error {
  readonly status: number;
  readonly triedSlots: string[];
  readonly detail?: string;

  constructor(status: number, triedSlots: string[], cause?: unknown, detail?: string) {
    super("所有已启用的 AI 接口均无法连接", cause === undefined ? undefined : { cause });
    this.name = "AiFailoverError";
    this.status = status;
    this.triedSlots = triedSlots;
    this.detail = detail;
  }
}

export const AI_COOLDOWN_FAILURES = 2;
export const AI_COOLDOWN_MS = 3 * 60 * 1000;

export type AiCooldownState = {
  failures: number;
  cooldownUntil: number;
};

const sharedCooldowns = globalThis as typeof globalThis & {
  __xuanshuAiCooldowns?: Map<string, AiCooldownState>;
};

export function getAiCooldownMap(custom?: Map<string, AiCooldownState>) {
  if (custom) return custom;
  if (!sharedCooldowns.__xuanshuAiCooldowns) {
    sharedCooldowns.__xuanshuAiCooldowns = new Map();
  }
  return sharedCooldowns.__xuanshuAiCooldowns;
}

function candidateKey(config: { slot: string; baseUrl: string; model: string }) {
  return `${config.slot}|${config.baseUrl}|${config.model}`;
}

export function orderCandidatesByCooldown<T extends { slot: string; baseUrl: string; model: string }>(
  candidates: T[],
  cooldownMap: Map<string, AiCooldownState>,
  nowMs = Date.now(),
): T[] {
  if (candidates.length <= 1) return candidates;
  const ready: T[] = [];
  const cooling: T[] = [];
  for (const candidate of candidates) {
    const state = cooldownMap.get(candidateKey(candidate));
    if (state && state.cooldownUntil > nowMs) cooling.push(candidate);
    else ready.push(candidate);
  }
  return [...ready, ...cooling];
}

export function recordCandidateSuccess(
  config: { slot: string; baseUrl: string; model: string },
  cooldownMap: Map<string, AiCooldownState>,
) {
  cooldownMap.delete(candidateKey(config));
}

export function recordCandidateFailure(
  config: { slot: string; baseUrl: string; model: string },
  cooldownMap: Map<string, AiCooldownState>,
  nowMs = Date.now(),
) {
  const key = candidateKey(config);
  const failures = (cooldownMap.get(key) ?? { failures: 0, cooldownUntil: 0 }).failures + 1;
  cooldownMap.set(key, {
    failures,
    cooldownUntil: failures >= AI_COOLDOWN_FAILURES ? nowMs + AI_COOLDOWN_MS : 0,
  });
}

export async function fetchAiWithFailover(
  candidates: Array<AiProviderConfig & { slot: string; configured?: boolean }>,
  system: string,
  messages: AiMessage[],
  requestOptions: { stream: boolean; maxTokens: number; reasoningEffort?: "low" | "medium" | "high"; requireTextStream?: boolean },
  retryOptions: {
    attempts?: number;
    timeoutMs?: number;
    timeoutForCandidate?: (config: AiProviderConfig & { slot: string; configured?: boolean }, index: number) => number | undefined;
    baseDelayMs?: number;
    fetcher?: typeof fetch;
    wait?: (milliseconds: number) => Promise<void>;
    cooldown?: boolean;
    cooldownStore?: Map<string, AiCooldownState>;
    now?: () => number;
  } = {},
) {
  const triedSlots: string[] = [];
  let lastStatus = 503;
  let lastCause: unknown;
  let lastDetail: string | undefined;

  const trackCooldown = retryOptions.cooldown ?? !retryOptions.fetcher;
  const cooldownMap = getAiCooldownMap(retryOptions.cooldownStore);
  const now = retryOptions.now ?? (() => Date.now());
  const orderedCandidates = trackCooldown
    ? orderCandidatesByCooldown(candidates, cooldownMap, now())
    : candidates;

  for (const [index, config] of orderedCandidates.entries()) {
    if (config.configured === false || (!config.apiKey && config.authMode !== "none")) continue;
    triedSlots.push(config.slot);
    const aiRequest = buildAiRequest(config, system, messages, requestOptions);
    const candidateTimeoutMs = retryOptions.timeoutForCandidate?.(config, index) ?? retryOptions.timeoutMs;
    const candidateRetryOptions = { ...retryOptions, timeoutMs: candidateTimeoutMs };
    try {
      const result = await fetchAiWithRetry(aiRequest.url, aiRequest.init, candidateRetryOptions);
      lastStatus = result.response.status || 502;
      if (result.response.ok && (!requestOptions.stream || result.response.body)) {
        if (requestOptions.stream && requestOptions.requireTextStream && result.response.body) {
          const checked = await probeAiStreamForText(result.response.body, config.protocol, candidateTimeoutMs ?? 45000);
          if (!checked.hasText || !checked.body) {
            console.warn(`[ai-provider] ${config.slot} stream produced no text${checked.diagnostic ? `: ${checked.diagnostic}` : ""}`);
            const errorSummary = checked.diagnostic ? `流式无文本: ${checked.diagnostic.slice(0, 100)}` : "流式输出无文本";
            recordAiDiagnostic({
              slot: config.slot,
              model: config.model,
              status: 502,
              error: errorSummary,
              failover: triedSlots.length < orderedCandidates.length,
            });
            if (trackCooldown) recordCandidateFailure(config, cooldownMap, now());
            lastDetail = errorSummary;
            lastStatus = 502;
            continue;
          }
          if (trackCooldown) recordCandidateSuccess(config, cooldownMap);
          return {
            ...result,
            response: new Response(checked.body, {
              status: result.response.status,
              statusText: result.response.statusText,
              headers: result.response.headers,
            }),
            config,
            triedSlots,
          };
        }
        if (trackCooldown) recordCandidateSuccess(config, cooldownMap);
        return { ...result, config, triedSlots };
      }
      const providerError = await safeProviderError(result.response);
      console.warn(`[ai-provider] ${config.slot} HTTP ${result.response.status}${providerError ? `: ${providerError}` : ""}`);
      recordAiDiagnostic({
        slot: config.slot,
        model: config.model,
        status: result.response.status,
        error: providerError ? providerError.slice(0, 120) : `HTTP ${result.response.status}`,
        failover: triedSlots.length < orderedCandidates.length,
      });
      if (trackCooldown) recordCandidateFailure(config, cooldownMap, now());
      lastDetail = providerError ? providerError.slice(0, 160) : `HTTP ${result.response.status}`;
      try { await result.response.body?.cancel(); } catch { /* ignore cleanup errors before failover */ }
    } catch (cause) {
      const errorSummary = cause instanceof Error ? cause.message.slice(0, 120) : "请求网络异常";
      recordAiDiagnostic({
        slot: config.slot,
        model: config.model,
        status: 502,
        error: errorSummary,
        failover: triedSlots.length < orderedCandidates.length,
      });
      if (trackCooldown) recordCandidateFailure(config, cooldownMap, now());
      lastDetail = errorSummary;
      lastStatus = 502;
      lastCause = cause;
    }
  }

  throw new AiFailoverError(lastStatus, triedSlots, lastCause, lastDetail);
}

export function normalizeAiStream(
  body: ReadableStream<Uint8Array>,
  protocol: AiProtocol,
  options: {
    estimatedInputTokens?: number;
    onComplete?: (usage: AiTokenUsage) => void | Promise<void>;
    onTextComplete?: (text: string, usage: AiTokenUsage) => void | Promise<void>;
  } = {},
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  let outputText = "";
  let exactInputTokens: number | undefined;
  let exactOutputTokens: number | undefined;
  let finalized = false;

  function parseLine(line: string) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith(":")) return { text: "" };
    const payload = trimmed.startsWith("data:") ? trimmed.slice(5).trim() : trimmed;
    if (!payload || payload === "[DONE]" || !payload.startsWith("{")) return { text: "" };
    try {
      const event = JSON.parse(payload);
      const usage = extractAiTokenUsage(protocol, event);
      if (usage.inputTokens !== undefined) exactInputTokens = Math.max(exactInputTokens ?? 0, usage.inputTokens);
      if (usage.outputTokens !== undefined) exactOutputTokens = Math.max(exactOutputTokens ?? 0, usage.outputTokens);
      return { text: extractAiTextDelta(protocol, event) };
    } catch {
      return { text: "" };
    }
  }

  async function finalize(cacheable: boolean) {
    if (finalized) return;
    finalized = true;
    const inputTokens = exactInputTokens ?? Math.max(0, options.estimatedInputTokens ?? 0);
    const outputTokens = exactOutputTokens ?? estimateAiTokens(outputText);
    const usage = {
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
      estimated: exactInputTokens === undefined || exactOutputTokens === undefined,
    };
    try {
      await options.onComplete?.(usage);
    } catch {
      // Usage analytics must never interrupt a successful answer stream.
    }
    if (cacheable && outputText.trim()) {
      try {
        await options.onTextComplete?.(outputText, usage);
      } catch {
        // Cache writes must never interrupt a successful answer stream.
      }
    }
  }

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        while (true) {
          const newline = buffer.indexOf("\n");
          if (newline >= 0) {
            const line = buffer.slice(0, newline);
            buffer = buffer.slice(newline + 1);
            const { text } = parseLine(line);
            if (text) {
              outputText += text;
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "text_delta", delta: text })}\n\n`));
              return;
            }
            continue;
          }

          const { value, done } = await reader.read();
          if (!done) {
            buffer += decoder.decode(value, { stream: true });
            continue;
          }

          buffer += decoder.decode();
          const { text: finalText } = parseLine(buffer);
          buffer = "";
          if (finalText) {
            outputText += finalText;
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "text_delta", delta: finalText })}\n\n`));
          }
          await finalize(true);
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
          return;
        }
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel(reason) {
      await reader.cancel(reason);
      await finalize(false);
    },
  });
}
