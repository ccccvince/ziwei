export type TextPacerOptions = {
  intervalMs?: number;
  normalStep?: number;
  mediumStep?: number;
  catchUpStep?: number;
  mediumThreshold?: number;
  catchUpThreshold?: number;
};

export function resizeChatComposer(textarea: HTMLTextAreaElement | null, maxHeight = 148) {
  if (!textarea) return;
  const minHeight = 44;
  textarea.rows = 1;
  textarea.style.height = "0px";
  const contentHeight = textarea.scrollHeight;
  const nextHeight = Math.max(minHeight, Math.min(contentHeight, maxHeight));
  textarea.style.height = `${nextHeight}px`;
  textarea.style.overflowY = contentHeight > maxHeight ? "auto" : "hidden";
}

export function extractClientTextDelta(value: unknown) {
  if (!value || typeof value !== "object") return "";
  const event = value as Record<string, unknown>;
  if (event.type === "text_delta" && typeof event.delta === "string") return event.delta;

  // Retain compatibility with responses from older deployments during rolling updates.
  if (event.type === "content_block_delta" && event.delta && typeof event.delta === "object") {
    const text = (event.delta as Record<string, unknown>).text;
    return typeof text === "string" ? text : "";
  }
  const choices = Array.isArray(event.choices) ? event.choices : [];
  const first = choices[0] && typeof choices[0] === "object" ? choices[0] as Record<string, unknown> : null;
  const delta = first?.delta && typeof first.delta === "object" ? first.delta as Record<string, unknown> : null;
  return typeof delta?.content === "string" ? delta.content : "";
}

export function scrollChatToBottom(endEl: HTMLElement | null, isStreaming: boolean, hasMessages = true) {
  if (!endEl || (!hasMessages && !isStreaming)) return;
  if (typeof window !== "undefined" && window.matchMedia("(min-width: 901px)").matches) {
    const container = endEl.closest(".chat-messages") as HTMLElement | null;
    if (container) {
      container.scrollTop = container.scrollHeight;
      return;
    }
  }
  if (isStreaming) {
    endEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

export function createTextPacer(
  onUpdate: (visibleText: string) => void,
  options: TextPacerOptions = {},
) {
  const intervalMs = options.intervalMs ?? 28;
  const normalStep = options.normalStep ?? 6;
  const mediumStep = options.mediumStep ?? 12;
  const catchUpStep = options.catchUpStep ?? 24;
  const mediumThreshold = options.mediumThreshold ?? 48;
  const catchUpThreshold = options.catchUpThreshold ?? 140;

  let target = "";
  let visibleLength = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let finishing = false;
  let finishResolver: ((text: string) => void) | null = null;

  function stopTimer() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  function settleIfFinished() {
    if (!finishing || visibleLength < target.length) return;
    stopTimer();
    finishResolver?.(target);
    finishResolver = null;
  }

  function tick() {
    const remaining = target.length - visibleLength;
    if (remaining <= 0) {
      settleIfFinished();
      return;
    }

    const step = remaining > catchUpThreshold
      ? catchUpStep
      : remaining > mediumThreshold
        ? mediumStep
        : normalStep;
    visibleLength = Math.min(target.length, visibleLength + step);
    onUpdate(target.slice(0, visibleLength));
    settleIfFinished();
  }

  function startTimer() {
    if (!timer) timer = setInterval(tick, intervalMs);
  }

  return {
    push(text: string) {
      if (!text) return;
      target += text;
      startTimer();
    },
    finish() {
      finishing = true;
      if (visibleLength >= target.length) {
        settleIfFinished();
        return Promise.resolve(target);
      }
      startTimer();
      return new Promise<string>((resolve) => {
        finishResolver = resolve;
      });
    },
    cancel() {
      stopTimer();
      const current = target;
      target = "";
      visibleLength = 0;
      finishing = true;
      finishResolver?.(current);
      finishResolver = null;
    },
  };
}
