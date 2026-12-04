import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "我的 · 知微",
  description: "管理知微账号、命盘档案、会员与应用设置。",
};

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return children;
}
