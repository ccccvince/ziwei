import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "知微｜周易起卦与问卦",
  description: "使用三枚铜钱完成六爻起卦，查看本卦、动爻、变卦与分层解读。",
};

export default function ZhouyiLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
