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

function QingHeSvg({ mood }: { mood: PetMood }) {
  return (
    <svg
      className={`ai-pet-svg is-${mood}`}
      viewBox="0 0 96 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="qh-body-grad" x1="28" y1="22" x2="68" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fffdf7" />
          <stop offset="65%" stopColor="#f3ecdc" />
          <stop offset="100%" stopColor="#e2d9c5" />
        </linearGradient>
        <linearGradient id="qh-wing-grad" x1="36" y1="32" x2="82" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#72b0a2" />
          <stop offset="55%" stopColor="#2e6359" />
          <stop offset="100%" stopColor="#193b35" />
        </linearGradient>
        <linearGradient id="qh-wing-light" x1="34" y1="36" x2="72" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a7d5ca" />
          <stop offset="100%" stopColor="#468377" />
        </linearGradient>
        <linearGradient id="qh-crown-grad" x1="24" y1="9" x2="36" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#cf5542" />
          <stop offset="100%" stopColor="#943326" />
        </linearGradient>
      </defs>

      {/* Soft ink-wash cloud halo */}
      <ellipse cx="48" cy="78" rx="22" ry="3.2" fill="#244a44" opacity="0.12" />
      <path d="M22 73C29 70 37 70 43 72C49 74 58 74 66 71" stroke="#d3b27b" strokeWidth="1.1" strokeLinecap="round" opacity="0.45" />

      {/* Graceful slender legs (one poised slightly) */}
      <path d="M44 59L43 76M43 76L38 78M43 76L46 78" stroke="#b99049" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M51 58L53 69L57 74M57 74L54 76M57 74L60 75" stroke="#b99049" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.88" />

      {/* Far wing (subtle depth behind body) */}
      <path
        className="ai-pet-wing-back"
        d="M42 41C53 28 70 27 80 35C73 43 59 48 44 46Z"
        fill="#244f47"
        opacity="0.82"
      />

      {/* Layered dark-jade tail plumes */}
      <path d="M58 51C69 48 79 52 84 59C75 59 66 57 57 55Z" fill="#17332e" />
      <path d="M60 48C72 44 82 47 86 53C77 54 68 53 59 52Z" fill="#25544b" />
      <path d="M62 45C73 40 81 42 84 47C76 48 68 48 61 48Z" fill="#3c776b" />

      {/* Flowing S-curve body & neck silhouette */}
      <path
        d="M35 42C30 46 28 54 35 59C43 64 58 61 65 52C70 46 66 39 56 39C48 39 41 38 35 42Z"
        fill="url(#qh-body-grad)"
        stroke="#244a44"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />

      {/* Primary layered celadon wing */}
      <g className="ai-pet-wing-front">
        <path
          d="M40 43C50 33 69 34 78 44C70 53 54 56 40 51Z"
          fill="url(#qh-wing-grad)"
          stroke="#193b35"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M42 43C51 37 64 38 71 44C63 48 51 49 42 46Z"
          fill="url(#qh-wing-light)"
          opacity="0.72"
        />
        <path
          d="M48 44C55 41 63 42 69 45M46 47C53 45 61 46 66 49"
          stroke="#e8f3ef"
          strokeWidth="0.9"
          strokeLinecap="round"
          opacity="0.65"
        />
      </g>

      {/* Graceful S-curved Neck & Head Group */}
      <g className="ai-pet-head">
        {/* Neck */}
        <path
          d="M37 46C31 41 27 33 28 24C29 18 32 15 35 16C36 22 35 28 38 35C40 39 43 43 41 47Z"
          fill="url(#qh-body-grad)"
          stroke="#244a44"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        {/* Ink-jade throat accent */}
        <path
          d="M34 39C32 34 32 28 33 23"
          stroke="#2c5b53"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.45"
        />

        {/* Refined Oval Head */}
        <ellipse
          cx="30.5"
          cy="18.5"
          rx="8.5"
          ry="7.2"
          transform="rotate(-8 30.5 18.5)"
          fill="#fffdf7"
          stroke="#244a44"
          strokeWidth="1.35"
        />

        {/* Characteristic crane dark-jade cheek/neck ribbon */}
        <path
          d="M31.5 18.5C34.5 19.5 36.5 22.5 35.5 27"
          stroke="#244a44"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.72"
        />

        {/* Cinnabar Crown (朱砂丹顶) */}
        <path
          d="M27 12.8C29.5 10.2 34.5 10.4 36.5 13.5C34 14.5 29.5 14.4 27 12.8Z"
          fill="url(#qh-crown-grad)"
        />

        {/* Cheek Blush */}
        <ellipse cx="27.2" cy="21.5" rx="2.3" ry="1.3" fill="#d46a5a" opacity={mood === "happy" ? "0.72" : "0.35"} />

        {/* Slender Tapered Gold Beak */}
        <path
          d={mood === "happy" ? "M22.5 18.2L9.5 19.6L22.5 21.5Z" : "M22.5 18L10 19.5L22.5 20.8Z"}
          fill="#d3b27b"
          stroke="#8a682d"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        {mood === "happy" && (
          <path d="M22 19.8L15 20" stroke="#8a682d" strokeWidth="0.8" strokeLinecap="round" />
        )}

        {/* Expressive Eyes */}
        {mood === "happy" ? (
          <path d="M25.2 17.8C26.5 15.8 29.2 15.8 30.5 17.8" stroke="#193b35" strokeWidth="1.8" strokeLinecap="round" />
        ) : mood === "thinking" ? (
          <>
            <circle cx="27.8" cy="17.5" r="2.2" fill="#193b35" />
            <circle cx="27.8" cy="17.5" r="1" fill="#e6c47a" />
            <circle cx="28.4" cy="16.9" r="0.55" fill="#fff" />
            <path d="M25.5 14.4L30.2 15.2" stroke="#244a44" strokeWidth="1.1" strokeLinecap="round" />
          </>
        ) : mood === "curious" ? (
          <>
            <circle cx="27.8" cy="17.6" r="2.3" fill="#193b35" />
            <circle cx="28.5" cy="16.8" r="0.85" fill="#fff" />
            <path d="M25.5 14.1C27.2 12.9 29 13.1 30.2 14.2" stroke="#244a44" strokeWidth="1.1" strokeLinecap="round" />
          </>
        ) : (
          <g className="ai-pet-eyes-idle">
            <circle cx="27.8" cy="17.5" r="2.1" fill="#193b35" />
            <circle cx="28.4" cy="16.8" r="0.8" fill="#fff" />
          </g>
        )}
      </g>

      {/* Gold Star Sparkles when thinking or happy */}
      {(mood === "thinking" || mood === "happy") && (
        <g className="ai-pet-sparkles">
          <path d="M13 8L14.2 10.8L17 12L14.2 13.2L13 16L11.8 13.2L9 12L11.8 10.8Z" fill="#d3b27b" />
          <path d="M76 16L77 18.4L79.4 19.4L77 20.4L76 22.8L75 20.4L72.6 19.4L75 18.4Z" fill="#d3b27b" />
        </g>
      )}
    </svg>
  );
}

