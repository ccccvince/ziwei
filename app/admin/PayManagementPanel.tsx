"use client";

import { useCallback, useEffect, useState } from "react";

type PaySettings = {
  enabled: boolean;
  secretKey: string;
  qrCodeUrl: string;
  monthPriceCents: number;
  lifetimePriceCents: number;
  expireMinutes: number;
  notifyUrl: string;
};

type PayOrder = {
  id: string;
  userId: string;
  username: string;
  plan: "month" | "lifetime";
  basePriceCents: number;
  payAmount: string;
  status: "pending" | "paid" | "expired" | "manual_paid";
  qrCodeUrl: string;
  notifyPayload?: string | null;
  createdAt: number;
  expiresAt: number;
  paidAt?: number | null;
};

type Props = {
  token: string;
  hidden?: boolean;
};

export function PayManagementPanel({ token, hidden }: Props) {
  const [settings, setSettings] = useState<PaySettings | null>(null);
  const [orders, setOrders] = useState<PayOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [simPrice, setSimPrice] = useState("6.90");
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState("");

  // Edit fields
  const [enabled, setEnabled] = useState(true);
  const [secretKey, setSecretKey] = useState("");
  const [qrCodeUrl, setQrCodeUrl] = useState("/alipay-qr.png");
  const [expireMinutes, setExpireMinutes] = useState(5);

  const fetchPayData = useCallback(async (targetPage = page, targetFilter = statusFilter) => {
    setLoading(true);
    setNotice("");
    try {
      const params = new URLSearchParams();
      params.set("page", String(targetPage));
      params.set("limit", "15");
      params.set("status", targetFilter);
      const res = await fetch(`/api/admin/pay?${params.toString()}`, {
        cache: "no-store",
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("获取支付设置与订单失败。");
      const data = (await res.json()) as {
        ok?: boolean;
        settings: PaySettings;
        orders: PayOrder[];
        total: number;
        page: number;
        totalPages: number;
      };
      setSettings(data.settings);
      setEnabled(data.settings.enabled);
      setSecretKey(data.settings.secretKey);
      setQrCodeUrl(data.settings.qrCodeUrl);
      setExpireMinutes(data.settings.expireMinutes);
      setOrders(data.orders ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
      setPage(data.page ?? 1);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "获取数据失败。");
    } finally {
      setLoading(false);
    }
  }, [token, page, statusFilter]);

  useEffect(() => {
    if (!hidden && token) {
      void fetchPayData(1, statusFilter);
    }
  }, [hidden, token, statusFilter, fetchPayData]);

  const saveSettings = async () => {
    setSaving(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/pay", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          enabled,
          secretKey,
          qrCodeUrl,
          expireMinutes,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || "保存失败。");
      setNotice("支付设置已成功保存！");
      void fetchPayData(page, statusFilter);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "保存设置失败。");
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateKey = () => {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    const bytes = crypto.getRandomValues(new Uint8Array(18));
    const newKey = "zw_" + Array.from(bytes, (b) => chars[b % chars.length]).join("");
    setSecretKey(newKey);
    setNotice("已生成新密钥，记得点击下方「保存设置」生效！");
  };

  const handleSimulate = async () => {
    setSimulating(true);
    setSimResult("");
    try {
      const res = await fetch("/api/admin/pay", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          action: "simulate_notify",
          price: simPrice,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        result?: { matched: boolean; orderId?: string; userId?: string; reason?: string };
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "模拟失败。");
      if (data.result?.matched) {
        setSimResult(`✅ 模拟成功：匹配到订单 ${data.result.orderId}，已自动开通 VIP！`);
        void fetchPayData(page, statusFilter);
      } else {
        setSimResult(`ℹ️ 模拟通知已接收，但${data.result?.reason || "未匹配到对应的待支付订单"}`);
      }
    } catch (err) {
      setSimResult(`❌ 模拟出错: ${err instanceof Error ? err.message : "未知错误"}`);
    } finally {
      setSimulating(false);
    }
  };

  const handleManualComplete = async (orderId: string, username: string) => {
    if (!window.confirm(`确定手动为用户「${username}」的订单 [${orderId}] 补单并开通 VIP 吗？`)) {
      return;
    }
    setNotice("");
    try {
      const res = await fetch("/api/admin/pay", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          action: "manual_complete",
          orderId,
          note: "管理员后台手动核销补单",
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "补单失败。");
      setNotice(data.message || "补单成功！");
      void fetchPayData(page, statusFilter);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "补单失败。");
    }
  };

  const formatTime = (seconds: number) => {
    if (!seconds) return "—";
    return new Date(seconds * 1000).toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <article className={`admin-panel wide-panel${hidden ? " is-tab-hidden" : ""}`} id="admin-pay">
      <div className="panel-head">
        <div>
          <span>支付宝商家码免签全自动开通</span>
          <h2>支付设置与订单监控</h2>
        </div>
        <button
          type="button"
          onClick={() => void fetchPayData(1, statusFilter)}
          disabled={loading}
          style={{ fontSize: "12px", padding: "4px 10px" }}
        >
          {loading ? "刷新中…" : "刷新数据"}
        </button>
      </div>

      {/* Settings Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", margin: "16px 0" }}>
        {/* Left: Pay Settings Card */}
        <div
          style={{
            background: "rgba(23, 37, 34, 0.02)",
            border: "1px solid rgba(23, 37, 34, 0.08)",
            borderRadius: "10px",
            padding: "16px",
          }}
        >
          <h3 style={{ margin: "0 0 12px", fontSize: "14px", color: "var(--ink-primary)" }}>
            ⚙️ 收款通道配置
          </h3>

          <div style={{ marginBottom: "12px" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              <span style={{ fontSize: "13px", fontWeight: 600 }}>启用支付宝自动支付通道</span>
            </label>
            <small style={{ display: "block", color: "var(--ink-soft)", fontSize: "11px", marginTop: "2px" }}>
              关闭后用户点击购买将提示支付通道维护中
            </small>
          </div>

          <div style={{ marginBottom: "12px" }}>
            <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
              商家收款二维码图片地址（默认 /alipay-qr.png）
            </label>
            <input
              type="text"
              value={qrCodeUrl}
              onChange={(e) => setQrCodeUrl(e.target.value)}
              placeholder="/alipay-qr.png"
              style={{ width: "100%", padding: "6px 8px", fontSize: "12px" }}
            />
            <small style={{ color: "var(--ink-soft)", fontSize: "10.5px" }}>
              提示：将您的商家二维码图片命名为 <code>alipay-qr.png</code> 放入项目 <code>public/</code> 目录，或填写外部图床图片链接。
            </small>
            {/* Live QR Preview */}
            <div style={{ marginTop: "8px", display: "flex", alignItems: "center", gap: "12px", background: "rgba(255,255,255,0.8)", padding: "8px 10px", borderRadius: "6px", border: "1px solid rgba(0,0,0,0.08)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrCodeUrl || "/alipay-qr.png"}
                alt="收款码预览"
                style={{ width: "60px", height: "auto", maxHeight: "90px", objectFit: "contain", borderRadius: "4px", border: "1px solid rgba(0,0,0,0.1)", background: "#fff" }}
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = "none";
                }}
              />
              <div style={{ fontSize: "11px", color: "var(--ink-secondary)", lineHeight: "1.5" }}>
                <strong style={{ color: "var(--ink-primary)" }}>当前生效收款码预览</strong>
                <div>路径: <code>{qrCodeUrl || "/alipay-qr.png"}</code></div>
                <div style={{ marginTop: "2px" }}>
                  <a href={qrCodeUrl || "/alipay-qr.png"} target="_blank" rel="noopener noreferrer" style={{ color: "#1677ff", textDecoration: "underline" }}>
                    在新标签页查看原图 ↗
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div style={{ marginBottom: "12px" }}>
            <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
              通讯签名密钥 (Secret Key)
            </label>
            <div style={{ display: "flex", gap: "6px" }}>
              <input
                type="text"
                value={secretKey}
                onChange={(e) => setSecretKey(e.target.value)}
                style={{ flex: 1, padding: "6px 8px", fontSize: "12px", fontFamily: "monospace" }}
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(secretKey);
                  setCopiedKey(true);
                  setTimeout(() => setCopiedKey(false), 2000);
                }}
                style={{ padding: "4px 8px", fontSize: "11px" }}
              >
                {copiedKey ? "已复制 ✓" : "复制"}
              </button>
              <button
                type="button"
                onClick={handleGenerateKey}
                style={{ padding: "4px 8px", fontSize: "11px" }}
              >
                换新密钥
              </button>
            </div>
            <small style={{ color: "var(--ink-soft)", fontSize: "10.5px" }}>
              用于安卓通知监控端安全校验，防止伪造通知。
            </small>
          </div>

          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
              订单有效时长（分钟）
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={expireMinutes}
              onChange={(e) => setExpireMinutes(parseInt(e.target.value, 10) || 5)}
              style={{ width: "100px", padding: "6px 8px", fontSize: "12px" }}
            />
            <small style={{ marginLeft: "8px", color: "var(--ink-soft)", fontSize: "11px" }}>
              推荐 5 分钟，防止并发金额占用过多
            </small>
          </div>

          <button
            type="button"
            className="primary-button"
            onClick={saveSettings}
            disabled={saving}
            style={{ width: "100%", padding: "8px 0", fontSize: "13px" }}
          >
            {saving ? "正在保存…" : "保存支付设置"}
          </button>
        </div>

        {/* Right: Android Forwarder Guide & Test */}
        <div
          style={{
            background: "rgba(23, 37, 34, 0.02)",
            border: "1px solid rgba(23, 37, 34, 0.08)",
            borderRadius: "10px",
            padding: "16px",
          }}
        >
          <h3 style={{ margin: "0 0 12px", fontSize: "14px", color: "var(--ink-primary)" }}>
            📱 安卓手机通知监听配置 (V免签/通知转发)
          </h3>

          <div style={{ marginBottom: "12px" }}>
            <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
              手机端通知回调地址 (Webhook URL)
            </label>
            <div style={{ display: "flex", gap: "6px" }}>
              <input
                type="text"
                readOnly
                value={settings?.notifyUrl || "/api/pay/notify"}
                style={{ flex: 1, padding: "6px 8px", fontSize: "11px", fontFamily: "monospace", background: "rgba(0,0,0,0.03)" }}
              />
              <button
                type="button"
                onClick={() => {
                  if (settings?.notifyUrl) {
                    navigator.clipboard.writeText(settings.notifyUrl);
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 2000);
                  }
                }}
                style={{ padding: "4px 8px", fontSize: "11px" }}
              >
                {copiedUrl ? "已复制 ✓" : "复制"}
              </button>
            </div>
            <small style={{ color: "var(--ink-soft)", fontSize: "10.5px" }}>
              在安卓监控 App 的设置中填入此 URL 和左侧的通讯密钥。
            </small>
          </div>

          {/* Quick Setup Instructions Accordion */}
          <div
            style={{
              background: "rgba(201, 151, 43, 0.08)",
              border: "1px solid rgba(201, 151, 43, 0.3)",
              borderRadius: "8px",
              padding: "10px 12px",
              marginBottom: "14px",
            }}
          >
            <div
              onClick={() => setShowGuide((v) => !v)}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "12px",
                color: "#8a5d0e",
              }}
            >
              <span>📖 安卓监听端配置三步指南 {showGuide ? "▲" : "▼"}</span>
              <small style={{ fontSize: "10px" }}>{showGuide ? "收起" : "展开查看"}</small>
            </div>
            {showGuide && (
              <div style={{ marginTop: "8px", fontSize: "11px", color: "var(--ink-secondary)", lineHeight: "1.6" }}>
                <p style={{ margin: "2px 0" }}>
                  <strong>第 1 步：</strong>准备一台联网安卓手机（主力机或备用机），下载开源的 <strong>V免签安卓监控端</strong>（或短信/通知转发器 App）。
                </p>
                <p style={{ margin: "2px 0" }}>
                  <strong>第 2 步：</strong>在 App 内填入上方的【回调地址】和左侧的【通讯密钥】。
                </p>
                <p style={{ margin: "2px 0" }}>
                  <strong>第 3 步：</strong>在手机系统设置里授予该 App【通知使用权】，并开启后台白名单（自启动 / 允许后台运行）。
                </p>
                <p style={{ margin: "2px 0", color: "#8a5d0e" }}>
                  <strong>完成：</strong>只要手机收到支付宝“通过扫码向你付款X元”通知，App 会在 0.5 秒内自动向网站发通知完成开通！
                </p>
              </div>
            )}
          </div>

          {/* Test Simulation Card */}
          <div style={{ borderTop: "1px solid rgba(23, 37, 34, 0.08)", paddingTop: "10px" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--ink-primary)", display: "block", marginBottom: "6px" }}>
              🧪 模拟支付宝到账测试
            </span>
            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
              <span style={{ fontSize: "12px", color: "var(--ink-soft)" }}>金额 ¥</span>
              <input
                type="text"
                value={simPrice}
                onChange={(e) => setSimPrice(e.target.value)}
                placeholder="6.90"
                style={{ width: "70px", padding: "4px 6px", fontSize: "12px" }}
              />
              <button
                type="button"
                onClick={handleSimulate}
                disabled={simulating}
                style={{ padding: "4px 10px", fontSize: "12px" }}
              >
                {simulating ? "模拟中…" : "发送模拟到账通知"}
              </button>
            </div>
            {simResult && (
              <div style={{ marginTop: "6px", fontSize: "11.5px", color: simResult.startsWith("✅") ? "#228b22" : "var(--ink-secondary)" }}>
                {simResult}
              </div>
            )}
          </div>
        </div>
      </div>

      {notice && <p className="invite-notice" role="status" style={{ margin: "8px 0" }}>{notice}</p>}

      {/* Orders Table */}
      <div style={{ marginTop: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
          <h3 style={{ margin: 0, fontSize: "15px", color: "var(--ink-primary)" }}>
            📋 支付订单记录（共 {total} 笔）
          </h3>
          <div style={{ display: "flex", gap: "6px" }}>
            {(["all", "pending", "paid", "manual_paid", "expired"] as const).map((filterKey) => {
              const labels: Record<string, string> = {
                all: "全部",
                pending: "待支付",
                paid: "自动到账",
                manual_paid: "手动补单",
                expired: "已失效",
              };
              return (
                <button
                  key={filterKey}
                  type="button"
                  onClick={() => {
                    setStatusFilter(filterKey);
                    void fetchPayData(1, filterKey);
                  }}
                  style={{
                    fontSize: "11px",
                    padding: "3px 8px",
                    borderRadius: "4px",
                    border: "1px solid var(--border-soft)",
                    background: statusFilter === filterKey ? "var(--ink-primary)" : "transparent",
                    color: statusFilter === filterKey ? "#fff" : "var(--ink-secondary)",
                    cursor: "pointer",
                  }}
                >
                  {labels[filterKey]}
                </button>
              );
            })}
          </div>
        </div>

        {orders.length === 0 ? (
          <p className="admin-empty">暂无相关支付订单记录。</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="admin-table" style={{ width: "100%", fontSize: "12px" }}>
              <thead>
                <tr>
                  <th>订单号</th>
                  <th>用户</th>
                  <th>套餐</th>
                  <th>应付金额</th>
                  <th>状态</th>
                  <th>创建时间</th>
                  <th>支付时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const isPaid = o.status === "paid" || o.status === "manual_paid";
                  return (
                    <tr key={o.id}>
                      <td style={{ fontFamily: "monospace", fontSize: "11px" }}>{o.id}</td>
                      <td>
                        <strong>{o.username}</strong>
                      </td>
                      <td>
                        {o.plan === "month" ? (
                          <span style={{ color: "#8a5d0e" }}>月卡 (30天)</span>
                        ) : (
                          <span style={{ color: "var(--cinnabar)", fontWeight: 700 }}>永久 VIP</span>
                        )}
                      </td>
                      <td>
                        <strong style={{ color: isPaid ? "#228b22" : "var(--cinnabar)" }}>
                          ¥{o.payAmount}
                        </strong>
                      </td>
                      <td>
                        {o.status === "paid" && (
                          <span style={{ color: "#228b22", fontWeight: 700 }}>● 自动到账</span>
                        )}
                        {o.status === "manual_paid" && (
                          <span style={{ color: "#1677ff", fontWeight: 700 }}>● 管理员补单</span>
                        )}
                        {o.status === "pending" && (
                          <span style={{ color: "#fa8c16" }}>⏳ 待支付</span>
                        )}
                        {o.status === "expired" && (
                          <span style={{ color: "var(--ink-soft)" }}>已失效</span>
                        )}
                      </td>
                      <td>{formatTime(o.createdAt)}</td>
                      <td>{formatTime(o.paidAt || 0)}</td>
                      <td>
                        {!isPaid && (
                          <button
                            type="button"
                            onClick={() => handleManualComplete(o.id, o.username)}
                            style={{
                              fontSize: "11px",
                              padding: "2px 8px",
                              borderRadius: "4px",
                              border: "1px solid #1677ff",
                              color: "#1677ff",
                              background: "rgba(22, 119, 255, 0.06)",
                              cursor: "pointer",
                            }}
                          >
                            手动补单
                          </button>
                        )}
                        {isPaid && <span style={{ color: "var(--ink-soft)" }}>—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div style={{ display: "flex", justifyContent: "center", gap: "8px", marginTop: "12px" }}>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    const p = Math.max(1, page - 1);
                    void fetchPayData(p, statusFilter);
                  }}
                  style={{ fontSize: "11px", padding: "3px 8px" }}
                >
                  上一页
                </button>
                <span style={{ fontSize: "12px", color: "var(--ink-soft)", lineHeight: "24px" }}>
                  第 {page} / {totalPages} 页
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => {
                    const p = Math.min(totalPages, page + 1);
                    void fetchPayData(p, statusFilter);
                  }}
                  style={{ fontSize: "11px", padding: "3px 8px" }}
                >
                  下一页
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
