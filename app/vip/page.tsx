"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ThemeToggle from "../components/ThemeToggle";
import AccountPanel from "../components/AccountPanel";
import MobileAppTabBar from "../components/MobileAppTabBar";
import { AlipayPaymentModal } from "../components/AlipayPaymentModal";
import { VipCardRedeemModal } from "../components/VipCardRedeemModal";
import {
  DEFAULT_VIP_CONFIG,
  formatDailyCostYuan,
  formatPriceYuan,
  notifyAuthUpdated,
  triggerVipCelebration,
  type VipPlanType,
  type VipPublicConfig,
} from "../../lib/vip-plans";

type UserProfile = {
  authenticated: boolean;
  username?: string;
  id?: string;
  email?: string | null;
  vip?: boolean;
  vipLevel?: number;
  vipExpiresAt?: number | null;
  referralCode?: string | null;
  savedCharts?: number;
  maxCharts?: number;
  quota?: {
    isAccount: boolean;
    isVip: boolean;
    limit: number;
    used: number;
    remaining: number;
  };
  referralStats?: {
    inviteCount: number;
    rewardDaysEarned: number;
  };
};

type MobileTierKey = "guest" | "free" | "vip";

const MATRIX_ROWS = [
  { label: "AI 问盘", guest: "30 次体验", free: "10 次/天", vip: "100 次/天" },
  { label: "深度解读", guest: "—", free: "—", vip: "✓ 专用深度模型" },
  { label: "双人合盘", guest: "—", free: "—", vip: "✓ 无限次" },
  { label: "周易追问", guest: "限 1 次", free: "限 1 次", vip: "✓ 无限轮" },
  { label: "命盘存档", guest: "5 份", free: "10 份", vip: "50 份" },
  { label: "专属金印", guest: "—", free: "—", vip: "✓ 专属标识" },
] as const;

const MOBILE_TIERS: Record<MobileTierKey, Array<[string, string]>> = {
  guest: [
    ["AI 问盘", "30 次体验"],
    ["深度解读", "—"],
    ["双人合盘", "—"],
    ["周易追问", "限 1 次"],
    ["命盘存档", "5 份"],
    ["专属金印", "—"],
  ],
  free: [
    ["AI 问盘", "10 次/天"],
    ["深度解读", "—"],
    ["双人合盘", "—"],
    ["周易追问", "限 1 次"],
    ["命盘存档", "10 份"],
    ["专属金印", "—"],
  ],
  vip: [
    ["AI 问盘", "100 次/天"],
    ["深度解读", "✓ 专用模型"],
    ["双人合盘", "✓ 无限次"],
    ["周易追问", "✓ 无限轮"],
    ["命盘存档", "50 份"],
    ["专属金印", "✓ 专属标识"],
  ],
};

const PRIVILEGES = [
  { icon: "⚡", badge: "10→100", title: "每日 100 次问盘", desc: "紫微八字周易通用" },
  { icon: "🧠", badge: "VIP", title: "专用深度解读", desc: "独立深度模型交叉核对" },
  { icon: "💞", badge: "VIP", title: "双人合盘分析", desc: "紫微与八字双盘比对" },
  { icon: "🪙", badge: "1→无限", title: "周易无限追问", desc: "动爻变卦连续多轮深挖" },
  { icon: "🗂", badge: "10→50", title: "50 份云端保存", desc: "命盘与问答跨端同步" },
  { icon: "🖋", badge: "尊享", title: "专属金印水印", desc: "分享页与导出专属落款" },
] as const;

const FAQS = [
  {
    q: "付款后多久生效？",
    a: "支付宝扫码后通常 1–5 秒自动生效；如遇延迟，刷新页面或凭订单号通过反馈联系管理员补发。",
  },
  {
    q: "到期后已保存的命盘会丢失吗？",
    a: "不会。所有命盘与对话记录均永久保留在云端。",
  },
  {
    q: "各档位额度分别是多少？",
    a: "游客共 30 次体验（5 份命盘）；普通账号每日 10 次（10 份命盘）；VIP 每日 100 次（50 份命盘，含深度模型、合盘与周易无限追问）。",
  },
  {
    q: "永久 VIP 包含后续更新吗？",
    a: "包含。一次买断即可免费使用后续新增流派与模型升级。",
  },
] as const;