export default function AiCompanionPet({
  context,
  loading,
  messageCount,
  variant = "empty",
  onSuggestPrompt,
}: {
  context: PetContext;
  loading: boolean;
  messageCount: number;
  variant?: "empty" | "compact";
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
        title={loading ? "青鹤正在推演…" : currentTip.bubble}
        aria-label="伴读青鹤"
      >
        <QingHeSvg mood={mood} />
      </button>
    );
  }

  if (hidden) {
    return (
      <span className="chat-orbit" aria-hidden="true">
        {context === "zhouyi" ? "易" : "问"}
      </span>
    );
  }

  return (
    <div className="ai-pet-empty" aria-label="AI 伴读青鹤">
      <div className="ai-pet-empty-avatar">
        <button
          type="button"
          className="ai-pet-stage"
          onClick={handlePoke}
          aria-label="轻触伴读青鹤切换灵感"
          title="轻触青鹤，换一句灵感"
        >
          <QingHeSvg mood={mood} />
        </button>
        <button
          type="button"
          className="ai-pet-hide"
          onClick={() => setHidden(true)}
          aria-label="收起伴读青鹤"
          title="切换为文字印章"
        >
          ×
        </button>
      </div>
      <div className="ai-pet-empty-bubble">
        {loading ? (
          <span>青鹤正在核对盘面推演中…</span>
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
          <button type="button" className="ai-pet-poke-text" onClick={handlePoke}>
            {currentTip.bubble}
          </button>
        )}
      </div>
    </div>
  );
}
