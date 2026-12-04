import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "知微｜四柱八字排盘与问盘",
  description: "查看四柱八字、五行结构与大运流年，并继续询问命局依据。",
};

export default function BaziLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
