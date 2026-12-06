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

function XuanNiaoArt({ mood, compact = false }: { mood: PetMood; compact?: boolean }) {
  return (
    <span
      className={`ai-pet-rig${compact ? " is-compact" : ""} is-${mood}`}
      aria-hidden="true"
    >
      <img
        src="/images/xuanniao-base.jpg"
        alt=""
        className="ai-pet-layer ai-pet-layer-base"
        draggable={false}
      />
      <img
        src="/images/xuanniao-wing.png"
        alt=""
        className="ai-pet-layer ai-pet-layer-wing"
        draggable={false}
      />
    </span>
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
        <XuanNiaoArt mood={mood} compact />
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
      <div className={`ai-pet-empty-avatar is-${mood}`}>
        <button
          type="button"
          className="ai-pet-stage"
          onClick={handlePoke}
          aria-label="轻触伴读玄鸟切换灵感"
          title="轻触玄鸟，换一句灵感"
        >
          <XuanNiaoArt mood={mood} />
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
