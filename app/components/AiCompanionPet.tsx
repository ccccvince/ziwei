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
      viewBox="0 0 84 78"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Subtle cloud / ground shadow */}
      <ellipse cx="42" cy="71" rx="18" ry="3.2" fill="#d3b27b" opacity="0.24" />

      {/* Slender legs */}
      <path d="M38 56L37 68M37 68L33 70M37 68L40 70" stroke="#d3b27b" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M47 56L48 68M48 68L45 70M48 68L51 70" stroke="#d3b27b" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />

      {/* Tail feathers */}
      <path d="M54 49C64 47 71 52 73 58C66 57 60 55 54 54Z" fill="#1e443d" />
      <path d="M55 46C65 42 73 45 75 51C68 51 61 50 55 50Z" fill="#2c5b53" />

      {/* Back Wing */}
      <path
        className="ai-pet-wing-back"
        d="M36 37C46 28 60 28 66 36C60 44 48 48 36 45Z"
        fill="#346c62"
      />

      {/* Body (宣纸白腹 + 黛青描边) */}
      <ellipse cx="43" cy="48" rx="16" ry="12" fill="#fcfaf4" stroke="#244a44" strokeWidth="1.6" />
      <path d="M31 44C36 38 50 38 56 44C52 36 38 35 31 44Z" fill="#7ab5a8" opacity="0.55" />

      {/* Front Wing */}
      <path
        className="ai-pet-wing-front"
        d="M37 41C47 34 61 36 65 44C57 51 45 53 36 49Z"
        fill="#2c5b53"
      />
      <path d="M42 44C49 41 56 42 60 45" stroke="#8cc3b7" strokeWidth="1.5" strokeLinecap="round" opacity="0.75" />

      {/* Neck & Head Group (can tilt in curious/thinking mood) */}
      <g className="ai-pet-head">
        {/* Graceful curved neck with ink outline */}
        <path
          d="M33 45C29 38 29 31 32 24"
          stroke="#244a44"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M33 45C29 38 29 31 32 24"
          stroke="#fcfaf4"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M35.5 43C33 37 33 32 34.5 26"
          stroke="#2c5b53"
          strokeWidth="2.6"
          strokeLinecap="round"
          opacity="0.35"
        />

        {/* Head */}
        <circle cx="33" cy="21" r="10.5" fill="#fcfaf4" stroke="#244a44" strokeWidth="1.6" />

        {/* Cinnabar Crown (丹顶) */}
        <ellipse cx="34" cy="12.2" rx="5.2" ry="2.8" fill="#a34738" />
        <path d="M29 14C32 11.5 37 11.5 39 14.5" stroke="#c85a48" strokeWidth="1.6" strokeLinecap="round" />

        {/* Cheek Blush */}
        <ellipse cx="30" cy="24.5" rx="2.6" ry="1.5" fill="#d46a5a" opacity={mood === "happy" ? "0.7" : "0.35"} />

        {/* Beak */}
        <path
          d={mood === "happy" ? "M23 21.5L12 22.8L23 24.8Z" : "M23 21L12.5 22.6L23 23.8Z"}
          fill="#d3b27b"
        />
        {mood === "happy" && (
          <path d="M22.5 23.2L16.5 23.3" stroke="#9e7a3d" strokeWidth="1" strokeLinecap="round" />
        )}

        {/* Expressive Eyes */}
        {mood === "happy" ? (
          <path d="M27.2 20.5C28.8 18.2 31.8 18.2 33.4 20.5" stroke="#1e443d" strokeWidth="2.1" strokeLinecap="round" />
        ) : mood === "thinking" ? (
          <>
            <circle cx="30.2" cy="20" r="2.7" fill="#1e443d" />
            <circle cx="30.2" cy="20" r="1.3" fill="#e6c47a" />
            <circle cx="30.8" cy="19.3" r="0.6" fill="#fff" />
            <path d="M27.4 16.5L32.8 17.4" stroke="#2c5b53" strokeWidth="1.3" strokeLinecap="round" />
          </>
        ) : mood === "curious" ? (
          <>
            <circle cx="30.2" cy="20.2" r="2.9" fill="#1e443d" />
            <circle cx="31" cy="19.3" r="1" fill="#fff" />
            <path d="M27.5 16.2C29.5 14.8 31.5 15 33 16.2" stroke="#2c5b53" strokeWidth="1.3" strokeLinecap="round" />
          </>
        ) : (
          <g className="ai-pet-eyes-idle">
            <circle cx="30.2" cy="20" r="2.6" fill="#1e443d" />
            <circle cx="31" cy="19.2" r="0.9" fill="#fff" />
          </g>
        )}
      </g>

      {/* Gold Star Sparkles when thinking or happy */}
      {(mood === "thinking" || mood === "happy") && (
        <g className="ai-pet-sparkles">
          <path d="M16 10L17.2 12.8L20 14L17.2 15.2L16 18L14.8 15.2L12 14L14.8 12.8Z" fill="#d3b27b" />
          <path d="M62 15L63 17.4L65.4 18.4L63 19.4L62 21.8L61 19.4L58.6 18.4L61 17.4Z" fill="#d3b27b" />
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
