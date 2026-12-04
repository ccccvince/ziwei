"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import VipMark from "./VipMark";

export type VipCongratsDetail = {
  planTitle?: string;
  expiresText?: string;
  vipLevel?: number;
};

export function VipCelebrationModal() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [details, setDetails] = useState<VipCongratsDetail>({
    planTitle: "知微会员",
    expiresText: "",
    vipLevel: 1,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleCongrats = (e: Event) => {
      const customEvent = e as CustomEvent<VipCongratsDetail>;
      if (customEvent.detail) {
        setDetails(customEvent.detail);
      }
      setOpen(true);
    };

    window.addEventListener("zhiwei:vip-congratulations", handleCongrats);
    return () => {
      window.removeEventListener("zhiwei:vip-congratulations", handleCongrats);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open || !mounted) return null;

  const isLifetime = details.planTitle?.includes("永久") || details.vipLevel === 2;

  const handleConfirm = () => {
    setOpen(false);
    window.dispatchEvent(new Event("zhiwei:auth-refresh"));
    window.dispatchEvent(new Event("zhiwei:auth-changed"));
  };

  return createPortal(
    <div
      className="account-backdrop vip-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleConfirm();
      }}
    >
      <section
        className="account-dialog vip-dialog vip-celebration-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vip-celebration-title"
      >
        <button className="account-close" type="button" onClick={handleConfirm} aria-label="关闭提示">
          ×
        </button>

        <div className="account-dialog-body vip-dialog-body vip-celebration-body">
          <span className="vip-seal is-large" aria-hidden="true">印</span>
          <span className="section-kicker">权益已生效</span>
          <h2 id="vip-celebration-title">知微会员已开通</h2>

          <div className="vip-celebration-badge">
            <VipMark />
            <span>
              {isLifetime
                ? "永久会员 · 长期有效"
                : `月度会员 · ${details.expiresText ? (details.expiresText.includes("天") ? details.expiresText : `有效期至 ${details.expiresText}`) : "30 天有效"}`}
            </span>
          </div>

          <ul className="vip-compact-perks is-centered-card">
            <li>每日 100 次盘面问盘额度已即刻到账</li>
            <li>紫微斗数与四柱八字双人合盘已解锁</li>
            <li>深度交叉推理模式与周易同卦追问已开启</li>
            <li>50 份命盘云端保存与分享专属印记已启用</li>
          </ul>

          <button type="button" className="vip-primary-cta" onClick={handleConfirm}>
            开始使用
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
