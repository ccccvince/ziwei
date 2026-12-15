import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "二十七星宿关系 · 相处化学反应卡｜知微",
  description: "依唐代《宿曜经》二十七星宿精准测算安坏、荣亲、危成、友衰、业胎、命之星与近中远距离，结合八字五行生成相处化学反应卡与分享海报。",
};

export default function ChemistryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
