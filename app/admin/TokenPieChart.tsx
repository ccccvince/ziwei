"use client";

import { useMemo, useState } from "react";

export type TokenModelItem = {
  model: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  inputUsdPer1M?: number;
  outputUsdPer1M?: number;
  pricingSource?: "custom" | "builtin" | "fallback";
  inputCostUsd?: number;
  outputCostUsd?: number;
  totalCostUsd?: number;
};

export type TokenPieChartProps = {
  tokenModels?: TokenModelItem[];
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  totalCostUsd?: number;
};

type SliceData = {
  id: string;
  label: string;
  subLabel?: string;
  value: number;
  percentage: number;
  color: string;
  requests?: number;
  inputTokens?: number;
  outputTokens?: number;
  inputCostUsd?: number;
  outputCostUsd?: number;
  totalCostUsd?: number;
  inputUsdPer1M?: number;
  outputUsdPer1M?: number;
};

const PALETTE = [
  "#c04838", // 朱砂 (Cinnabar)
  "#2d6d63", // 松绿 (Pine Green)
  "#b8860b", // 泥金 (Dark Goldenrod)
  "#3a6073", // 靛青 (Indigo)
  "#7b4397", // 紫藤 (Wisteria Violet)
  "#d35400", // 赭石 (Ochre / Burnt Orange)
  "#16a085", // 铜绿 (Teal)
  "#5c6b73", // 玄墨 (Slate Gray)
];

