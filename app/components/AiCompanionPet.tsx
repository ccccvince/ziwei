"use client";

import { useEffect, useState } from "react";

type PetContext = "ziwei" | "bazi" | "zhouyi";
type PetMood = "idle" | "thinking" | "happy" | "curious";

const PET_TIPS: Record<PetContext, Array<{ bubble: string; prompt?: string }>> = {
  ziwei: [
    { bubble: "点我一下，给你一句问盘灵感～" },
    { bubble: "最近适合主动出击还是稳守？", prompt: "结合我当前的大限与流年，最近适合主动求变还是稳步积累？" },
    { bubble: "想看看今年财帛与事业怎么配合吗？", prompt: "请结合命宫、财帛宫和官禄宫，分析我近期的事业与财运重点。" },
    { bubble: "点一下主星宫位，再点「问此宫」更准哦～" },
  ],
  bazi: [
    { bubble: "四柱排好啦，随时可以问我～" },
    { bubble: "要不要看看当前大运的发力方向？", prompt: "请结合我的日主强弱与当前大运，分析这几年最适合发力的方向。" },
    { bubble: "今年流年和原局有什么合冲提示？", prompt: "请分析所选流年干支与我原局四柱的合冲关系及日常注意事项。" },
    { bubble: "五行偏重处，往往也是天赋所在呢。" },
  ],
  zhouyi: [
    { bubble: "诚心起卦后，可以把具体困惑告诉我～" },
    { bubble: "这卦的动爻和变卦怎么看趋势？", prompt: "请结合本卦、动爻与变卦，帮我梳理这件事接下来的发展与应对建议。" },
    { bubble: "先定心神，再看卦辞里的进退之机。" },
  ],
};

function InkCatSvg({ mood }: { mood: PetMood }) {
  return (
    <svg
      className={`ai-pet-svg is-${mood}`}
      viewBox="0 0 80 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Tail */}
      <path
        className="ai-pet-tail"
        d="M58 58C68 57 73 48 69 40C67 36 63 37 64 41C65 45 62 51 56 52"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* Body */}
      <ellipse cx="40" cy="54" rx="18" ry="15" className="ai-pet-fur" />
      <ellipse cx="40" cy="56" rx="10" ry="10" className="ai-pet-belly" />
      {/* Cinnabar collar & gold bell */}
      <path
        d="M27 44C32 47 48 47 53 44"
        stroke="#a34738"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="40" cy="48" r="2.8" fill="#d3b27b" />
      {/* Ears */}
      <path d="M22 30L19 12L33 22Z" className="ai-pet-fur" />
      <path d="M58 30L61 12L47 22Z" className="ai-pet-fur" />
      <path d="M23 26L21.5 16.5L30 22.5Z" fill="#d99a8e" opacity="0.7" />
      <path d="M57 26L58.5 16.5L50 22.5Z" fill="#d99a8e" opacity="0.7" />
      {/* Head */}
      <ellipse cx="40" cy="31" rx="20" ry="16" className="ai-pet-fur" />
      {/* Forehead mark */}
      <path
        d="M36 18.5L40 22L44 18.5"
        stroke="#d3b27b"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.85"
      />
      {/* Cheeks */}
      <ellipse cx="26.5" cy="35" rx="3.2" ry="1.8" fill="#c85a48" opacity={mood === "happy" ? "0.65" : "0.35"} />
      <ellipse cx="53.5" cy="35" rx="3.2" ry="1.8" fill="#c85a48" opacity={mood === "happy" ? "0.65" : "0.35"} />

      {/* Eyes by mood */}
      {mood === "happy" ? (
        <>
          <path d="M27 31C28.8 28.2 32.2 28.2 34 31" stroke="#f7f1e5" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M46 31C47.8 28.2 51.2 28.2 53 31" stroke="#f7f1e5" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : mood === "thinking" ? (
        <>
          <circle cx="30.5" cy="30" r="3.4" fill="#e6c47a" />
          <circle cx="49.5" cy="30" r="3.4" fill="#e6c47a" />
          <circle cx="31.5" cy="29.3" r="1.4" fill="#172522" />
          <circle cx="50.5" cy="29.3" r="1.4" fill="#172522" />
          <circle cx="32.2" cy="28.6" r="0.6" fill="#fff" />
          <circle cx="51.2" cy="28.6" r="0.6" fill="#fff" />
        </>
      ) : mood === "curious" ? (
        <>
          <ellipse cx="30.5" cy="30" rx="3.4" ry="3.8" fill="#e6c47a" />
          <path d="M46 30.5C47.8 28.4 51.2 28.4 53 30.5" stroke="#f7f1e5" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="30.8" cy="29.8" r="1.5" fill="#172522" />
          <circle cx="31.5" cy="28.8" r="0.7" fill="#fff" />
        </>
      ) : (
        <g className="ai-pet-eyes-idle">
          <circle cx="30.5" cy="30" r="3.2" fill="#e6c47a" />
          <circle cx="49.5" cy="30" r="3.2" fill="#e6c47a" />
          <circle cx="30.5" cy="30" r="1.4" fill="#172522" />
          <circle cx="49.5" cy="30" r="1.4" fill="#172522" />
          <circle cx="31.4" cy="28.9" r="0.7" fill="#fff" />
          <circle cx="50.4" cy="28.9" r="0.7" fill="#fff" />
        </g>
      )}

      {/* Nose & Mouth */}
      <path d="M38.5 34.2L40 35.6L41.5 34.2Z" fill="#d99a8e" />
      {mood === "happy" ? (
        <path d="M36.5 37C38 39 40 38.6 40 36.8C40 38.6 42 39 43.5 37" stroke="#f7f1e5" strokeWidth="1.5" strokeLinecap="round" />
      ) : (
        <path d="M37.2 37.2C38.4 38.3 39.8 38 40 36.6C40.2 38 41.6 38.3 42.8 37.2" stroke="#f7f1e5" strokeWidth="1.4" strokeLinecap="round" />
      )}

      {/* Whiskers */}
      <path d="M18 32L24 33M17.5 35.5L24 35.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
      <path d="M62 32L56 33M62.5 35.5L56 35.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />

      {/* Paws */}
      <ellipse cx="32" cy="67" rx="4.2" ry="2.6" className="ai-pet-belly" />
      <ellipse cx="48" cy="67" rx="4.2" ry="2.6" className="ai-pet-belly" />

      {/* Sparkles when thinking or happy */}
      {(mood === "thinking" || mood === "happy") && (
        <g className="ai-pet-sparkles">
          <path d="M14 14L15.2 17L18 18.2L15.2 19.4L14 22.2L12.8 19.4L10 18.2L12.8 17Z" fill="#d3b27b" />
          <path d="M65 11L66 13.4L68.4 14.4L66 15.4L65 17.8L64 15.4L61.6 14.4L64 13.4Z" fill="#d3b27b" />
        </g>
      )}
    </svg>
  );
}