export default function VipPage() {
  const [profile, setProfile] = useState<UserProfile>({ authenticated: false });
  const [vipConfig, setVipConfig] = useState<VipPublicConfig>(DEFAULT_VIP_CONFIG);
  const [selectedPlan, setSelectedPlan] = useState<VipPlanType>("lifetime");
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [giftPlansOpen, setGiftPlansOpen] = useState(false);
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [mobileTier, setMobileTier] = useState<MobileTierKey>("vip");
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [quickCode, setQuickCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemNotice, setRedeemNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadUserData = useCallback(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {
        authenticated?: boolean;
        user?: {
          id?: string;
          username?: string;
          email?: string | null;
          vip?: boolean;
          vipLevel?: number;
          vipExpiresAt?: number | null;
          referralCode?: string | null;
        } | null;
        savedCharts?: number;
        maxCharts?: number;
        quota?: UserProfile["quota"];
        referralStats?: UserProfile["referralStats"];
      } | null) => {
        if (!data || typeof data !== "object") return;
        const authed = Boolean(data.authenticated && data.user);
        setProfile({
          authenticated: authed,
          username: authed ? data.user?.username || "知微学友" : "未登录访客",
          id: data.user?.id ? data.user.id.slice(0, 8) : undefined,
          email: data.user?.email ?? null,
          vip: Boolean(authed && data.user?.vip),
          vipLevel: data.user?.vipLevel,
          vipExpiresAt: data.user?.vipExpiresAt ?? null,
          referralCode: authed ? data.user?.referralCode || null : null,
          savedCharts: typeof data.savedCharts === "number" ? data.savedCharts : 0,
          maxCharts: typeof data.maxCharts === "number" ? data.maxCharts : authed ? 10 : 5,
          quota: data.quota,
          referralStats: data.referralStats,
        });
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadUserData();
    fetch("/api/vip/config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ({ ok?: boolean } & Partial<VipPublicConfig>) | null) => {
        if (!data?.ok) return;
        setVipConfig({
          monthBuyUrl: data.monthBuyUrl || "",
          lifetimeBuyUrl: data.lifetimeBuyUrl || "",
          customNote: data.customNote || "",
          payEnabled: data.payEnabled !== false,
          monthPriceCents:
            typeof data.monthPriceCents === "number" && data.monthPriceCents > 0
              ? data.monthPriceCents
              : DEFAULT_VIP_CONFIG.monthPriceCents,
          lifetimePriceCents:
            typeof data.lifetimePriceCents === "number" && data.lifetimePriceCents > 0
              ? data.lifetimePriceCents
              : DEFAULT_VIP_CONFIG.lifetimePriceCents,
        });
      })
      .catch(() => undefined);

    window.addEventListener("zhiwei:auth-changed", loadUserData);
    window.addEventListener("zhiwei:auth-refresh", loadUserData);
    return () => {
      window.removeEventListener("zhiwei:auth-changed", loadUserData);
      window.removeEventListener("zhiwei:auth-refresh", loadUserData);
    };
  }, [loadUserData]);

  function openAccountModal(notice?: string) {
    window.dispatchEvent(
      new CustomEvent("zhiwei:open-account", notice ? { detail: { notice } } : undefined),
    );
  }

  function handleOpenPay(plan: VipPlanType) {
    setSelectedPlan(plan);
    if (!profile.authenticated) {
      openAccountModal("请先登录或注册账号，开通后会员权益将直接绑定至该账号。");
      return;
    }
    setPayModalOpen(true);
  }

  function copyInviteLink() {
    if (!profile.authenticated || !profile.referralCode) {
      openAccountModal("请先登录账号获取专属邀请码。");
      return;
    }
    const shareUrl = `${window.location.origin}/?ref=${encodeURIComponent(profile.referralCode)}`;
    const text = `知微命理：紫微斗数、八字与周易研习。使用我的邀请码 ${profile.referralCode} 注册，双方各获 3 天 VIP 体验：${shareUrl}`;
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopiedInvite(true);
        window.setTimeout(() => setCopiedInvite(false), 2000);
      })
      .catch(() => undefined);
  }

  async function handleQuickRedeem() {
    const trimmed = quickCode.trim();
    if (!trimmed) {
      setRedeemNotice({ type: "error", text: "请输入卡密" });
      return;
    }
    if (!profile.authenticated) {
      setRedeemNotice({ type: "error", text: "请先登录账号后再激活卡密" });
      openAccountModal("请先登录知微账号后再使用卡密兑换。");
      return;
    }
    if (redeeming) return;

    setRedeeming(true);
    setRedeemNotice(null);
    try {
      const res = await fetch("/api/vip/redeem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cardCode: trimmed }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        cardType?: "month" | "lifetime" | "custom";
        vipLevel?: number;
        durationDays?: number;
        vipExpiresAt?: number | null;
        message?: string;
        error?: string;
      };

      if (res.status === 401) {
        setRedeemNotice({ type: "error", text: "请先登录账号后再激活卡密" });
        openAccountModal("请先登录知微账号后再使用卡密兑换。");
        return;
      }

      if (!res.ok) {
        setRedeemNotice({ type: "error", text: data.error || "兑换失败，请核对卡密" });
        return;
      }

      const isLifetimeCard = data.cardType === "lifetime" || data.vipLevel === 2;
      const expiresText = isLifetimeCard
        ? "永久有效"
        : data.vipExpiresAt
          ? new Date(data.vipExpiresAt * 1000).toLocaleDateString("zh-CN")
          : `${data.durationDays || 30} 天有效`;

      setRedeemNotice({ type: "success", text: data.message || "✓ 兑换成功，VIP 已生效" });
      setQuickCode("");
      notifyAuthUpdated();
      triggerVipCelebration({
        planTitle: isLifetimeCard ? "知微永久会员" : "知微 VIP 会员",
        vipLevel: data.vipLevel ?? (isLifetimeCard ? 2 : 1),
        expiresText,
      });
    } catch {
      setRedeemNotice({ type: "error", text: "网络异常，请稍后重试" });
    } finally {
      setRedeeming(false);
    }
  }

  const isAuthed = profile.authenticated;
  const isVip = Boolean(isAuthed && profile.vip);
  const isLifetime = Boolean(isVip && (profile.vipLevel === 2 || !profile.vipExpiresAt));
  const expiryDateText =
    isVip && !isLifetime && profile.vipExpiresAt
      ? new Date(profile.vipExpiresAt * 1000).toLocaleDateString("zh-CN")
      : null;

  const aiLimit = profile.quota?.limit ?? (isVip ? 100 : isAuthed ? 10 : 30);
  const aiUsed = profile.quota?.used ?? 0;
  const aiRemaining = profile.quota?.remaining ?? Math.max(0, aiLimit - aiUsed);
  const aiPercent = aiLimit > 0 ? Math.min(100, Math.round((aiUsed / aiLimit) * 100)) : 0;

  const chartUsed = profile.savedCharts ?? 0;
  const chartLimit = profile.maxCharts ?? (isVip ? 50 : isAuthed ? 10 : 5);
  const chartPercent = chartLimit > 0 ? Math.min(100, Math.round((chartUsed / chartLimit) * 100)) : 0;

  const monthYuan = formatPriceYuan(vipConfig.monthPriceCents);
  const lifetimeYuan = formatPriceYuan(vipConfig.lifetimePriceCents);
  const dailyCostYuan = formatDailyCostYuan(vipConfig.monthPriceCents, 30);
  const breakEvenMonths = ((vipConfig.lifetimePriceCents || 6600) / Math.max(1, vipConfig.monthPriceCents || 690)).toFixed(1);

  const heroSubtext = !isAuthed
    ? `体验期 ${aiLimit} 次 AI 问答 · ${chartLimit} 份本机命盘`
    : isLifetime
      ? "终身有效 · 全功能已解锁"
      : isVip
        ? expiryDateText
          ? `有效期至 ${expiryDateText}`
          : "VIP 权益生效中"
        : "升级 VIP 解锁每日 100 次问盘与合盘";

  const showPlans = !isLifetime || giftPlansOpen;
  const pricingHeading = isLifetime ? "会员状态" : isVip ? "续费或升级永久" : "开通会员";

  return (
    <main className="app-shell zw-vip-shell">
      <header className="zw-vip-header">
        <div className="zw-vip-header-left">
          <Link href="/" className="zw-vip-brand-logo" aria-label="返回首页">
            <span className="seal small">知</span>
          </Link>
          <span className="zw-vip-page-title">知微 · 会员中心</span>
        </div>
        <div className="zw-vip-header-right">
          <ThemeToggle />
          <AccountPanel />
        </div>
      </header>

      <div className="zw-vip-main">
        {/* 1. Hero 身份与双配额卡 */}
        <section className={`zw-vip-card zw-vip-hero-card ${isLifetime ? "is-lifetime" : isVip ? "is-vip" : ""}`}>
          <div className="zw-vip-hero-top">
            <div className="zw-vip-hero-identity">
              <div className="zw-vip-hero-avatar">
                <span>知</span>
              </div>
              <div className="zw-vip-hero-meta">
                <div className="zw-vip-hero-name-row">
                  <span className="zw-vip-hero-name">{profile.username || "未登录访客"}</span>
                  <span className={`zw-vip-status-pill ${isLifetime ? "lifetime" : isVip ? "vip" : isAuthed ? "free" : "guest"}`}>
                    {isLifetime ? "👑 永久 VIP" : isVip ? "👑 月卡 VIP" : isAuthed ? "普通账号" : "游客"}
                  </span>
                </div>
                <p className="zw-vip-hero-sub">{heroSubtext}</p>
              </div>
            </div>

            <button
              type="button"
              className="zw-vip-hero-redeem-btn"
              onClick={() => setCardModalOpen(true)}
            >
              🎫 兑换卡密
            </button>
          </div>

          <div className="zw-vip-quota-grid">
            <div className="zw-vip-quota-pod">
              <div className="zw-vip-quota-row">
                <span className="zw-vip-quota-label">
                  {isVip ? "今日 VIP 问盘" : isAuthed ? "今日 AI 问盘" : "体验 AI 问答"}
                </span>
                <span className="zw-vip-quota-nums">
                  剩 <strong className="accent">{aiRemaining}</strong> / {aiLimit} 次
                </span>
              </div>
              <div className="zw-vip-quota-track">
                <div
                  className={`zw-vip-quota-fill ${isVip ? "vip" : "standard"}`}
                  style={{ width: `${aiPercent}%` }}
                />
              </div>
            </div>

            <div className="zw-vip-quota-pod">
              <div className="zw-vip-quota-row">
                <span className="zw-vip-quota-label">{isAuthed ? "云端命盘" : "本机命盘"}</span>
                <span className="zw-vip-quota-nums">
                  <strong className="green">{chartUsed}</strong> / {chartLimit} 份
                </span>
              </div>
              <div className="zw-vip-quota-track">
                <div
                  className="zw-vip-quota-fill green"
                  style={{ width: `${chartPercent}%` }}
                />
              </div>
            </div>
          </div>

          {!isAuthed && (
            <div className="zw-vip-guest-callout">
              <span>登录后享每日 10 次问盘与云端同步</span>
              <button type="button" onClick={() => openAccountModal()}>
                登录 / 注册
              </button>
            </div>
          )}
        </section>

        {/* 2. 开通方案 */}
        <section className="zw-vip-section">
          <div className="zw-vip-section-head">
            <h2 className="zw-vip-section-title">{pricingHeading}</h2>
            <span className="zw-vip-section-hint">
              {vipConfig.payEnabled ? "支付宝秒级到账 · 多端同步" : "在线支付维护中 · 可用卡密激活"}
            </span>
          </div>

          {isLifetime && (
            <div className="zw-vip-card zw-vip-lifetime-banner">
              <div>
                <div className="zw-vip-lifetime-banner-title">👑 您已尊享永久 VIP 全套特权</div>
                <p className="zw-vip-lifetime-banner-sub">全功能终身有效，无需重复购买</p>
              </div>
              <button
                type="button"
                className="zw-vip-gift-toggle-btn"
                onClick={() => setGiftPlansOpen((open) => !open)}
              >
                {giftPlansOpen ? "收起 ▴" : "查看方案 / 购卡赠友 ▾"}
              </button>
            </div>
          )}

          {showPlans && (
            <div className="zw-vip-grid-2 zw-vip-plans-grid">
              {/* 月卡 */}
              <div
                className={`zw-vip-card zw-vip-plan-card ${selectedPlan === "month" ? "selected" : ""}`}
                onClick={() => setSelectedPlan("month")}
              >
                <div>
                  <div className="zw-vip-plan-top">
                    <span className="zw-vip-plan-name">
                      月卡 VIP <small>/ 30天</small>
                    </span>
                    <span className="zw-vip-plan-chip">约 ¥{dailyCostYuan}/天</span>
                  </div>

                  <div className="zw-vip-plan-price">
                    <span className="currency">¥</span>
                    <strong>{monthYuan}</strong>
                    <span className="origin">¥19.9</span>
                  </div>

                  <ul className="zw-vip-plan-perks">
                    <li><i className="green">✓</i><span>每日 <strong>100 次</strong> AI 问盘</span></li>
                    <li><i className="green">✓</i><span>专用深度解读模型</span></li>
                    <li><i className="green">✓</i><span>紫微 / 八字双人合盘</span></li>
                    <li><i className="green">✓</i><span>周易无限追问 · 50 份云同步</span></li>
                  </ul>
                </div>

                <button
                  type="button"
                  className="zw-vip-plan-cta"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenPay("month");
                  }}
                >
                  {!isAuthed
                    ? `登录后开通 · ¥${monthYuan}`
                    : isLifetime
                      ? `购月卡 · ¥${monthYuan}`
                      : isVip
                        ? `续期 30 天 · ¥${monthYuan}`
                        : `开通月卡 · ¥${monthYuan}`}
                </button>
              </div>

              {/* 永久 VIP */}
              <div
                className={`zw-vip-card zw-vip-plan-card featured ${selectedPlan === "lifetime" ? "selected" : ""}`}
                onClick={() => setSelectedPlan("lifetime")}
              >
                <span className="zw-vip-plan-ribbon">3.3 折 · 终身买断</span>
                <div>
                  <div className="zw-vip-plan-top">
                    <span className="zw-vip-plan-name">
                      永久 VIP <small className="gold">/ 终身</small>
                    </span>
                  </div>

                  <div className="zw-vip-plan-price">
                    <span className="currency">¥</span>
                    <strong>{lifetimeYuan}</strong>
                    <span className="origin">¥199</span>
                    <span className="zw-vip-plan-save">约 {breakEvenMonths} 个月回本</span>
                  </div>

                  <ul className="zw-vip-plan-perks">
                    <li><i className="gold">✓</i><span><strong>终身</strong> 每日 100 次 AI 问盘</span></li>
                    <li><i className="gold">✓</i><span><strong>终身</strong> 深度模型 + 双人合盘</span></li>
                    <li><i className="gold">✓</i><span><strong>终身</strong> 周易无限追问 · 50 份同步</span></li>
                    <li><i className="gold">✓</i><span>专属金印 · 未来新功能免费用</span></li>
                  </ul>
                </div>

                <button
                  type="button"
                  className="zw-vip-plan-cta featured"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenPay("lifetime");
                  }}
                >
                  {!isAuthed
                    ? `👑 登录后买断 · ¥${lifetimeYuan}`
                    : isLifetime
                      ? `👑 购永久 · ¥${lifetimeYuan}`
                      : isVip
                        ? `👑 升级永久 · ¥${lifetimeYuan}`
                        : `👑 永久买断 · ¥${lifetimeYuan}`}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 3. 会员特权 Bento Grid + 可折叠对比 */}
        <section className="zw-vip-card zw-vip-privileges-card">
          <div className="zw-vip-section-head compact">
            <h2 className="zw-vip-section-title">会员特权</h2>
            <button
              type="button"
              className="zw-vip-matrix-toggle-btn"
              onClick={() => setMatrixOpen((open) => !open)}
            >
              {matrixOpen ? "收起对比 ▴" : "完整对比 ▾"}
            </button>
          </div>

          <div className="zw-vip-grid-priv">
            {PRIVILEGES.map((item) => (
              <div key={item.title} className="zw-vip-priv-bento">
                <div className="zw-vip-priv-top">
                  <span className="zw-vip-priv-icon">{item.icon}</span>
                  <span className="zw-vip-priv-badge">{item.badge}</span>
                </div>
                <div className="zw-vip-priv-title">{item.title}</div>
                <p className="zw-vip-priv-desc">{item.desc}</p>
              </div>
            ))}
          </div>

          {matrixOpen && (
            <div className="zw-vip-matrix-panel">
              <div className="zw-vip-desktop-only zw-vip-matrix-table-wrap">
                <table className="zw-vip-matrix-table">
                  <thead>
                    <tr>
                      <th className="left">项目</th>
                      <th>游客</th>
                      <th>普通账号</th>
                      <th className="vip-col">VIP 会员</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MATRIX_ROWS.map((row) => (
                      <tr key={row.label}>
                        <td className="left label">{row.label}</td>
                        <td className={row.guest === "—" ? "muted" : ""}>{row.guest}</td>
                        <td className={row.free === "—" ? "muted" : ""}>{row.free}</td>
                        <td className="vip-col strong">{row.vip}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="zw-vip-mobile-only zw-vip-mobile-matrix">
                <div className="zw-vip-mob-tier-tabs">
                  <button
                    type="button"
                    className={mobileTier === "guest" ? "active" : ""}
                    onClick={() => setMobileTier("guest")}
                  >
                    游客
                  </button>
                  <button
                    type="button"
                    className={mobileTier === "free" ? "active" : ""}
                    onClick={() => setMobileTier("free")}
                  >
                    普通
                  </button>
                  <button
                    type="button"
                    className={mobileTier === "vip" ? "active vip" : ""}
                    onClick={() => setMobileTier("vip")}
                  >
                    👑 VIP
                  </button>
                </div>
                <div className="zw-vip-mob-tier-card">
                  {MOBILE_TIERS[mobileTier].map(([k, v]) => (
                    <div key={k} className="zw-vip-mob-tier-row">
                      <span>{k}</span>
                      <strong>{v}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 4. 卡密兑换 + 邀请奖励 */}
        <section className="zw-vip-grid-2">
          <div className="zw-vip-card zw-vip-tool-card">
            <div>
              <div className="zw-vip-tool-head">
                <h3 className="zw-vip-tool-title">
                  <span>🎫</span>
                  <span>卡密兑换</span>
                </h3>
                <button
                  type="button"
                  className="zw-vip-tool-link-pill"
                  onClick={() => setCardModalOpen(true)}
                >
                  在线购卡 ↗
                </button>
              </div>
              <p className="zw-vip-tool-sub">输入卡密，立即激活会员权益</p>
            </div>

            <div>
              <div className="zw-vip-tool-action-row">
                <input
                  type="text"
                  value={quickCode}
                  onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleQuickRedeem();
                  }}
                  placeholder="输入卡密 ZW-M-XXXX-XXXX"
                  maxLength={32}
                  className="zw-vip-tool-input"
                />
                <button
                  type="button"
                  onClick={() => void handleQuickRedeem()}
                  disabled={redeeming}
                  className="zw-vip-tool-submit-btn"
                >
                  {redeeming ? "激活中" : "激活"}
                </button>
              </div>
              {redeemNotice && (
                <div className={`zw-vip-redeem-notice ${redeemNotice.type}`}>
                  {redeemNotice.text}
                </div>
              )}
            </div>
          </div>

          <div className="zw-vip-card zw-vip-tool-card">
            <div>
              <div className="zw-vip-tool-head">
                <h3 className="zw-vip-tool-title">
                  <span>🎁</span>
                  <span>邀请各获 3 天 VIP</span>
                </h3>
                <span className="zw-vip-stats-pill">
                  {isAuthed
                    ? `已邀 ${profile.referralStats?.inviteCount ?? 0} 人 · 获 ${profile.referralStats?.rewardDaysEarned ?? 0} 天`
                    : "双向奖励"}
                </span>
              </div>
              <p className="zw-vip-tool-sub">好友注册即享双向 VIP 时长奖励</p>
            </div>

            {isAuthed && profile.referralCode ? (
              <div className="zw-vip-tool-action-row">
                <div className="zw-vip-ref-code-box">
                  <span>邀请码</span>
                  <strong>{profile.referralCode}</strong>
                </div>
                <button
                  type="button"
                  onClick={copyInviteLink}
                  className="zw-vip-ref-copy-btn"
                >
                  {copiedInvite ? "✓ 已复制" : "复制链接"}
                </button>
              </div>
            ) : (
              <div className="zw-vip-ref-guest-box">
                <span>登录后生成专属邀请码</span>
                <button type="button" onClick={() => openAccountModal()}>
                  登录
                </button>
              </div>
            )}
          </div>
        </section>

        {/* 5. 常见问题 */}
        <section className="zw-vip-section">
          <h2 className="zw-vip-section-title">常见问题</h2>
          <div className="zw-vip-faq-list">
            {FAQS.map((item, idx) => {
              const isOpen = expandedFaq === idx;
              return (
                <div key={item.q} className={`zw-vip-faq-item ${isOpen ? "open" : ""}`}>
                  <button
                    type="button"
                    className="zw-vip-faq-trigger"
                    onClick={() => setExpandedFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    <span className="zw-vip-faq-chevron">▼</span>
                  </button>
                  <div className="zw-vip-faq-panel">
                    <div className="zw-vip-faq-inner">
                      <div className="zw-vip-faq-answer">{item.a}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <AlipayPaymentModal
        isOpen={payModalOpen}
        initialPlan={selectedPlan}
        onClose={() => setPayModalOpen(false)}
        onSuccess={() => {
          setPayModalOpen(false);
          loadUserData();
        }}
      />

      <VipCardRedeemModal
        isOpen={cardModalOpen}
        onClose={() => setCardModalOpen(false)}
        onSuccess={() => {
          setCardModalOpen(false);
          loadUserData();
        }}
      />

      <MobileAppTabBar />
    </main>
  );
}
