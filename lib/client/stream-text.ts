export type TextPacerOptions = {
  intervalMs?: number;
  normalStep?: number;
  mediumStep?: number;
  catchUpStep?: number;
  mediumThreshold?: number;
  catchUpThreshold?: number;
};

export type ResizeComposerOptions = {
  composing?: boolean;
};

export function resizeChatComposer(
  textarea: HTMLTextAreaElement | null,
  maxHeight = 136,
  options?: ResizeComposerOptions,
) {
  if (!textarea) return;
  let minHeight = 36;
  let effectiveMaxHeight = maxHeight;
  if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
    try {
      const computed = window.getComputedStyle(textarea);
      const cssMin = Number.parseFloat(computed.minHeight);
      if (Number.isFinite(cssMin) && cssMin >= 28) {
        minHeight = cssMin;
      }
      const cssMax = Number.parseFloat(computed.maxHeight);
      if (Number.isFinite(cssMax) && cssMax >= minHeight) {
        effectiveMaxHeight = Math.min(maxHeight, cssMax);
      }
    } catch {
      // Fall back to explicit defaults in non-DOM test environments.
    }
  }

  // Keep empty composer at compact single-line height even if placeholder text wraps.
  if (typeof textarea.value === "string" && textarea.value.length === 0) {
    const emptyHeight = `${minHeight}px`;
    if (textarea.style.height !== emptyHeight) {
      textarea.style.height = emptyHeight;
    }
    textarea.style.overflowY = "hidden";
    return;
  }

  if (options?.composing) {
    // Avoid collapsing height to 0px or mutating `rows` mid-IME composition on mobile browsers,
    // which can interrupt Pinyin input and swallow characters. Only grow upward while composing.
    const currentHeight = Number.parseFloat(textarea.style.height) || minHeight;
    const contentHeight = textarea.scrollHeight;
    const nextHeight = Math.max(minHeight, currentHeight, Math.min(contentHeight, effectiveMaxHeight));
    const targetHeight = `${nextHeight}px`;
    if (textarea.style.height !== targetHeight) {
      textarea.style.height = targetHeight;
    }
    textarea.style.overflowY = contentHeight > effectiveMaxHeight ? "auto" : "hidden";
    return;
  }

  if (textarea.rows !== 1) {
    textarea.rows = 1;
  }
  const previousHeight = textarea.style.height;
  textarea.style.height = "0px";
  const contentHeight = textarea.scrollHeight;
  const nextHeight = Math.max(minHeight, Math.min(contentHeight, effectiveMaxHeight));
  const targetHeight = `${nextHeight}px`;
  textarea.style.height = targetHeight === previousHeight ? previousHeight : targetHeight;
  textarea.style.overflowY = contentHeight > effectiveMaxHeight ? "auto" : "hidden";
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
