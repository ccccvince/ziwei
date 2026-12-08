"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ANONYMOUS_AI_QUESTION_LIMIT } from "../../lib/usage-limits";
import VipMark from "./VipMark";
import { AlipayPaymentModal } from "./AlipayPaymentModal";
import { VipCardRedeemModal } from "./VipCardRedeemModal";
import { VipCelebrationModal } from "./VipCelebrationModal";
import { VipMembershipModal, type VipAccountSummary } from "./VipMembershipModal";

type RegistrationConfig = {
  inviteRequired: boolean;
  emailVerificationEnabled: boolean;
  emailAvailable: boolean;
};

export default function AccountPanel({ hideTrigger = false }: { hideTrigger?: boolean } = {}) {
  const [account, setAccount] = useState<VipAccountSummary | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [email, setEmail] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [registration, setRegistration] = useState<RegistrationConfig>({ inviteRequired: true, emailVerificationEnabled: false, emailAvailable: false });
  const [sendingCode, setSendingCode] = useState(false);
  const [codeCooldown, setCodeCooldown] = useState(0);
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  const [vipModalOpen, setVipModalOpen] = useState(false);
  const [vipInitialPlan, setVipInitialPlan] = useState<"month" | "lifetime">("lifetime");
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payPlan, setPayPlan] = useState<"month" | "lifetime">("month");
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const refreshAccount = useCallback(() => {
    void fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => response.json() as Promise<VipAccountSummary>)
      .then((nextAccount) => {
        setAccount(nextAccount);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const ref = urlParams.get("ref") || urlParams.get("invite");
      if (ref) {
        sessionStorage.setItem("zhiwei_referral", ref.trim().toUpperCase());
        setInviteCode(ref.trim().toUpperCase());
      } else {
        const saved = sessionStorage.getItem("zhiwei_referral");
        if (saved) setInviteCode(saved);
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    function handleOpenVip(event: Event) {
      const detail = (event as CustomEvent<{ plan?: "month" | "lifetime" }>).detail;
      if (detail?.plan) setVipInitialPlan(detail.plan);
      setOpen(false);
      setVipModalOpen(true);
    }
    function handleOpenAccount(event: Event) {
      const detail = (event as CustomEvent<{ notice?: string }>).detail;
      setVipModalOpen(false);
      if (detail?.notice) setNotice(detail.notice);
      setOpen(true);
    }
    function handleOpenRedeem() {
      setVipModalOpen(false);
      setOpen(false);
      setCardModalOpen(true);
    }
    window.addEventListener("zhiwei:open-vip", handleOpenVip);
    window.addEventListener("zhiwei:open-account", handleOpenAccount);
    window.addEventListener("zhiwei:open-vip-redeem", handleOpenRedeem);
    window.addEventListener("zhiwei:auth-refresh", refreshAccount);
    window.addEventListener("zhiwei:auth-changed", refreshAccount);
    return () => {
      window.removeEventListener("zhiwei:open-vip", handleOpenVip);
      window.removeEventListener("zhiwei:open-account", handleOpenAccount);
      window.removeEventListener("zhiwei:open-vip-redeem", handleOpenRedeem);
      window.removeEventListener("zhiwei:auth-refresh", refreshAccount);
      window.removeEventListener("zhiwei:auth-changed", refreshAccount);
    };
  }, [refreshAccount]);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => response.json() as Promise<VipAccountSummary>)
      .then((nextAccount) => { if (active) setAccount(nextAccount); })
      .catch(() => { if (active) setAccount({ authenticated: false, user: null, savedCharts: 0 }); });
    void fetch("/api/auth/registration-config", { cache: "no-store" })
      .then((response) => response.json() as Promise<RegistrationConfig>)
      .then((nextRegistration) => { if (active && nextRegistration && typeof nextRegistration.emailAvailable === "boolean") setRegistration(nextRegistration); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (codeCooldown <= 0) return;
    const timer = window.setInterval(() => setCodeCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [codeCooldown]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function switchMode(next: "login" | "register" | "reset") {
    setMode(next);
    setNotice("");
    setPassword("");
    setConfirmPassword("");
    setEmailCode("");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if ((mode === "register" || mode === "reset") && password !== confirmPassword) {
      setNotice("两次输入的密码不一致。");
      return;
    }
    setSubmitting(true);
    setNotice("");
    try {
      const response = await fetch(`/api/auth/${mode === "reset" ? "password-reset" : mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password, inviteCode, email, emailCode }),
      });
      const payload = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(payload.error || "操作失败，请稍后重试。");
      if (mode === "reset") {
        setNotice(payload.message || "密码已重置，请重新登录。");
        window.setTimeout(() => switchMode("login"), 1000);
      } else {
        setNotice(payload.message || "已登录。");
        window.setTimeout(() => window.location.reload(), 500);
      }
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "操作失败，请稍后重试。");
    } finally {
      setSubmitting(false);
    }
  }

  async function requestEmailCode() {
    if (!email.trim()) {
      setNotice("请先填写邮箱地址。");
      return;
    }
    setSendingCode(true);
    setNotice("");
    try {
      const response = await fetch(mode === "reset" ? "/api/auth/password-code" : "/api/auth/email-code", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = await response.json() as { error?: string; message?: string; retryAfter?: number };
      if (!response.ok) throw new Error(payload.error || "验证码发送失败，请稍后重试。");
      setNotice(payload.message || "验证码已发送，请检查邮箱。");
      setCodeCooldown(Math.max(1, Number(payload.retryAfter ?? 60)));
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "验证码发送失败，请稍后重试。");
    } finally {
      setSendingCode(false);
    }
  }

  async function logout() {
    setSubmitting(true);
    setNotice("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("退出失败，请稍后重试。");
      window.location.reload();
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "退出失败，请稍后重试。");
      setSubmitting(false);
    }
  }

  async function exportAccountData() {
    setSubmitting(true);
    setNotice("");
    try {
      const response = await fetch("/api/auth/export", { cache: "no-store" });
      if (!response.ok) throw new Error("数据导出失败，请稍后重试。");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `zhiwei-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setNotice("账号资料和命盘已导出。");
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "数据导出失败，请稍后重试。");
    } finally {
      setSubmitting(false);
    }
  }

  async function logoutOtherDevices() {
    setSubmitting(true);
    setNotice("");
    try {
      const response = await fetch("/api/auth/sessions", { method: "DELETE" });
      const payload = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(payload.error || "设备会话清理失败。");
      setNotice(payload.message || "其他设备已退出。");
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "设备会话清理失败。");
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteAccount() {
    if (!window.confirm("确定注销账号吗？已保存的命盘会一并删除，且无法恢复。")) return;
    setSubmitting(true);
    setNotice("");
    try {
      const response = await fetch("/api/auth/account", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      const payload = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(payload.error || "账号注销失败。");
      setNotice(payload.message || "账号已注销。");
      window.setTimeout(() => window.location.reload(), 700);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "账号注销失败。");
      setSubmitting(false);
    }
  }

  function copyReferralLink(code: string) {
    const link = `${window.location.origin}/?ref=${encodeURIComponent(code)}`;
    void navigator.clipboard.writeText(link).then(() => {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    });
  }

  const label = account?.authenticated && account.user ? account.user.username : "登录 / 注册";
  const vip = Boolean(account?.authenticated && account.user?.vip);

  return (
    <div className="account-shell">
      {!hideTrigger && (
        <button
          className={`account-trigger${account?.authenticated ? " signed-in" : ""}`}
          type="button"
          onClick={() => { setNotice(""); setOpen(true); }}
          aria-haspopup="dialog"
        >
          <span aria-hidden="true">{account?.authenticated ? "人" : "云"}</span>
          {label}
        </button>
      )}

      {open && createPortal(
        <div
          className="account-backdrop"
          role="presentation"
          onClick={(event) => { if (event.currentTarget === event.target) setOpen(false); }}
        >
          <section className="account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title">
            <button className="account-close" type="button" onClick={() => setOpen(false)} aria-label="关闭账号窗口">×</button>
            <div className="account-dialog-body">
              {account?.authenticated && account.user ? (
                <div className="account-profile">
                  <span className="section-kicker">当前账号</span>
                  <h2 id="account-title" className={vip ? "is-vip" : undefined}>
                    {account.user.username}
                    {vip && <VipMark variant="lg" />}
                  </h2>
                  <p>
                    {account.user.email ? `${account.user.email} · ` : ""}
                    已同步 {account.savedCharts} / {account.maxCharts ?? (vip ? 50 : 10)} 份命盘。历史问盘随账号云端保存，多设备登录可继续查看。
                  </p>

                  {/* Clean Membership Summary Entry */}
                  <div className={`account-member-row${vip ? " is-vip" : ""}`}>
                    <div>
                      <strong>
                        {vip
                          ? account.user.vipExpiresAt
                            ? `知微会员 · 至 ${new Date(account.user.vipExpiresAt * 1000).toLocaleDateString("zh-CN")}`
                            : "知微永久会员 · 长期有效"
                          : "知微会员"}
                      </strong>
                      <small>
                        {account.quota
                          ? `${vip ? "今日问盘" : "免费问盘"}余 ${account.quota.remaining} / ${account.quota.limit} 次`
                          : "每日 100 次解读 · 双人合盘 · 深度推理"}
                      </small>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setVipModalOpen(true);
                      }}
                    >
                      {vip ? "管理 ›" : "开通 ›"}
                    </button>
                  </div>

                  {/* Clean Compact Referral Row */}
                  {account.user.referralCode && (
                    <div className="account-invite-row">
                      <div>
                        <span>邀请码 <code>{account.user.referralCode}</code></span>
                        <small>
                          {account.referralStats && account.referralStats.inviteCount > 0
                            ? `已邀 ${account.referralStats.inviteCount} 人 · 获赠 ${account.referralStats.rewardDaysEarned} 天`
                            : "好友注册填写，双方各赠 3 天会员"}
                        </small>
                      </div>
                      <button type="button" onClick={() => copyReferralLink(account.user!.referralCode!)}>
                        {copiedLink ? "已复制" : "复制链接"}
                      </button>
                    </div>
                  )}

                  {notice && <p className="account-notice" role="status">{notice}</p>}
                  <div className="account-profile-actions">
                    <button type="button" onClick={() => void exportAccountData()} disabled={submitting}>导出我的数据</button>
                    <button type="button" onClick={() => void logoutOtherDevices()} disabled={submitting}>退出其他设备</button>
                  </div>
                  <button className="account-submit secondary" type="button" onClick={() => void logout()} disabled={submitting}>
                    {submitting ? "正在处理…" : "退出登录"}
                  </button>
                  <button className="account-delete-toggle" type="button" onClick={() => { setShowDelete((value) => !value); setNotice(""); }}>
                    {showDelete ? "收起账号注销" : "注销账号"}
                  </button>
                  {showDelete && (
                    <div className="account-delete-box">
                      <p>注销会删除账号与已保存命盘，不能恢复。</p>
                      <input
                        type="password"
                        value={deletePassword}
                        onChange={(event) => setDeletePassword(event.target.value)}
                        placeholder="输入当前密码确认"
                        autoComplete="current-password"
                        minLength={8}
                        maxLength={72}
                      />
                      <button type="button" onClick={() => void deleteAccount()} disabled={submitting || deletePassword.length < 8}>
                        确认注销账号
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <span className="section-kicker">账号与命盘同步</span>
                  <h2 id="account-title">{mode === "login" ? "登录知微" : mode === "register" ? "创建账号" : "重置密码"}</h2>
                  <p className="account-intro">
                    {mode === "reset"
                      ? "验证码会发送到注册时绑定的邮箱。重置后，其他设备上的登录会话将失效。"
                      : `匿名用户可体验 ${ANONYMOUS_AI_QUESTION_LIMIT} 次 AI 问答。登录后当前设备保存的命盘会自动并入账号，支持跨设备同步与开通会员权益。`}
                  </p>
                  <div className="account-tabs" role="tablist" aria-label="账号操作">
                    <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => switchMode("login")}>登录</button>
                    <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "active" : ""} onClick={() => switchMode("register")}>注册</button>
                  </div>
                  <form className="account-form" onSubmit={submit}>
                    {mode !== "reset" && (
                      <label>
                        <span>用户名</span>
                        <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" maxLength={24} placeholder="2–24 位中文、字母或数字" required />
                      </label>
                    )}
                    {mode === "reset" && (
                      <label>
                        <span>注册邮箱</span>
                        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" maxLength={254} placeholder="填写账号绑定的邮箱" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
                      </label>
                    )}
                    {mode === "reset" && (
                      <label>
                        <span>邮箱验证码</span>
                        <div className="account-code-row">
                          <input value={emailCode} onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="6 位数字" required />
                          <button type="button" onClick={() => void requestEmailCode()} disabled={sendingCode || codeCooldown > 0 || !registration.emailAvailable} title={!registration.emailAvailable ? "邮箱服务未开启，请联系管理员" : undefined}>
                            {sendingCode ? "发送中" : codeCooldown > 0 ? `${codeCooldown}s` : !registration.emailAvailable ? "暂不可用" : "发送验证码"}
                          </button>
                        </div>
                      </label>
                    )}
                    <label>
                      <span>{mode === "reset" ? "新密码" : "密码"}</span>
                      <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} maxLength={72} placeholder="至少 8 位" required />
                    </label>
                    {mode === "register" && (
                      <>
                        <label>
                          <span>确认密码</span>
                          <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} maxLength={72} required />
                        </label>
                        {registration.emailVerificationEnabled && (
                          <>
                            <label>
                              <span>邮箱</span>
                              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" maxLength={254} placeholder="用于接收注册验证码" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" required />
                            </label>
                            <label>
                              <span>邮箱验证码</span>
                              <div className="account-code-row">
                                <input value={emailCode} onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="6 位数字" required />
                                <button type="button" onClick={() => void requestEmailCode()} disabled={sendingCode || codeCooldown > 0 || !registration.emailAvailable} title={!registration.emailAvailable ? "邮箱服务未开启，请联系管理员" : undefined}>
                                  {sendingCode ? "发送中" : codeCooldown > 0 ? `${codeCooldown}s` : !registration.emailAvailable ? "暂不可用" : "发送验证码"}
                                </button>
                              </div>
                            </label>
                          </>
                        )}
                        <label>
                          <span>{registration.inviteRequired ? "邀请码" : "邀请码 / 推荐码（选填，双方各赠 3 天会员）"}</span>
                          <input
                            value={inviteCode}
                            onChange={(event) => setInviteCode(event.target.value.toUpperCase())}
                            autoCapitalize="characters"
                            autoComplete="off"
                            placeholder={registration.inviteRequired ? "ZW-XXXX-XXXX-XXXX" : "选填好友邀请码"}
                            required={registration.inviteRequired}
                          />
                        </label>
                      </>
                    )}
                    {mode === "reset" && (
                      <label>
                        <span>确认新密码</span>
                        <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} maxLength={72} required />
                      </label>
                    )}
                    {notice && <p className="account-notice" role="status">{notice}</p>}
                    <button className="account-submit" type="submit" disabled={submitting}>
                      {submitting ? "正在处理…" : mode === "login" ? "登录并同步" : mode === "register" ? "注册并同步" : "重置密码"}
                    </button>
                  </form>
                  {mode === "login" && registration.emailAvailable && (
                    <button className="account-reset-link" type="button" onClick={() => switchMode("reset")}>忘记密码？使用邮箱重置</button>
                  )}
                  {mode === "reset" && (
                    <button className="account-reset-link" type="button" onClick={() => switchMode("login")}>返回登录</button>
                  )}
                  {mode === "register" && (
                    <small className="account-help">
                      {registration.emailVerificationEnabled && registration.inviteRequired
                        ? "需要验证邮箱并填写管理员发放的邀请码。"
                        : registration.emailVerificationEnabled
                          ? "验证码 10 分钟内有效，填写好友邀请码双方各赠 3 天会员。"
                          : "填写好友邀请码注册，双方各赠 3 天会员。"}
                    </small>
                  )}
                </>
              )}
            </div>
          </section>
        </div>,
        document.body,
      )}

      <VipMembershipModal
        open={vipModalOpen}
        account={account}
        initialPlan={vipInitialPlan}
        onClose={() => setVipModalOpen(false)}
        onRequireLogin={(promptText) => {
          setVipModalOpen(false);
          if (promptText) setNotice(promptText);
          setOpen(true);
        }}
        onOpenPay={(chosenPlan) => {
          setVipModalOpen(false);
          setPayPlan(chosenPlan);
          setPayModalOpen(true);
        }}
        onOpenRedeem={() => {
          setVipModalOpen(false);
          setCardModalOpen(true);
        }}
      />

      <AlipayPaymentModal
        isOpen={payModalOpen}
        initialPlan={payPlan}
        onClose={() => setPayModalOpen(false)}
        onSuccess={() => refreshAccount()}
      />

      <VipCardRedeemModal
        isOpen={cardModalOpen}
        onClose={() => setCardModalOpen(false)}
        onSuccess={() => refreshAccount()}
      />

      <VipCelebrationModal />
    </div>
  );
}
