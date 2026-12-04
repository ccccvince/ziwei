"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type CardConfig = {
  monthBuyUrl: string;
  lifetimeBuyUrl: string;
  customNote: string;
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
};

export function VipCardRedeemModal({ isOpen, onClose, onSuccess }: Props) {
  const [mounted, setMounted] = useState(false);
  const [cardCode, setCardCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [error, setError] = useState("");
  const [config, setConfig] = useState<CardConfig | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setCardCode("");
      setError("");
      void fetch("/api/vip/config", { cache: "no-store" })
        .then((r) => r.json())
        .then((data: { ok?: boolean } & CardConfig) => {
          if (data.ok) {
            setConfig({
              monthBuyUrl: data.monthBuyUrl || "",
              lifetimeBuyUrl: data.lifetimeBuyUrl || "",
              customNote: data.customNote || "",
            });
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !redeeming) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, redeeming, onClose]);

  if (!isOpen || !mounted) return null;

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardCode.trim()) {
      setError("请输入会员卡密。");
      return;
    }
    setRedeeming(true);
    setError("");

    try {
      const res = await fetch("/api/vip/redeem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cardCode: cardCode.trim() }),
      });
      if (res.status === 401) {
        onClose();
        window.dispatchEvent(
          new CustomEvent("zhiwei:open-account", {
            detail: { notice: "请先登录知微账号后再使用卡密兑换。" },
          }),
        );
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        cardType?: string;
        vipLevel?: number;
        vipExpiresAt?: number | null;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "兑换失败，请核对卡密是否正确。");
      }
      window.dispatchEvent(new Event("zhiwei:auth-refresh"));
      window.dispatchEvent(new Event("zhiwei:auth-changed"));
      onSuccess?.();
      onClose();
      const isLife = data.cardType === "lifetime" || data.vipLevel === 2;
      window.dispatchEvent(
        new CustomEvent("zhiwei:vip-congratulations", {
          detail: {
            planTitle: isLife ? "知微永久会员" : "知微月度会员",
            vipLevel: isLife ? 2 : 1,
            expiresText: isLife
              ? "永久有效"
              : data.vipExpiresAt
                ? new Date(data.vipExpiresAt * 1000).toLocaleDateString("zh-CN")
                : "30 天有效",
          },
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "兑换失败，请稍后重试。");
    } finally {
      setRedeeming(false);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setCardCode(text.trim().toUpperCase());
    } catch {
      // Clipboard read permission denied
    }
  };

  return createPortal(
    <div
      className="account-backdrop vip-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !redeeming) onClose();
      }}
    >
      <section
        className="account-dialog vip-dialog vip-redeem-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-dialog-title"
      >
        <button className="account-close" type="button" onClick={onClose} aria-label="关闭兑换窗口">
          ×
        </button>

        <div className="account-dialog-body vip-dialog-body">
          <header className="vip-head">
            <div className="vip-head-title">
              <span className="vip-seal" aria-hidden="true">券</span>
              <div>
                <span className="section-kicker">会员凭证核销</span>
                <h2 id="card-dialog-title">兑换会员卡密</h2>
              </div>
            </div>
            <p className="vip-lead">输入发卡通道或管理员提供的卡密代码，核销后会员权益即刻生效。</p>
          </header>

          {(config?.monthBuyUrl || config?.lifetimeBuyUrl) && (
            <div className="vip-storefront-box">
              <span>尚未获取卡密？可前往在线发卡通道获取（自动发卡）：</span>
              <div className="vip-storefront-links">
                {config.monthBuyUrl && (
                  <a href={config.monthBuyUrl} target="_blank" rel="noopener noreferrer">
                    获取月度卡密 · ¥6.9 ↗
                  </a>
                )}
                {config.lifetimeBuyUrl && (
                  <a href={config.lifetimeBuyUrl} target="_blank" rel="noopener noreferrer" className="is-primary">
                    获取永久卡密 · ¥66 ↗
                  </a>
                )}
              </div>
              {config.customNote && <small>{config.customNote}</small>}
            </div>
          )}

          <form className="vip-redeem-form" onSubmit={handleRedeem}>
            <label>
              <span>卡密代码</span>
              <div className="vip-redeem-input-row">
                <input
                  type="text"
                  value={cardCode}
                  onChange={(e) => setCardCode(e.target.value.toUpperCase())}
                  placeholder="例如 ZW-M-7K8P-2N9X"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  autoFocus
                  required
                />
                <button type="button" onClick={() => void handlePaste()}>
                  粘贴
                </button>
              </div>
            </label>

            {error && (
              <p className="vip-inline-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="vip-primary-cta" disabled={redeeming || !cardCode.trim()}>
              {redeeming ? "正在核销激活…" : "立即激活卡密"}
            </button>

            <ul className="vip-pay-notes">
              <li>卡密激活后直接绑定当前登录账号；已有月卡再兑月卡将在原到期日上顺延 30 天。</li>
              <li>字母不区分大小写，连字符可写可省略。</li>
            </ul>
          </form>
        </div>
      </section>
    </div>,
    document.body,
  );
}
