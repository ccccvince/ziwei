import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "相处化学反应卡｜知微 · 双人默契速测",
  description: "依据双方八字日主、五行互补与紫微命宫主星，免费生成趣味「相处化学反应卡」与分享海报，支持发链接邀请对方来合。",
};

export default function ChemistryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
