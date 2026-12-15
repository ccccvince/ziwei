"use client";

import Link from "next/link";
import AccountPanel from "./AccountPanel";
import ThemeToggle from "./ThemeToggle";

export type SubpageRouteKey = "cases" | "academy" | "profile" | "vip" | "play" | "chemistry";

const DESKTOP_NAV_ITEMS: Array<{ key: string; href: string; label: string }> = [
  { key: "ziwei", href: "/", label: "紫微" },
  { key: "bazi", href: "/bazi", label: "八字" },
  { key: "zhouyi", href: "/zhouyi", label: "周易" },
  { key: "chemistry", href: "/chemistry", label: "合契" },
  { key: "cases", href: "/cases", label: "档案" },
  { key: "academy", href: "/academy", label: "学堂" },
  { key: "play", href: "/play", label: "雅趣" },
  { key: "vip", href: "/vip", label: "会员" },
];

export default function SubpageHeader({
  title,
  activeKey,
  useHeading = false,
}: {
  title: string;
  activeKey: SubpageRouteKey;
  useHeading?: boolean;
}) {
  return (
    <header className="app-page-header unified-sub-header">
      <div className="sub-header-left">
        <Link href="/" className="app-header-brand" aria-label="返回知微首页">
          <span className="seal small" aria-hidden="true">知</span>
          <span>知微</span>
        </Link>
        <span className="sub-header-sep" aria-hidden="true">/</span>
        {useHeading ? (
          <h1 className="sub-header-title">{title}</h1>
        ) : (
          <span className="sub-header-title">{title}</span>
        )}
      </div>

      <nav className="sub-header-nav" aria-label="全站导航">
        {DESKTOP_NAV_ITEMS.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className={`header-mode-link${activeKey === item.key ? " active" : ""}`}
            aria-current={activeKey === item.key ? "page" : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="sub-header-right">
        <ThemeToggle />
        <AccountPanel />
      </div>
    </header>
  );
}