export default function AiCompanionPet({
  context,
  loading,
  messageCount,
  variant = "sidebar",
  onSuggestPrompt,
}: {
  context: PetContext;
  loading: boolean;
  messageCount: number;
  variant?: "sidebar" | "compact";
  onSuggestPrompt?: (prompt: string) => void;
}) {
  const [hidden, setHidden] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);
  const [clickMood, setClickMood] = useState<PetMood | null>(null);

  useEffect(() => {
    if (!clickMood) return;
    const timer = window.setTimeout(() => setClickMood(null), 2600);
    return () => window.clearTimeout(timer);
  }, [clickMood]);

  const tips = PET_TIPS[context];
  const currentTip = tips[tipIndex % tips.length];
  const mood: PetMood = loading
    ? "thinking"
    : clickMood ?? (messageCount > 0 ? "happy" : "idle");

  function handlePoke() {
    setTipIndex((i) => (i + 1) % tips.length);
    setClickMood((prev) => (prev === "happy" ? "curious" : "happy"));
  }

  if (variant === "compact") {
    return (
      <button
        type="button"
        className="ai-pet-compact"
        onClick={() => {
          handlePoke();
          if (currentTip.prompt && onSuggestPrompt && !loading) {
            onSuggestPrompt(currentTip.prompt);
          }
        }}
        title={loading ? "墨玉狸奴正在推演…" : currentTip.bubble}
        aria-label="伴读小猫墨玉"
      >
        <InkCatSvg mood={mood} />
      </button>
    );
  }

  if (hidden) {
    return (
      <button
        type="button"
        className="ai-pet-restore"
        onClick={() => setHidden(false)}
        title="呼出伴读小猫"
      >
        唤出狸奴 🐾
      </button>
    );
  }

  return (
    <div className="ai-pet-card" aria-label="AI 伴读小猫">
      <button
        type="button"
        className="ai-pet-hide"
        onClick={() => setHidden(true)}
        aria-label="收起伴读小猫"
        title="收起小猫"
      >
        ×
      </button>
      <div className="ai-pet-bubble">
        {loading ? (
          <span>正在核对盘面推演中…</span>
        ) : currentTip.prompt && onSuggestPrompt ? (
          <button
            type="button"
            className="ai-pet-prompt-btn"
            onClick={() => onSuggestPrompt(currentTip.prompt!)}
            title="点击直接向 AI 提问"
          >
            {currentTip.bubble} <em>问 ↗</em>
          </button>
        ) : (
          <span>{currentTip.bubble}</span>
        )}
      </div>
      <button
        type="button"
        className="ai-pet-stage"
        onClick={handlePoke}
        aria-label="轻触伴读小猫切换灵感"
        title="摸摸小猫，换一句灵感"
      >
        <InkCatSvg mood={mood} />
        <small className="ai-pet-name">
          墨玉 · {mood === "thinking" ? "推演中" : mood === "happy" ? "开心" : mood === "curious" ? "好奇" : "伴读中"}
        </small>
      </button>
    </div>
  );
}
