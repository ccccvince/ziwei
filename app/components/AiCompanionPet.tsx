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
      viewBox="0 0 112 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Sweeping Tail Plumes (4 bold ShanHaiJing plumes on left) */}
      <g className="xn-tail">
        <path
          d="M42 63C31 66 22 61 20 51C24 56 31 59 41 58Z"
          className="xn-ink"
        />
        <path
          d="M43 59C30 57 24 44 26 30C29 41 34 50 44 54Z"
          className="xn-ink"
        />
        <path
          d="M46 56C35 50 32 35 35 23C37 35 40 46 48 52Z"
          className="xn-ink"
        />
        <path
          d="M50 54C41 45 40 31 44 21C45 32 47 43 52 50Z"
          className="xn-ink"
        />
        {/* Tail base body */}
        <path
          d="M38 61C43 54 53 53 60 59C54 65 44 66 38 61Z"
          className="xn-ink"
        />
      </g>

      {/* Left Grand Upswept Wing with carved feather blades */}
      <g className="ai-pet-wing-back">
        <path
          d="M62 55C54 44 50 31 51 16C55 23 58 31 63 39C65 45 66 51 62 55Z"
          className="xn-ink"
        />
        {/* Individual carved feather rays */}
        <path
          d="M52 24L60 32M50 31L59 38M49 38L58 43M50 45L59 48M53 51L61 52"
          className="xn-ink-stroke"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </g>

      {/* Poised Talons / Legs */}
      <g className="xn-legs">
        <path
          d="M61 63L55 71L66 80M66 80L61 83M66 80L72 82"
          className="xn-ink-stroke"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M66 64L70 76L66 80"
          className="xn-ink-stroke"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Body & S-Curved Neck */}
      <g className="ai-pet-head">
        {/* Flowing Body + S-Neck */}
        <path
          d="M56 61C63 66 74 63 77 54C79 47 74 41 69 36C65 32 64 25 69 21C71 19 74 19 76 21C74 24 72 28 74 33C79 39 85 47 82 58C78 68 64 71 55 64Z"
          className="xn-ink"
        />

        {/* Twin Crown Crest Ribbons (凤冠双翎) */}
        <path
          d="M68 18C63 13 58 12 54 9C59 10 64 11 70 16Z"
          className="xn-accent"
        />
        <path
          d="M71 17C67 11 63 9 60 6C65 8 69 10 73 16Z"
          className="xn-ink"
        />

        {/* Proud Head & Sharp Beak */}
        <ellipse cx="73.5" cy="20" rx="5.6" ry="4.5" className="xn-ink" />
        <path d="M78.5 18.5L88 21L78 22.8Z" className="xn-gold" />

        {/* Expressive Eye (carved out in paper/gold so it reads clearly) */}
        {mood === "happy" ? (
          <path
            d="M71.8 19.8C73 18.2 75.2 18.2 76.2 19.8"
            className="xn-eye-cut"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        ) : mood === "thinking" ? (
          <>
            <circle cx="74" cy="19.5" r="1.8" className="xn-gold" />
            <circle cx="74.4" cy="19.2" r="0.6" fill="#fff" />
          </>
        ) : (
          <g className="ai-pet-eyes-idle">
            <circle cx="74" cy="19.5" r="1.7" className="xn-eye-fill" />
            <circle cx="74.5" cy="19" r="0.55" fill="#172522" />
          </g>
        )}
      </g>

      {/* Right Forward Wing */}
      <g className="ai-pet-wing-front">
        <path
          d="M80 57C88 53 93 43 91 31C87 38 83 45 78 50Z"
          className="xn-ink"
        />
        <path
          d="M90 34L83 41M91 40L83 45M90 46L82 49M88 52L80 53"
          className="xn-ink-stroke"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>

      {/* Gold Star Sparkles when thinking or happy */}
      {(mood === "thinking" || mood === "happy") && (
        <g className="ai-pet-sparkles">
          <path d="M16 14L17.3 17L20.3 18.3L17.3 19.6L16 22.6L14.7 19.6L11.7 18.3L14.7 17Z" className="xn-gold" />
          <path d="M96 14L97 16.4L99.4 17.4L97 18.4L96 20.8L95 18.4L92.6 17.4L95 16.4Z" className="xn-gold" />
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
