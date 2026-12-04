import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "分享命盘 · 知微",
  robots: { index: false, follow: false },
};

export default function ShareLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
