"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import AccountPanel from "./AccountPanel";
import AnnouncementPanel from "./AnnouncementPanel";
import FeedbackPanel from "./FeedbackPanel";
import ThemeToggle from "./ThemeToggle";
import VipFeatureStrip from "./VipFeatureStrip";

export type PortalRouteKey =
  | "ziwei"
  | "bazi"
  | "zhouyi"
  | "astrology"
  | "cases"
  | "chemistry"
  | "academy"
  | "play"
  | "vip"
  | "profile";

type SitePortalHeaderProps = {
  activeKey: PortalRouteKey;
  pageTitle?: string;
  useHeading?: boolean;
  className?: string;
  showLandingTrigger?: boolean;
  onOpenLanding?: () => void;
  synastryActive?: boolean;
  synastryControlsId?: string;
  synastryTitle?: string;
  onSynastryClick?: () => void;
};

export default function SitePortalHeader({
  activeKey,
  pageTitle,
  useHeading = false,
  className = "",
  showLandingTrigger = false,
  onOpenLanding,
  synastryActive = false,
  synastryControlsId,
  synastryTitle = "双人合盘（VIP 专享）",
  onSynastryClick,
}: SitePortalHeaderProps) {
  const navInnerRef = useRef<HTMLDivElement | null>(null);
  const showBreadcrumb = Boolean(pageTitle && activeKey !== "ziwei");

  useEffect(() => {
    const container = navInnerRef.current;
    if (!container || window.innerWidth >= 900) return;
    const active = container.querySelector<HTMLElement>(".portal-nav-item.active, .header-synastry-button.active");
    if (active) {
      active.scrollIntoView({ inline: "center", block: "nearest" });
    }
  }, [activeKey, synastryActive]);

  return (
    <header className={`portal-header${className ? ` ${className}` : ""}`}>
      {/* Tier 1: Top Dark-Ink Utility Ribbon */}
      <div className="portal-utility-bar">
        <div className="portal-inner portal-utility-inner">
          <div className="portal-utility-left">
            <Link href="/" className="portal-mobile-brand" aria-label="返回知微首页">
              <span className="seal small" aria-hidden="true">知</span>
              <strong>知微</strong>
            </Link>
          </div>

          <div className="portal-utility-right">
            <VipFeatureStrip />
            <div className="portal-utility-tools">
              <ThemeToggle />
              {showLandingTrigger && onOpenLanding && (
                <button
                  type="button"
                  className="landing-trigger"
                  onClick={onOpenLanding}
                  aria-label="了解知微"
                  title="了解知微"
                >
                  <span aria-hidden="true">卷</span>
                </button>
              )}
              <AnnouncementPanel />
              <FeedbackPanel />
              <AccountPanel />
            </div>
          </div>
        </div>
      </div>

      {/* Tier 2: Warm Parchment Brand Masthead (Desktop) */}
      <div className="portal-masthead">
        <div className="portal-inner portal-masthead-inner">
          <Link href="/" className="portal-brand" aria-label="知微首页">
            <span className="seal" aria-hidden="true">知</span>
            <span className="portal-brand-text">
              <strong>知微</strong>
              <small>
                <span>紫微斗数 · 四柱八字 · 周易起卦</span>
                <i aria-hidden="true">|</i>
                <span>见微知著 · 以古法观今事</span>
              </small>
            </span>
          </Link>

          <div className="portal-quick-links" aria-label="特色玩法快捷入口">
            <Link
              href="/chemistry"
              className={activeKey === "chemistry" ? "active" : ""}
            >
              双人关系
            </Link>
            <Link
              href="/cases?tab=timeline"
              className={activeKey === "cases" ? "active" : ""}
            >
              人生时间轴手账
            </Link>
            <Link
              href="/play"
              className={activeKey === "play" ? "active" : ""}
            >
              雅趣 · 五行合和
            </Link>
          </div>
        </div>
      </div>

      {/* Tier 3: Full-Width Song Jade Primary Navigation Bar */}
      <nav className="portal-nav-bar" aria-label="命理工具与全站导航">
        <div className="portal-inner portal-nav-inner" ref={navInnerRef}>
          <Link
            href="/"
            className={`portal-nav-item${activeKey === "ziwei" && !synastryActive ? " active" : ""}`}
            aria-current={activeKey === "ziwei" && !synastryActive ? "page" : undefined}
          >
            紫微斗数
          </Link>

          <Link
            href="/bazi"
            className={`portal-nav-item${activeKey === "bazi" && !synastryActive ? " active" : ""}`}
            aria-current={activeKey === "bazi" && !synastryActive ? "page" : undefined}
          >
            四柱八字
          </Link>

          <Link
            href="/zhouyi"
            className={`portal-nav-item${activeKey === "zhouyi" ? " active" : ""}`}
            aria-current={activeKey === "zhouyi" ? "page" : undefined}
          >
            周易起卦
          </Link>

          <Link
            href="/astrology"
            className={`portal-nav-item${activeKey === "astrology" ? " active" : ""}`}
            aria-current={activeKey === "astrology" ? "page" : undefined}
          >
            西方星盘
          </Link>

          {onSynastryClick ? (
            <button
              type="button"
              className={`header-synastry-button${synastryActive ? " active" : ""}`}
              onClick={onSynastryClick}
              aria-expanded={synastryActive}
              aria-controls={synastryControlsId}
              title={synastryTitle}
            >
              合盘
            </button>
          ) : (
            <Link
              href="/?synastry=1#synastry"
              className="portal-nav-item header-synastry-button"
              title={synastryTitle}
            >
              合盘
            </Link>
          )}

          <div className={`portal-nav-dropdown${activeKey === "cases" ? " active" : ""}`}>
            <Link
              href="/cases"
              className={`portal-nav-item${activeKey === "cases" ? " active" : ""}`}
              aria-current={activeKey === "cases" ? "page" : undefined}
            >
              档案
            </Link>
            <div className="portal-dropdown-menu" role="menu" aria-label="档案与手账">
              <Link href="/cases" role="menuitem">
                <strong>我的命盘档案</strong>
                <small>紫微、八字、合盘与周易记录</small>
              </Link>
              <Link href="/cases?tab=timeline" role="menuitem">
                <strong>专属人生时间轴手账</strong>
                <small>AI 问盘汇总、流年拐点与应验复盘</small>
              </Link>
            </div>
          </div>

          <Link
            href="/chemistry"
            className={`portal-nav-item${activeKey === "chemistry" ? " active" : ""}`}
            aria-current={activeKey === "chemistry" ? "page" : undefined}
          >
            合契
          </Link>

          <Link
            href="/academy"
            className={`portal-nav-item${activeKey === "academy" ? " active" : ""}`}
            aria-current={activeKey === "academy" ? "page" : undefined}
          >
            学堂
          </Link>

          <Link
            href="/play"
            className={`portal-nav-item${activeKey === "play" ? " active" : ""}`}
            aria-current={activeKey === "play" ? "page" : undefined}
          >
            雅趣
          </Link>

          <Link
            href="/vip"
            className={`portal-nav-item${activeKey === "vip" ? " active" : ""}`}
            aria-current={activeKey === "vip" ? "page" : undefined}
          >
            会员
          </Link>
        </div>
      </nav>

      {/* Tier 4: Slim Subpage Breadcrumb */}
      {showBreadcrumb && (
        <div className="portal-breadcrumb-bar" aria-label="当前位置">
          <div className="portal-inner portal-breadcrumb-inner">
            <Link href="/">首页</Link>
            <span aria-hidden="true">›</span>
            {useHeading ? (
              <h1 className="portal-breadcrumb-current">{pageTitle}</h1>
            ) : (
              <span className="portal-breadcrumb-current">{pageTitle}</span>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
