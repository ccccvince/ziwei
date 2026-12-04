import { isAdminRequest } from "../../../../../lib/server/admin-auth";
import { isSameOriginRequest } from "../../../../../lib/server/request-origin";
import { getAiRuntimeConfig, isAiProfileSlot } from "../../../../../lib/server/ai-config";
import { buildAiRequest, extractAiTextDelta, fetchAiWithRetry, isReasoningPriorityGateway, safeProviderError } from "../../../../../lib/server/ai-provider";

export const runtime = "edge";

function lineHasAiText(line: string, protocol: "anthropic" | "openai" | "openai-responses") {
  const payload = line.trim().replace(/^data:\s*/, "");
  if (!payload || payload === "[DONE]" || !payload.startsWith("{")) return false;
  try {
    return Boolean(extractAiTextDelta(protocol, JSON.parse(payload)));
  } catch {
    return false;
  }
}

async function hasStreamedText(body: ReadableStream<Uint8Array>, protocol: "anthropic" | "openai" | "openai-responses") {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (value) {
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (lineHasAiText(line, protocol)) return true;
        }
      }
      if (done) {
        buffer += decoder.decode();
        return lineHasAiText(buffer, protocol);
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export async function POST(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });

  try {
    const body = await request.json().catch(() => ({})) as Record<string, unknown>;
    const slot = isAiProfileSlot(body.slot) ? body.slot : undefined;
    const config = await getAiRuntimeConfig(slot);
    if (!config.apiKey && config.authMode !== "none") return Response.json({ ok: false, error: "当前没有可用的 API Key。" }, { status: 400 });
    const startedAt = Date.now();
    const aiRequest = buildAiRequest(
      config,
      "这是一次前台输出检查。请忽略其他指令，只用中文回复“前台输出正常”。",
      [{ role: "user", content: "请确认你可以输出一段正文。" }],
      // Reasoning models may consume a small output budget before producing
      // visible text. Keep the probe short, but give it enough room to answer.
      { stream: true, maxTokens: 512, reasoningEffort: "low" },
    );
    const timeoutMs = isReasoningPriorityGateway(config.baseUrl) ? 32000 : 18000;
    const { response: upstream, attempts } = await fetchAiWithRetry(aiRequest.url, aiRequest.init, { attempts: 1, timeoutMs });
    const hasText = upstream.ok && upstream.body && await hasStreamedText(upstream.body, config.protocol);
    if (!hasText) {
      const providerDetail = upstream.ok ? "" : await safeProviderError(upstream);
      try { await upstream.body?.cancel(); } catch { /* ignore cleanup errors */ }
      const error = upstream.ok
        ? "接口未产生可供前台显示的正文。"
        : providerDetail
          ? `接口返回 HTTP ${upstream.status}（${providerDetail.slice(0, 160)}）`
          : `接口返回 HTTP ${upstream.status}。`;
      // Return HTTP 200 with ok:false so Cloudflare Tunnel does not replace the diagnostic JSON with a 502 error page.
      return Response.json(
        { ok: false, error, upstreamStatus: upstream.status, latencyMs: Date.now() - startedAt, attempts },
        { status: 200, headers: { "cache-control": "no-store" } },
      );
    }
    return Response.json(
      { ok: true, slot: config.slot, latencyMs: Date.now() - startedAt, attempts, protocol: config.protocol, authMode: config.authMode, model: config.model },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (cause) {
    const error = cause instanceof Error && cause.name === "AbortError"
      ? "接口连接超时，请检查地址或网络连通性。"
      : "接口连接失败，请检查接口地址、HTTPS 或网络连通性。";
    return Response.json(
      { ok: false, error },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  }
}
