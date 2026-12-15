import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "西方星盘 · 本命 / 行运 / 比较合盘｜知微",
  description: "知微本地隐私优先的高精度西方星盘工具：支持本命盘、双层行运盘与 90 天行运时间线、双人比较盘、五种宫位制、古典庙旺飞宫、高清 PNG 与 AI 问盘。",
};

export default function AstrologyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
