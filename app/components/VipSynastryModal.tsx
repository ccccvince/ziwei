"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlipayPaymentModal } from "./AlipayPaymentModal";
import { VipCardRedeemModal } from "./VipCardRedeemModal";

type VipSynastryModalProps = {
  open: boolean;
  onClose: () => void;
  chartType?: "bazi" | "ziwei";
};

export default function VipSynastryModal({
  open,
  onClose,
  chartType = "bazi",
}: VipSynastryModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<"month" | "lifetime">("lifetime");
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [cardModalOpen, setCardModalOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ authenticated?: boolean }>) : null))
      .then((data) => {
        if (active) setAuthenticated(Boolean(data?.authenticated));
      })
      .catch(() => {
        if (active) setAuthenticated(false);
      });

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !payModalOpen && !cardModalOpen) onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      active = false;
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open, onClose, payModalOpen, cardModalOpen]);

  if (!open) return null;

  const isBazi = chartType === "bazi";

  function handlePrimaryUnlock() {
    if (authenticated === false) {
      onClose();
      window.dispatchEvent(
        new CustomEvent("zhiwei:open-account", {
          detail: { notice: "请先登录或注册账号，开通会员后即可使用双人合盘。" },
        }),
      );
      return;
    }
    setPayModalOpen(true);
  }

  function handleRedeemUnlock() {
    if (authenticated === false) {
      onClose();
      window.dispatchEvent(
        new CustomEvent("zhiwei:open-account", {
          detail: { notice: "请先登录或注册账号，再输入卡密解锁双人合盘。" },
        }),
      );
      return;
    }
    setCardModalOpen(true);
  }

  return createPortal(
    <>
      <div
        className="account-backdrop vip-backdrop"
        role="presentation"
        onClick={(e) => {
          if (e.currentTarget === e.target) onClose();
        }}
      >
        <section
          className="account-dialog vip-dialog vip-synastry-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vip-synastry-title"
        >
          <button className="account-close" type="button" onClick={onClose} aria-label="关闭提示">
            ×
          </button>

          <div className="account-dialog-body vip-dialog-body">
            <header className="vip-head">
              <div className="vip-head-title">
                <span className="vip-seal" aria-hidden="true">合</span>
                <div>
                  <span className="section-kicker">知微会员专享</span>
                  <h2 id="vip-synastry-title">
                    {isBazi ? "四柱八字双人合盘" : "紫微斗数双人合盘"}
                  </h2>
                </div>
              </div>
              <p className="vip-lead">
                {isBazi
                  ? "合盘通过对照双方日主强弱、十神互补、地支合冲刑害与当前大运交集，具体剖析两人的相处节奏与沟通边界。"
                  : "合盘通过对照双方命宫、夫妻宫、福德宫与迁移宫主星四化互动，细致梳理彼此性格契合点与现实磨合课题。"}
              </p>
            </header>

            <div className="vip-plans-block">
              <div className="vip-plan-grid" role="radiogroup" aria-label="选择开通方案">
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedPlan === "month"}
                  className={`vip-plan-card${selectedPlan === "month" ? " selected" : ""}`}
                  onClick={() => setSelectedPlan("month")}
                >
                  <div className="vip-plan-head">
                    <span>月度会员</span>
                    <small>30 天</small>
                  </div>
                  <div className="vip-plan-price">
                    <em>¥</em>
                    <strong>6.9</strong>
                  </div>
                  <p>单月畅享合盘与深度问盘</p>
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
                    <span>永久会员</span>
                    <small>买断</small>
                  </div>
                  <div className="vip-plan-price">
                    <em>¥</em>
                    <strong>66</strong>
                  </div>
                  <p>一次开通，长期享有全部权益</p>
                </button>
              </div>

              <button type="button" className="vip-primary-cta" onClick={handlePrimaryUnlock}>
                {authenticated === false
                  ? `登录后开通 · ${selectedPlan === "lifetime" ? "永久会员 ¥66" : "月度会员 ¥6.9"}`
                  : `扫码开通并解锁合盘 · ${selectedPlan === "lifetime" ? "¥66" : "¥6.9"}`}
              </button>

              <div className="vip-secondary-actions">
                <button type="button" onClick={handleRedeemUnlock}>
                  使用卡密兑换
                </button>
                <span aria-hidden="true">·</span>
                <Link href="/chemistry" onClick={onClose} className="vip-chemistry-try-link">
                  先免费测「相处化学反应卡」↗
                </Link>
                <span aria-hidden="true">·</span>
                <button type="button" onClick={onClose}>
                  稍后再看
                </button>
              </div>
            </div>

            <div className="vip-privilege-section is-compact">
              <span className="vip-section-label">同时包含以下全部会员权益</span>
              <ul className="vip-compact-perks">
                <li>每日 100 次 AI 盘面解读与周易多轮追问</li>
                <li>开启深度解读模式，多维交叉核对命局运限</li>
                <li>50 份命盘与卦例云端保存、多设备自动同步</li>
                <li>命盘分享页与海报导出附专属会员金印</li>
              </ul>
            </div>
          </div>
        </section>
      </div>

      <AlipayPaymentModal
        isOpen={payModalOpen}
        initialPlan={selectedPlan}
        onClose={() => setPayModalOpen(false)}
        onSuccess={() => onClose()}
      />

      <VipCardRedeemModal
        isOpen={cardModalOpen}
        onClose={() => setCardModalOpen(false)}
        onSuccess={() => onClose()}
      />
    </>,
    document.body,
  );
}
