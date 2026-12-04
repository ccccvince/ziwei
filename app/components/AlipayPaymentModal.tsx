"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type PayPlan = "month" | "lifetime";

type PayOrderData = {
  orderId: string;
  plan: PayPlan;
  basePrice: string;
  payAmount: string;
  qrCodeUrl: string;
  expiresAt: number;
  timeRemainingSeconds: number;
};

type Props = {
  isOpen: boolean;
  initialPlan?: PayPlan;
  onClose: () => void;
  onSuccess?: () => void;
};

export function AlipayPaymentModal({
  isOpen,
  initialPlan = "month",
  onClose,
  onSuccess,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [plan, setPlan] = useState<PayPlan>(initialPlan);
  const [retrySeed, setRetrySeed] = useState(0);
  const [order, setOrder] = useState<PayOrderData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [timeRemaining, setTimeRemaining] = useState(300);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [checkingPaid, setCheckingPaid] = useState(false);
  const [checkNotice, setCheckNotice] = useState("");
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [qrBroken, setQrBroken] = useState(false);
  const pollTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setPlan(initialPlan);
      setError("");
      setCheckNotice("");
      setQrBroken(false);
      completedRef.current = false;
    }
  }, [isOpen, initialPlan]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, loading, onClose]);

  const finishPaid = useCallback((paidPlan: PayPlan) => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
    window.dispatchEvent(new Event("zhiwei:auth-refresh"));
    window.dispatchEvent(new Event("zhiwei:auth-changed"));
    onSuccess?.();
    onClose();
    window.dispatchEvent(
      new CustomEvent("zhiwei:vip-congratulations", {
        detail: {
          planTitle: paidPlan === "lifetime" ? "知微永久会员" : "知微月度会员",
          vipLevel: paidPlan === "lifetime" ? 2 : 1,
          expiresText: paidPlan === "lifetime" ? "永久有效" : "30 天有效",
        },
      }),
    );
  }, [onClose, onSuccess]);

  useEffect(() => {
    if (!isOpen) {
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
      if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
      return;
    }

    let isMounted = true;
    async function initOrder() {
      setLoading(true);
      setError("");
      setCheckNotice("");
      setQrBroken(false);
      setOrder(null);
      try {
        const res = await fetch("/api/pay/order", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ plan }),
        });
        if (res.status === 401) {
          if (isMounted) {
            onClose();
            window.dispatchEvent(
              new CustomEvent("zhiwei:open-account", {
                detail: { notice: "请先登录或注册账号，开通后会员权益将直接绑定至该账号。" },
              }),
            );
          }
          return;
        }
        const data = (await res.json()) as { ok?: boolean; order?: PayOrderData; error?: string };
        if (!res.ok || !data.order) {
          throw new Error(data.error || "创建支付订单失败，请稍后重试。");
        }
        if (isMounted) {
          setOrder(data.order);
          setTimeRemaining(data.order.timeRemainingSeconds);
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "无法发起支付。");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void initOrder();

    return () => {
      isMounted = false;
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
      if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
    };
  }, [isOpen, plan, retrySeed, onClose]);

  useEffect(() => {
    if (!isOpen || !order) return;
    countdownTimerRef.current = window.setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
    };
  }, [isOpen, order]);

  useEffect(() => {
    if (!isOpen || !order || timeRemaining <= 0) return;
    const checkStatus = async () => {
      try {
        const res = await fetch(`/api/pay/order?orderId=${encodeURIComponent(order.orderId)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          order?: { isPaid: boolean; status: string };
        };
        if (data.order?.isPaid) {
          finishPaid(plan);
        }
      } catch {
        // Ignore transient polling errors
      }
    };
    pollTimerRef.current = window.setInterval(checkStatus, 2000);
    return () => {
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    };
  }, [isOpen, order, timeRemaining, plan, finishPaid]);

  const handleManualCheckPaid = async () => {
    if (!order) return;
    setCheckingPaid(true);
    setCheckNotice("");
    try {
      const res = await fetch(`/api/pay/order?orderId=${encodeURIComponent(order.orderId)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        order?: { isPaid: boolean; status: string };
      };
      if (data.order?.isPaid) {
        finishPaid(plan);
      } else {
        setCheckNotice(
          `暂未收到入账回调（当前：${data.order?.status === "expired" ? "订单已超时" : "等待支付"}）。若支付宝已扣款，请复制下方订单号通过反馈告知管理员核销。`,
        );
      }
    } catch {
      setCheckNotice("查询请求异常，请稍后重试。");
    } finally {
      setCheckingPaid(false);
    }
  };

  if (!isOpen || !mounted) return null;

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const handleCopyAmount = () => {
    if (!order) return;
    void navigator.clipboard.writeText(order.payAmount).then(() => {
      setCopiedAmount(true);
      window.setTimeout(() => setCopiedAmount(false), 2000);
    });
  };

  return createPortal(
    <div
      className="account-backdrop vip-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <section
        className="account-dialog vip-dialog vip-pay-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pay-dialog-title"
      >
        <button className="account-close" type="button" onClick={onClose} aria-label="关闭支付窗口">
          ×
        </button>

        <div className="account-dialog-body vip-dialog-body">
          <header className="vip-head">
            <div className="vip-head-title">
              <span className="vip-seal" aria-hidden="true">付</span>
              <div>
                <span className="section-kicker">支付宝扫码 · 自动开通</span>
                <h2 id="pay-dialog-title">开通知微会员</h2>
              </div>
            </div>
          </header>

          {/* Plan SwitchTabs */}
          <div className="vip-pay-tabs" role="tablist" aria-label="选择开通方案">
            <button
              type="button"
              role="tab"
              aria-selected={plan === "month"}
              className={plan === "month" ? "active" : ""}
              onClick={() => setPlan("month")}
            >
              <span>月度会员（30天）</span>
              <strong>¥6.9</strong>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={plan === "lifetime"}
              className={plan === "lifetime" ? "active" : ""}
              onClick={() => setPlan("lifetime")}
            >
              <span>永久会员（买断）</span>
              <strong>¥66</strong>
            </button>
          </div>

          {loading && (
            <div className="vip-pay-state">
              <p>正在生成专属识别订单…</p>
            </div>
          )}

          {error && !loading && (
            <div className="vip-error-box" role="alert">
              <p>{error}</p>
              <button type="button" onClick={() => setRetrySeed((n) => n + 1)}>
                重新获取订单
              </button>
            </div>
          )}

          {!loading && !error && order && (
            <div className="vip-pay-main">
              <div className="vip-amount-box">
                <span className="vip-amount-label">请扫码支付精确金额</span>
                <div className="vip-amount-row">
                  <strong>
                    <em>¥</em>
                    {order.payAmount}
                  </strong>
                  <button type="button" onClick={handleCopyAmount}>
                    {copiedAmount ? "已复制" : "复制金额"}
                  </button>
                </div>
                {order.payAmount !== order.basePrice && (
                  <small>含系统自动识别分位（¥{order.payAmount}），按此金额付款后自动秒级入账</small>
                )}
              </div>

              <div className="vip-qr-stage">
                <div className="vip-qr-frame">
                  {!qrBroken ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={order.qrCodeUrl || "/alipay-qr.png"}
                      alt="支付宝收款二维码"
                      onError={() => setQrBroken(true)}
                    />
                  ) : (
                    <div className="vip-qr-fallback">
                      <span>支</span>
                      <strong>收款码暂未就绪</strong>
                      <small>请联系管理员配置收款码或使用卡密兑换</small>
                    </div>
                  )}
                </div>
                <a
                  href={order.qrCodeUrl || "/alipay-qr.png"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vip-qr-save-link"
                >
                  新窗口打开或保存二维码 ↗
                </a>
              </div>

              {timeRemaining > 0 ? (
                <div className="vip-pay-status-area">
                  <div className="vip-pay-waiting">
                    <i aria-hidden="true" />
                    <span>等待支付确认 · 剩余 {formatCountdown(timeRemaining)}</span>
                  </div>
                  <button
                    type="button"
                    className="vip-primary-cta is-green"
                    onClick={() => void handleManualCheckPaid()}
                    disabled={checkingPaid}
                  >
                    {checkingPaid ? "正在查询入账状态…" : "我已完成扫码支付，刷新开通状态"}
                  </button>
                  {checkNotice && (
                    <div className="vip-check-notice" role="status">
                      <p>{checkNotice}</p>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(order.orderId).then(() => {
                            setCopiedOrderId(true);
                            window.setTimeout(() => setCopiedOrderId(false), 2000);
                          });
                        }}
                      >
                        {copiedOrderId ? "订单号已复制" : `复制订单号（${order.orderId}）`}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="vip-pay-expired">
                  <span>当前订单已逾时失效</span>
                  <button type="button" onClick={() => setRetrySeed((n) => n + 1)}>
                    重新生成订单
                  </button>
                </div>
              )}

              <ul className="vip-pay-notes">
                <li>请严格按上方显示的精确金额（¥{order.payAmount}）付款，系统将在数秒内自动识别开通。</li>
                <li>建议付款时在支付宝备注填写您的知微用户名，便于异常时快速核对。</li>
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
