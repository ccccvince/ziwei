import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "知微 · 会员中心",
  description: "知微紫微斗数、八字与周易 VIP 会员中心。解锁每日 100 次问盘、深度交叉推理、双人合盘与周易无限追问。",
};

export default function VipLayout({ children }: { children: ReactNode }) {
  return children;
}
