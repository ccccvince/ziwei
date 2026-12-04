import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "命盘档案 · 知微",
  description: "保存、查找与管理你的紫微和八字命盘。",
};

export default function CasesLayout({ children }: { children: ReactNode }) {
  return children;
}
