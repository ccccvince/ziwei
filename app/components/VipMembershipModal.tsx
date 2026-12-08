"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import VipMark from "./VipMark";

export type VipAccountSummary = {
  authenticated: boolean;
  user: {
    id: string;
    username: string;
    email: string | null;
    vip?: boolean;
    vipLevel?: number;
    vipExpiresAt?: number | null;
    referralCode?: string | null;
  } | null;
  savedCharts: number;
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

type Props = {
  open: boolean;
  account: VipAccountSummary | null;
  initialPlan?: "month" | "lifetime";
  onClose: () => void;
  onRequireLogin: (prompt?: string) => void;
  onOpenPay: (plan: "month" | "lifetime") => void;
  onOpenRedeem: () => void;
};

export function VipMembershipModal({
  open,
  account,
  initialPlan = "lifetime",
  onClose,
  onRequireLogin,
  onOpenPay,
  onOpenRedeem,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<"month" | "lifetime">(initialPlan);
  const [consultOpen, setConsultOpen] = useState(false);
  const [vipMessage, setVipMessage] = useState("");
  const [vipApplying, setVipApplying] = useState(false);
  const [vipNotice, setVipNotice] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      setSelectedPlan(initialPlan);
      setConsultOpen(false);
      setVipNotice("");
    }
  }, [open, initialPlan]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  const authenticated = Boolean(account?.authenticated && account.user);
  const user = authenticated ? account!.user! : null;
  const isVip = Boolean(user?.vip);
  const isLifetime = Boolean(isVip && (!user?.vipExpiresAt || user.vipLevel === 2));
  const expiresLabel = user?.vipExpiresAt
    ? new Date(user.vipExpiresAt * 1000).toLocaleDateString("zh-CN")
    : null;
  const quota = account?.quota;
  const maxCharts = account?.maxCharts ?? (isVip ? 50 : 10);

  function handlePrimaryAction() {
    if (!authenticated) {
      onRequireLogin("请先登录或注册账号，开通后会员权益将直接绑定至您的账号。");
      return;
    }
    onOpenPay(selectedPlan);
  }

  function handleRedeemAction() {
    if (!authenticated) {
      onRequireLogin("请先登录或注册账号，再输入卡密激活会员权益。");
      return;
    }
    onOpenRedeem();
  }

  async function submitConsult() {
    if (!authenticated) {
      onRequireLogin("请先登录后再提交留言。");
      return;
    }
    setVipApplying(true);
    setVipNotice("");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          subject: "申请开通VIP",
          content: `我想咨询开通 VIP 会员。${vipMessage.trim() ? `\n备注：${vipMessage.trim()}` : ""}`,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "留言提交失败，请稍后重试。");
      setVipMessage("");
      setVipNotice("留言已发送，管理员回复后您会在顶部收到提醒。");
    } catch (cause) {
      setVipNotice(cause instanceof Error ? cause.message : "留言提交失败，请稍后重试。");
    } finally {
      setVipApplying(false);
    }
  }

  function copyCode(code: string) {
    void navigator.clipboard.writeText(code).then(() => {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    });
  }

  function copyLink(code: string) {
    const link = `${window.location.origin}/?ref=${encodeURIComponent(code)}`;
    void navigator.clipboard.writeText(link).then(() => {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    });
  }

  return createPortal(
    <div
      className="account-backdrop vip-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="account-dialog vip-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vip-membership-title"
      >
        <button className="account-close" type="button" onClick={onClose} aria-label="关闭会员窗口">
          ×
        </button>

        <div className="account-dialog-body vip-dialog-body">
          <header className="vip-head">
            <div className="vip-head-title">
              <span className="vip-seal" aria-hidden="true">尊</span>
              <div>
                <span className="section-kicker">知微会员 · 研学与深推</span>
                <h2 id="vip-membership-title">{isVip ? "我的知微会员" : "知微会员权益"}</h2>
              </div>
            </div>
          </header>

          {/* Status Strip */}
          {isVip && user ? (
            <div className="vip-status-card is-active">
              <div className="vip-status-top">
                <div className="vip-status-user">
                  <strong>{user.username}</strong>
                  <VipMark />
                </div>
                <span className="vip-status-tag">
                  {isLifetime ? "永久有效" : `有效期至 ${expiresLabel}`}
                </span>
              </div>
              <div className="vip-metrics-row">
                <div>
                  <span>今日问盘</span>
                  <strong>{quota ? `${quota.remaining} / ${quota.limit}` : "100"} <small>次剩余</small></strong>
                </div>
                <div>
                  <span>云端档案</span>
                  <strong>{account?.savedCharts ?? 0} / {maxCharts} <small>份</small></strong>
                </div>
                <div>
                  <span>合盘与深推</span>
                  <strong>已解锁</strong>
                </div>
              </div>
            </div>
          ) : authenticated && user ? (
            <div className="vip-status-card">
              <div className="vip-status-top">
                <div className="vip-status-user">
                  <strong>{user.username}</strong>
                  <span className="vip-plain-badge">普通账号</span>
                </div>
                <span className="vip-status-sub">
                  免费问盘余 {quota?.remaining ?? 4}/{quota?.limit ?? 4} 次 · 档案 {account?.savedCharts ?? 0}/{maxCharts} 份
                </span>
              </div>
            </div>
          ) : (
            <div className="vip-status-card">
              <div className="vip-status-top">
                <span className="vip-status-sub">当前未登录 · 开通后权益与命盘随账号跨设备同步</span>
                <button type="button" className="vip-text-btn" onClick={() => onRequireLogin()}>
                  登录 / 注册 ›
                </button>
              </div>
            </div>
          )}

          {/* Plan Selection & Primary Action */}
          {!isLifetime ? (
            <div className="vip-plans-block">
              <div className="vip-plan-grid" role="radiogroup" aria-label="选择会员方案">
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedPlan === "month"}
                  className={`vip-plan-card${selectedPlan === "month" ? " selected" : ""}`}
                  onClick={() => setSelectedPlan("month")}
                >
                  <div className="vip-plan-head">
                    <span>{isVip ? "月卡续期" : "月度会员"}</span>
                    <small>30 天</small>
                  </div>
                  <div className="vip-plan-price">
                    <em>¥</em>
                    <strong>6.9</strong>
                  </div>
                  <p>{isVip ? "在现有到期日上顺延 30 天" : "按需单月体验，不自动续费"}</p>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedPlan === "lifetime"}
                  className={`vip-plan-card${selectedPlan === "lifetime" ? " selected" : ""}`}
                  onClick={() => setSelectedPlan("lifetime")}
                >
                  <i className="vip-plan-recommend">买断推荐</i>
                  <div className="vip-plan-head">
                    <span>{isVip ? "升级永久" : "永久会员"}</span>
                    <small>买断</small>
                  </div>
                  <div className="vip-plan-price">
                    <em>¥</em>
                    <strong>66</strong>
                  </div>
                  <p>一次开通，长期享有全部权益</p>
                </button>
              </div>

              <button type="button" className="vip-primary-cta" onClick={handlePrimaryAction}>
                {!authenticated
                  ? `登录后开通${selectedPlan === "lifetime" ? "永久会员 · ¥66" : "月度会员 · ¥6.9"}`
                  : selectedPlan === "lifetime"
                    ? "支付宝扫码开通 · 永久会员 ¥66"
                    : `支付宝扫码${isVip ? "续期" : "开通"} · 月度会员 ¥6.9`}
              </button>

              <div className="vip-secondary-actions">
                <button type="button" onClick={handleRedeemAction}>
                  使用卡密兑换
                </button>
                <span aria-hidden="true">·</span>
                <Link href="/vip" onClick={onClose}>
                  会员中心 ↗
                </Link>
                {authenticated && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button type="button" onClick={() => { setConsultOpen((v) => !v); setVipNotice(""); }}>
                      {consultOpen ? "收起留言" : "其他支付 / 留言咨询"}
                    </button>
                  </>
                )}
              </div>

              {consultOpen && authenticated && (
                <div className="vip-consult-box">
                  <textarea
                    value={vipMessage}
                    onChange={(e) => setVipMessage(Array.from(e.target.value).slice(0, 200).join(""))}
                    rows={2}
                    maxLength={200}
                    placeholder="如需其他支付方式或人工核销，请在此填写备注（选填）"
                  />
                  <button type="button" onClick={() => void submitConsult()} disabled={vipApplying}>
                    {vipApplying ? "提交中…" : "发送给管理员"}
                  </button>
                  {vipNotice && <p className="vip-inline-notice" role="status">{vipNotice}</p>}
                </div>
              )}
            </div>
          ) : (
            <div className="vip-lifetime-note">
              <span>您已拥有知微永久会员，长期享有全部高阶问盘、合盘与档案权益。</span>
              <button type="button" className="vip-text-btn" onClick={handleRedeemAction}>
                卡密兑换 ›
              </button>
            </div>
          )}

          {/* Core Privileges */}
          <div className="vip-privilege-section">
            <span className="vip-section-label">会员专享权益</span>
            <ul className="vip-privilege-list">
              <li>
                <i aria-hidden="true">壹</i>
                <div>
                  <strong>每日百次问盘与多轮追问</strong>
                  <span>每日 100 次 AI 盘面问答（普通账号共 4 次），周易同卦支持无限次深度追问</span>
                </div>
              </li>
              <li>
                <i aria-hidden="true">贰</i>
                <div>
                  <strong>紫微与八字双人合盘</strong>
                  <span>对照双方命宫夫妻与四柱干支生克合冲，推演关系节奏与相处重点</span>
                </div>
              </li>
              <li>
                <i aria-hidden="true">叁</i>
                <div>
                  <strong>深度交叉推理模式</strong>
                  <span>支持开启深度解读，综合核对主星亮度四化、十神格局与大运流年</span>
                </div>
              </li>
              <li>
                <i aria-hidden="true">肆</i>
                <div>
                  <strong>五十份云端档案与专属印记</strong>
                  <span>命盘与卦例存档上限提升至 50 份，多端同步并附会员分享金印</span>
                </div>
              </li>
            </ul>
          </div>

          {/* Referral Strip */}
          {authenticated && user?.referralCode && (
            <div className="vip-referral-strip">
              <div className="vip-referral-info">
                <strong>好友同修 · 双方各赠 3 天会员</strong>
                <small>
                  邀请码 <code>{user.referralCode}</code>
                  {account?.referralStats && account.referralStats.inviteCount > 0
                    ? ` · 已邀 ${account.referralStats.inviteCount} 人（累计获赠 ${account.referralStats.rewardDaysEarned} 天）`
                    : " · 好友注册填写后自动到账"}
                </small>
              </div>
              <div className="vip-referral-btns">
                <button type="button" onClick={() => copyCode(user.referralCode!)}>
                  {copiedCode ? "已复制" : "复制码"}
                </button>
                <button type="button" onClick={() => copyLink(user.referralCode!)}>
                  {copiedLink ? "已复制" : "复制链接"}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
