"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SubpageHeader from "../components/SubpageHeader";
import FeedbackPanel from "../components/FeedbackPanel";
import VipMark from "../components/VipMark";
import AppUpdateModal, { type VersionInfo } from "../components/AppUpdateModal";
import { getClientUpdatePlatform, getInstalledAppInfo } from "../../lib/client/app-update";

type UserProfile = {
  authenticated: boolean;
  user?: {
    username: string;
    id: string;
    vip?: boolean;
    vipLevel?: number;
    vipExpiresAt?: number | null;
    referralCode?: string;
  };
  savedCharts?: number;
  maxCharts?: number;
  quota?: {
    limit: number;
    used: number;
    remaining: number;
  };
  referralStats?: {
    inviteCount: number;
    rewardDaysEarned: number;
  };
};

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile>({ authenticated: false });
  const [notice, setNotice] = useState("");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [themeMode, setThemeMode] = useState<"light" | "dark">("light");

  useEffect(() => {
    const readTheme = () => {
      setThemeMode(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
    };
    readTheme();
    const onThemeChanged = (event: Event) => {
      const detail = (event as CustomEvent<"light" | "dark">).detail;
      if (detail === "light" || detail === "dark") setThemeMode(detail);
      else readTheme();
    };
    window.addEventListener("zhiwei:theme-changed", onThemeChanged);
    return () => window.removeEventListener("zhiwei:theme-changed", onThemeChanged);
  }, []);

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as UserProfile;
        if (active) setProfile(data);
      } catch {
        /* The account entry remains available when offline. */
      }
    }
    void refresh();
    window.addEventListener("zhiwei:auth-changed", refresh);
    window.addEventListener("zhiwei:auth-refresh", refresh);
    return () => {
      active = false;
      window.removeEventListener("zhiwei:auth-changed", refresh);
      window.removeEventListener("zhiwei:auth-refresh", refresh);
    };
  }, []);

  async function checkUpdate() {
    setCheckingUpdate(true);
    setNotice("");
    try {
      if (getClientUpdatePlatform() === "ios") {
        const installed = await getInstalledAppInfo();
        setNotice(`${installed ? `当前 iOS 版本 ${installed.versionName}。` : "当前设备为 iPhone 或 iPad。"}网页功能随服务更新，iOS 安装包不能使用 APK。目前尚未配置 TestFlight 或 App Store 发布渠道。`);
        return;
      }
      const response = await fetch("/api/app/version", { cache: "no-store" });
      if (!response.ok) throw new Error("暂时无法检查更新，请稍后重试。");
      const data = (await response.json()) as VersionInfo;
      setVersionInfo(data);
      setUpdateOpen(true);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "暂时无法检查更新，请稍后重试。");
    } finally {
      setCheckingUpdate(false);
    }
  }

  async function copyInvite() {
    const code = profile.user?.referralCode;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?ref=${encodeURIComponent(code)}`);
      setNotice("邀请链接已复制");
    } catch {
      setNotice("复制失败，请检查剪贴板权限。");
    }
  }

  const user = profile.authenticated ? profile.user : undefined;
  const isVip = Boolean(user?.vip);
  const isLifetime = Boolean(isVip && (!user?.vipExpiresAt || user.vipLevel === 2));
  const maxCharts = profile.maxCharts ?? (isVip ? 50 : 10);
  const expiresText = user?.vipExpiresAt
    ? `至 ${new Date(user.vipExpiresAt * 1000).toLocaleDateString("zh-CN")}`
    : "永久有效";

  return (
    <main className="app-shell profile-shell">
      <SubpageHeader title="我的" activeKey="profile" useHeading />

      <div className="profile-container app-profile-container">
        <button
          type="button"
          className="app-user-card"
          onClick={() => window.dispatchEvent(new CustomEvent("zhiwei:open-account"))}
        >
          <span className={`app-user-avatar${isVip ? " is-vip" : ""}`} aria-hidden="true">
            {user?.username.slice(0, 1) || "微"}
          </span>
          <span className="app-user-details">
            <strong>
              {user?.username || "登录知微"}
              {isVip && <VipMark />}
            </strong>
            <small>{user ? "账号安全、数据导出与多端同步" : "保存命盘，随时继续上次的对话"}</small>
          </span>
          <span className="archive-chevron" aria-hidden="true">›</span>
        </button>

        {/* Upgraded Oriental Membership Status Card */}
        <section className={`profile-vip-card${isVip ? " is-vip" : ""}`} aria-label="知微会员状态">
          <div
            className="profile-vip-main"
            role="button"
            tabIndex={0}
            onClick={() => window.dispatchEvent(new CustomEvent("zhiwei:open-vip"))}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                window.dispatchEvent(new CustomEvent("zhiwei:open-vip"));
              }
            }}
          >
            <div className="profile-vip-head">
              <div className="profile-vip-title-row">
                <span className="profile-vip-seal" aria-hidden="true">{isVip ? "尊" : "微"}</span>
                <div>
                  <strong>{isVip ? (isLifetime ? "知微永久会员" : "知微月度会员") : "知微会员"}</strong>
                  <span className="profile-vip-sub">
                    {isVip ? expiresText : "月度 ¥6.9 · 永久买断 ¥66"}
                  </span>
                </div>
              </div>
              <span className="profile-vip-action">{isVip ? "权益与续期 ›" : "了解与开通 ›"}</span>
            </div>

            {user ? (
              <div className="profile-vip-stats">
                <div>
                  <span>{isVip ? "今日问盘" : "免费问盘"}</span>
                  <strong>{profile.quota ? `${profile.quota.remaining} / ${profile.quota.limit}` : isVip ? "100" : "4"}</strong>
                </div>
                <div>
                  <span>云端档案</span>
                  <strong>{profile.savedCharts ?? 0} / {maxCharts}</strong>
                </div>
                <div>
                  <span>合盘与深推</span>
                  <strong>{isVip ? "已解锁" : "会员专享"}</strong>
                </div>
              </div>
            ) : (
              <p className="profile-vip-desc">
                解锁每日 100 次盘面解读、深度交叉推理、紫微与八字双人合盘及 50 份命盘云同步。
              </p>
            )}
          </div>

          <div className="profile-vip-foot">
            <span>{isVip ? "会员权益全端自动同步" : "支持支付宝秒级开通与卡密核销"}</span>
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  window.dispatchEvent(
                    new CustomEvent("zhiwei:open-account", {
                      detail: { notice: "请先登录知微账号后再使用卡密兑换。" },
                    }),
                  );
                } else {
                  window.dispatchEvent(new CustomEvent("zhiwei:open-vip-redeem"));
                }
              }}
            >
              卡密兑换 ›
            </button>
          </div>
        </section>

        <Link href="/cases" className="app-saved-shortcut">
          <span>
            <strong>我的档案</strong>
            <small>紫微、八字与周易记录</small>
          </span>
          <span className="app-shortcut-count">
            {profile.savedCharts ?? 0} <i aria-hidden="true">›</i>
          </span>
        </Link>

        <Link href="/cases?tab=timeline" className="app-saved-shortcut">
          <span>
            <strong>专属人生时间轴手账</strong>
            <small>流年拐点、起卦应验与事后复盘</small>
          </span>
          <span className="app-shortcut-count">
            打开 <i aria-hidden="true">›</i>
          </span>
        </Link>

        <section className="app-profile-section">
          <h2>常用工具</h2>
          <div className="app-tool-grid">
            <Link href="/"><span aria-hidden="true">紫</span><strong>紫微</strong></Link>
            <Link href="/bazi"><span aria-hidden="true">八</span><strong>八字</strong></Link>
            <Link href="/zhouyi"><span aria-hidden="true">易</span><strong>周易</strong></Link>
            <Link href="/astrology"><span aria-hidden="true">星</span><strong>星盘</strong></Link>
            <Link href="/chemistry"><span aria-hidden="true">契</span><strong>双人关系</strong></Link>
          </div>
        </section>

        <section className="app-profile-section">
          <h2>帮助与设置</h2>
          <div className="app-settings-list">
            <Link href="/vip"><span>会员中心 · 权益对比与开通</span><i aria-hidden="true">›</i></Link>
            <Link href="/academy"><span>学堂与使用指南</span><i aria-hidden="true">›</i></Link>
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("zhiwei:open-feedback"))}>
              <span>意见反馈</span>
              <small>提交建议或问题 ›</small>
            </button>
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("zhiwei:toggle-theme"))}>
              <span>外观</span>
              <small>{themeMode === "dark" ? "玄墨夜览 ›" : "素宣日间 ›"}</small>
            </button>
            <button type="button" onClick={checkUpdate} disabled={checkingUpdate}>
              <span>应用更新</span>
              <small>{checkingUpdate ? "检查中…" : "查看最新版本 ›"}</small>
            </button>
          </div>
          <div className="app-hidden-triggers" aria-hidden="true"><FeedbackPanel /></div>
        </section>

        {user?.referralCode && (
          <section className="app-invite-card">
            <div>
              <strong>好友同修 · 各赠 3 天会员</strong>
              <p>
                邀请码 <code>{user.referralCode}</code>
                {profile.referralStats && profile.referralStats.inviteCount > 0
                  ? ` · 已邀 ${profile.referralStats.inviteCount} 人（赠 ${profile.referralStats.rewardDaysEarned} 天）`
                  : ""}
              </p>
            </div>
            <button type="button" onClick={copyInvite}>复制链接</button>
          </section>
        )}
        {notice && <p className="app-inline-notice" role="status">{notice}</p>}
        <p className="app-profile-footer">知微 · 紫微 / 八字 / 周易</p>
      </div>
      <AppUpdateModal open={updateOpen} versionInfo={versionInfo} onClose={() => setUpdateOpen(false)} />
    </main>
  );
}
