"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type MobileTab = "home" | "cases" | "academy" | "profile";

export default function MobileAppTabBar() {
  const pathname = usePathname();
  // Derive the active tab directly from the route to avoid a one-frame
  // mismatch and an unnecessary state update after every navigation.
  const activeTab: MobileTab = pathname.startsWith("/cases")
    ? "cases"
    : pathname.startsWith("/academy")
    ? "academy"
    : pathname.startsWith("/profile") || pathname.startsWith("/vip")
      ? "profile"
      : "home";

  return (
    <nav className="mobile-app-tabbar" aria-label="移动端应用导航">
      {/* Tab 1: 排盘首页 (罗盘/天元星辰) */}
      <Link
        href="/"
        className={`app-tab-item ${activeTab === "home" ? "active" : ""}`}
        aria-current={activeTab === "home" ? "page" : undefined}
      >
        <span className="tab-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
            <circle cx="12" cy="12" r="2.5" />
            <path d="m13.7 10.3-3.4 3.4" />
          </svg>
        </span>
        <span className="tab-label">排盘</span>
        {activeTab === "home" && <i className="tab-dot" />}
      </Link>

      <Link href="/cases" className={`app-tab-item ${activeTab === "cases" ? "active" : ""}`} aria-current={activeTab === "cases" ? "page" : undefined}>
        <span className="tab-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
            <path d="M8 12h8M8 16h5" />
          </svg>
        </span>
        <span className="tab-label">档案</span>
      </Link>

      {/* 学堂 */}
      <Link
        href="/academy"
        className={`app-tab-item ${activeTab === "academy" ? "active" : ""}`}
        aria-current={activeTab === "academy" ? "page" : undefined}
      >
        <span className="tab-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v15M3 4h4a5 5 0 0 1 5 2 5 5 0 0 1 5-2h4v15h-4a6 6 0 0 0-5 2 6 6 0 0 0-5-2H3Z" />
          </svg>
        </span>
        <span className="tab-label">学堂</span>
        {activeTab === "academy" && <i className="tab-dot" />}
      </Link>

      {/* Tab 3: 我的/个人中心 (朱砂印鉴) */}
      <Link
        href="/profile"
        className={`app-tab-item ${activeTab === "profile" ? "active" : ""}`}
        aria-current={activeTab === "profile" ? "page" : undefined}
      >
        <span className="tab-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="7" r="4" />
            <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
          </svg>
        </span>
        <span className="tab-label">我的</span>
        {activeTab === "profile" && <i className="tab-dot" />}
      </Link>
    </nav>
  );
}
