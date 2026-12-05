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

function XuanNiaoSvg({ mood }: { mood: PetMood }) {
  return (
    <svg
      className={`ai-pet-svg xuanniao-svg is-${mood}`}
      viewBox="0 0 120 104"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Delicate cloud mist under feet */}
      <path
        d="M28 89C41 85 55 86 67 88C78 90 89 89 96 86"
        className="xn-gold-stroke"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.45"
      />

      {/* Four Graceful Sweeping Tail Plumes (tapered calligraphic curves) */}
      <g className="xn-tail">
        <path
          d="M45 69C33 73 21 69 16 58C23 63 32 64 44 63Z"
          className="xn-ink"
        />
        <path
          d="M46 65C32 63 23 50 22 35C27 45 34 55 46 59Z"
          className="xn-ink"
        />
        <path
          d="M49 61C37 54 32 39 34 25C37 37 42 49 50 56Z"
          className="xn-ink"
        />
        <path
          d="M53 58C44 48 41 33 44 21C46 33 49 45 55 53Z"
          className="xn-ink-soft"
        />
        {/* Subtle gold & cinnabar tail tips */}
        <path
          d="M22 35C23 39 25 43 27 46"
          className="xn-gold-stroke"
          strokeWidth="1.3"
          strokeLinecap="round"
          opacity="0.7"
        />
        <path
          d="M34 25C34.5 29 36 33 38 37"
          className="xn-accent-stroke"
          strokeWidth="1.3"
          strokeLinecap="round"
          opacity="0.85"
        />
      </g>

      {/* Left Grand Upswept Wing (6 individually sculpted feather blades) */}
      <g className="ai-pet-wing-back">
        <path
          d="M62 58C57 44 54 29 55 14C59 23 63 35 66 49C67 53 65 57 62 58Z"
          className="xn-ink"
        />
        <path
          d="M61 52C52 44 45 34 44 22C49 30 56 39 63 47Z"
          className="xn-ink"
        />
        <path
          d="M60 54C50 48 42 40 40 30C47 36 54 43 62 50Z"
          className="xn-ink-soft"
        />
        <path
          d="M60 56C49 52 41 47 39 39C46 43 54 48 61 53Z"
          className="xn-ink"
        />
        <path
          d="M59 58C49 56 42 53 40 47C47 49 54 52 60 56Z"
          className="xn-ink-soft"
        />
        {/* Fine gold wing vein */}
        <path
          d="M57 22C59 32 61 42 63 51"
          className="xn-gold-stroke"
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.65"
        />
      </g>

      {/* Poised Slender Crane Legs & Talons */}
      <g className="xn-legs">
        <path
          d="M64 68L59 77L70 86M70 86L64 89M70 86L76 88"
          className="xn-gold-stroke"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M70 69L73 80L70 86"
          className="xn-gold-stroke"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.85"
        />
      </g>

      {/* Sculpted Body & Graceful S-Curved Neck */}
      <g className="ai-pet-head">
        {/* Tail-to-breast body curve */}
        <path
          d="M43 65C48 58 58 57 65 61C73 65 82 61 84 52C86 44 80 38 74 34C69 30 68 23 73 19C75 17 79 17 81 20C79 23 77 27 79 32C85 38 92 47 88 59C83 71 67 75 56 71C50 69 45 68 43 65Z"
          className="xn-ink"
        />

        {/* Subtle gold breast plumage curves */}
        <path
          d="M66 64C74 64 81 59 83 51M69 59C76 58 80 54 81 48"
          className="xn-gold-stroke"
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.65"
        />

        {/* Twin Flowing Phoenix Crown Ribbons (朱砂凤冠双翎) */}
        <path
          d="M72 17C66 11 59 10 53 7C59 7 66 8 74 14Z"
          className="xn-accent"
        />
        <path
          d="M75 16C71 10 66 7 61 4C67 5 72 8 77 15Z"
          className="xn-ink"
        />

        {/* Refined Head */}
        <ellipse cx="77.5" cy="19" rx="6.2" ry="4.8" transform="rotate(-6 77.5 19)" className="xn-ink" />
        {/* Tapered Gold Beak */}
        <path d="M83 17.5L94 20.2L82.5 21.8Z" className="xn-gold" />

        {/* Expressive Eye */}
        {mood === "happy" ? (
          <path
            d="M75.5 18.8C76.8 17.1 79.2 17.1 80.3 18.8"
            className="xn-eye-cut"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        ) : mood === "thinking" ? (
          <>
            <circle cx="78" cy="18.5" r="2" className="xn-gold" />
            <circle cx="78.5" cy="18.1" r="0.65" fill="#fff" />
          </>
        ) : (
          <g className="ai-pet-eyes-idle">
            <circle cx="78" cy="18.5" r="1.9" className="xn-eye-fill" />
            <circle cx="78.5" cy="18" r="0.6" fill="#172522" />
          </g>
        )}
      </g>

      {/* Right Forward Wing (5 sculpted upward feathers) */}
      <g className="ai-pet-wing-front">
        <path
          d="M84 59C93 52 99 39 97 24C92 33 88 43 82 52Z"
          className="xn-ink"
        />
        <path
          d="M84 56C94 50 101 40 102 30C96 37 90 45 83 52Z"
          className="xn-ink-soft"
        />
        <path
          d="M83 57C93 53 100 46 102 38C96 43 89 49 82 54Z"
          className="xn-ink"
        />
        <path
          d="M82 58C91 56 98 52 100 46C94 49 88 53 81 56Z"
          className="xn-ink-soft"
        />
        <path
          d="M94 31C92 40 88 48 84 54"
          className="xn-gold-stroke"
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.65"
        />
      </g>

      {/* Gold Star Sparkles when thinking or happy */}
      {(mood === "thinking" || mood === "happy") && (
        <g className="ai-pet-sparkles">
          <path d="M16 14L17.4 17.2L20.6 18.6L17.4 20L16 23.2L14.6 20L11.4 18.6L14.6 17.2Z" className="xn-gold" />
          <path d="M104 13L105.1 15.6L107.7 16.7L105.1 17.8L104 20.4L102.9 17.8L100.3 16.7L102.9 15.6Z" className="xn-gold" />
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
        title={loading ? "玄鸟正在推演…" : currentTip.bubble}
        aria-label="伴读玄鸟"
      >
        <XuanNiaoSvg mood={mood} />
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
    <div className="ai-pet-empty" aria-label="AI 伴读玄鸟">
      <div className="ai-pet-empty-avatar">
        <button
          type="button"
          className="ai-pet-stage"
          onClick={handlePoke}
          aria-label="轻触伴读玄鸟切换灵感"
          title="轻触玄鸟，换一句灵感"
        >
          <XuanNiaoSvg mood={mood} />
        </button>
        <button
          type="button"
          className="ai-pet-hide"
          onClick={() => setHidden(true)}
          aria-label="收起伴读玄鸟"
          title="切换为文字印章"
        >
          ×
        </button>
      </div>
      <div className="ai-pet-empty-bubble">
        {loading ? (
          <span>玄鸟正在核对盘面推演中…</span>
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
