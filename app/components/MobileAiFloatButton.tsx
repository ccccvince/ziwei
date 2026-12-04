"use client";

import { useEffect, useState } from "react";

export default function MobileAiFloatButton({
  targetId,
  ariaLabel = "智能解盘问答",
  title = "向 AI 咨询当前排盘",
}: {
  targetId: string;
  ariaLabel?: string;
  title?: string;
}) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let inChatOrFooter = false;
    let inputFocused = false;

    const update = () => {
      setHidden(inChatOrFooter || inputFocused);
    };

    const targets = [
      document.getElementById(targetId),
      document.querySelector("footer"),
    ].filter((el): el is HTMLElement => Boolean(el));

    const visibleSet = new Set<Element>();
    let observer: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window && targets.length > 0) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) visibleSet.add(entry.target);
            else visibleSet.delete(entry.target);
          }
          inChatOrFooter = visibleSet.size > 0;
          update();
        },
        { threshold: 0.08 },
      );
      targets.forEach((el) => observer?.observe(el));
    }

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT") && target.closest(`#${targetId}`)) {
        inputFocused = true;
        update();
      }
    };
    const onFocusOut = () => {
      inputFocused = false;
      update();
    };

    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);

    return () => {
      observer?.disconnect();
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, [targetId]);

  return (
    <button
      type="button"
      className={`mobile-ai-float-btn${hidden ? " is-hidden" : ""}`}
      onClick={() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          const textarea = el.querySelector("textarea");
          if (textarea) window.setTimeout(() => textarea.focus(), 350);
        }
      }}
      aria-label={ariaLabel}
      aria-hidden={hidden || undefined}
      title={title}
    >
      <span className="float-seal-inner">
        <i className="float-seal-char">易</i>
        <span className="float-seal-label">AI问盘</span>
      </span>
      <span className="float-pulse-ring" />
    </button>
  );
}