function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}K`;
  return String(value);
}

function formatExactNumber(value: number): string {
  return value.toLocaleString("zh-CN");
}

function formatUsdValue(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "$0.00";
  if (value < 0.01) return `$${value.toFixed(4)}`;
  if (value < 1) return `$${value.toFixed(3)}`;
  return `$${value.toFixed(2)}`;
}

export function TokenPieChart({
  tokenModels = [],
  inputTokens = 0,
  outputTokens = 0,
  totalTokens = 0,
  totalCostUsd = 0,
}: TokenPieChartProps) {
  const [mode, setMode] = useState<"models" | "cost" | "io">("models");
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const modelSlices: SliceData[] = useMemo(() => {
    const models = [...tokenModels].filter((m) => m.totalTokens > 0);
    const sum = models.reduce((acc, m) => acc + m.totalTokens, 0);
    if (sum === 0) return [];
    return models.map((m, index) => ({
      id: m.model,
      label: m.model,
      value: m.totalTokens,
      percentage: (m.totalTokens / sum) * 100,
      color: PALETTE[index % PALETTE.length],
      requests: m.requests,
      inputTokens: m.inputTokens,
      outputTokens: m.outputTokens,
      totalCostUsd: m.totalCostUsd,
    }));
  }, [tokenModels]);

  const costSlices: SliceData[] = useMemo(() => {
    const models = [...tokenModels]
      .filter((m) => (m.totalCostUsd ?? 0) > 0)
      .sort((a, b) => (b.totalCostUsd ?? 0) - (a.totalCostUsd ?? 0));
    const sum = models.reduce((acc, m) => acc + (m.totalCostUsd ?? 0), 0);
    if (sum === 0) return [];
    return models.map((m, index) => ({
      id: m.model,
      label: m.model,
      value: m.totalCostUsd ?? 0,
      percentage: ((m.totalCostUsd ?? 0) / sum) * 100,
      color: PALETTE[index % PALETTE.length],
      requests: m.requests,
      inputCostUsd: m.inputCostUsd,
      outputCostUsd: m.outputCostUsd,
      totalCostUsd: m.totalCostUsd,
      inputUsdPer1M: m.inputUsdPer1M,
      outputUsdPer1M: m.outputUsdPer1M,
    }));
  }, [tokenModels]);

  const ioSlices: SliceData[] = useMemo(() => {
    const inTok = Math.max(0, inputTokens);
    const outTok = Math.max(0, outputTokens);
    const sum = inTok + outTok;
    if (sum === 0) return [];
    return [
      {
        id: "input",
        label: "提示词输入 (Prompt)",
        subLabel: "发送给模型的命盘、问题与知识库上下文",
        value: inTok,
        percentage: (inTok / sum) * 100,
        color: "#2d6d63", // 松绿
      },
      {
        id: "output",
        label: "回答生成 (Completion)",
        subLabel: "模型实际输出的分析解读文本",
        value: outTok,
        percentage: (outTok / sum) * 100,
        color: "#c04838", // 朱砂红
      },
    ];
  }, [inputTokens, outputTokens]);

  const activeSlices = mode === "models" ? modelSlices : mode === "cost" ? costSlices : ioSlices;
  const activeTotal = activeSlices.reduce((sum, s) => sum + s.value, 0);

  // Geometry
  const R = 70;
  const C = 2 * Math.PI * R;
  const strokeWidth = 24;
  const isSingle = activeSlices.length === 1;

  let accumulatedLength = 0;
  const renderedSlices = activeSlices.map((slice, index) => {
    const ratio = activeTotal > 0 ? slice.value / activeTotal : 0;
    const sliceLength = ratio * C;
    const gap = isSingle ? 0 : Math.min(2.5, sliceLength * 0.15);
    const drawnLength = Math.max(1, sliceLength - gap);
    const dashArray = `${drawnLength} ${C - drawnLength}`;
    const dashOffset = -accumulatedLength;
    accumulatedLength += sliceLength;

    const isHovered = hoveredIndex === index;
    const hasHover = hoveredIndex !== null;
    const opacity = hasHover ? (isHovered ? 1 : 0.4) : 0.95;
    const currentStroke = isHovered ? strokeWidth + 6 : strokeWidth;

    return {
      slice,
      index,
      dashArray,
      dashOffset,
      opacity,
      currentStroke,
      isHovered,
    };
  });

  const hoveredSlice = hoveredIndex !== null ? activeSlices[hoveredIndex] : null;

  return (
    <div className="token-pie-container">
      <div className="token-pie-header">
        <div className="token-pie-title-wrap">
          <h3>Token 消耗构成</h3>
          <span className="token-pie-subtitle">
            {mode === "models" ? "各模型占比" : mode === "cost" ? "各模型美元耗费占比" : "输入与输出比例"}
          </span>
        </div>
        <div className="token-pie-tabs" role="tablist" aria-label="统计维度">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "models"}
            className={mode === "models" ? "active" : ""}
            onClick={() => {
              setMode("models");
              setHoveredIndex(null);
            }}
          >
            按模型
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "cost"}
            className={mode === "cost" ? "active" : ""}
            onClick={() => {
              setMode("cost");
              setHoveredIndex(null);
            }}
          >
            按耗费 ($)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "io"}
            className={mode === "io" ? "active" : ""}
            onClick={() => {
              setMode("io");
              setHoveredIndex(null);
            }}
          >
            输入 / 输出
          </button>
        </div>
      </div>

      <div className="token-pie-body">
        <div className="token-pie-visual">
          <svg
            className="token-pie-svg"
            viewBox="0 0 200 200"
            width="180"
            height="180"
            aria-label="Token消耗饼状图"
          >
            {/* Background subtle orbit guide */}
            <circle
              cx="100"
              cy="100"
              r={R}
              fill="none"
              stroke="var(--line)"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.6"
            />

            {/* Slices or empty state */}
            {activeSlices.length === 0 ? (
              <circle
                cx="100"
                cy="100"
                r={R}
                fill="none"
                stroke="var(--line)"
                strokeWidth={strokeWidth}
                strokeDasharray="4 4"
                opacity="0.5"
              />
            ) : (
              <g transform="rotate(-90 100 100)">
                {renderedSlices.map(
                  ({ slice, index, dashArray, dashOffset, opacity, currentStroke }) => (
                    <circle
                      key={slice.id}
                      cx="100"
                      cy="100"
                      r={R}
                      fill="none"
                      stroke={slice.color}
                      strokeWidth={currentStroke}
                      strokeDasharray={dashArray}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="butt"
                      opacity={opacity}
                      className="token-pie-slice"
                      onMouseEnter={() => setHoveredIndex(index)}
                      onMouseLeave={() => setHoveredIndex(null)}
                      onClick={() =>
                        setHoveredIndex(hoveredIndex === index ? null : index)
                      }
                    />
                  ),
                )}
              </g>
            )}

            {/* Center interactive stats */}
            <g className="token-pie-center" pointerEvents="none">
              {hoveredSlice ? (
                <>
                  <text
                    x="100"
                    y="82"
                    textAnchor="middle"
                    className="token-pie-center-title"
                  >
                    {hoveredSlice.label.length > 13
                      ? `${hoveredSlice.label.slice(0, 12)}…`
                      : hoveredSlice.label}
                  </text>
                  <text
                    x="100"
                    y="107"
                    textAnchor="middle"
                    className="token-pie-center-value"
                    fill={hoveredSlice.color}
                  >
                    {mode === "cost" ? formatUsdValue(hoveredSlice.value) : formatTokens(hoveredSlice.value)}
                  </text>
                  <text
                    x="100"
                    y="126"
                    textAnchor="middle"
                    className="token-pie-center-sub"
                  >
                    {hoveredSlice.percentage.toFixed(1)}%
                  </text>
                </>
              ) : (
                <>
                  <text
                    x="100"
                    y="82"
                    textAnchor="middle"
                    className="token-pie-center-title"
                  >
                    {mode === "models" ? "模型消耗" : mode === "cost" ? "累计耗费" : "总吞吐"}
                  </text>
                  <text
                    x="100"
                    y="107"
                    textAnchor="middle"
                    className="token-pie-center-value"
                  >
                    {mode === "cost" ? formatUsdValue(activeTotal || totalCostUsd) : formatTokens(activeTotal || totalTokens)}
                  </text>
                  <text
                    x="100"
                    y="126"
                    textAnchor="middle"
                    className="token-pie-center-sub"
                  >
                    {mode === "cost" ? "USD" : "Tokens"}
                  </text>
                </>
              )}
            </g>
          </svg>
        </div>

        <div className="token-pie-legend">
          {activeSlices.length === 0 ? (
            <p className="admin-empty">暂无 AI Token 消耗记录，生成回答后将自动呈现构成分析。</p>
          ) : (
            activeSlices.map((slice, index) => {
              const isHovered = hoveredIndex === index;
              return (
                <div
                  key={slice.id}
                  className={`token-pie-legend-item ${isHovered ? "active" : ""}`}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onClick={() =>
                    setHoveredIndex(hoveredIndex === index ? null : index)
                  }
                >
                  <div className="token-pie-legend-head">
                    <span
                      className="token-pie-dot"
                      style={{ backgroundColor: slice.color }}
                    />
                    <strong title={slice.label}>{slice.label}</strong>
                    <span className="token-pie-pct">{slice.percentage.toFixed(1)}%</span>
                    <b className="token-pie-val">{mode === "cost" ? formatUsdValue(slice.value) : formatTokens(slice.value)}</b>
                  </div>
                  <div className="token-pie-legend-details">
                    {mode === "models" ? (
                      <small>
                        {slice.requests} 次调用 · 输入 {formatTokens(slice.inputTokens ?? 0)} / 输出 {formatTokens(slice.outputTokens ?? 0)}
                        {slice.totalCostUsd !== undefined ? ` · ${formatUsdValue(slice.totalCostUsd)} USD` : ` · 共 ${formatExactNumber(slice.value)} tokens`}
                      </small>
                    ) : mode === "cost" ? (
                      <small>
                        {slice.requests} 次调用 · 输入 {formatUsdValue(slice.inputCostUsd ?? 0)} / 输出 {formatUsdValue(slice.outputCostUsd ?? 0)} · 单价 ${slice.inputUsdPer1M ?? 0}/${slice.outputUsdPer1M ?? 0} /1M
                      </small>
                    ) : (
                      <small>{slice.subLabel} · {formatExactNumber(slice.value)} tokens</small>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
