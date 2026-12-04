import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "知微学堂 · 倪海厦天纪笔记与周易象数研学",
  description: "系统整理倪海厦《天纪》紫微斗数与八字核心心法、六十四卦图象详析与大格局字典。",
};

export default function AcademyLayout({ children }: { children: ReactNode }) {
  return children;
}
