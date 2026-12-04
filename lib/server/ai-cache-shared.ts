type CacheMessage = { role: "user" | "assistant"; content: string };

const CACHE_VERSION = "zhiwei-answer-v1";

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createAiCacheKey(mode: string, chartText: string, messages: CacheMessage[]) {
  const source = JSON.stringify({
    version: CACHE_VERSION,
    mode,
    chart: chartText,
    messages: messages.map(({ role, content }) => ({ role, content })),
  });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  return bytesToHex(new Uint8Array(digest));
}

export function createCachedAiStream(text: string) {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "text_delta", delta: text })}\n\n`));
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    },
  });
}
