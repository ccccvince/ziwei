"use client";

import { useCallback, useEffect, useState } from "react";

type VipCard = {
  id: string;
  cardCode: string;
  cardType: "month" | "lifetime" | "custom";
  durationDays: number;
  vipLevel: number;
  status: "unused" | "used" | "disabled";
  usedByUserId?: string | null;
  usedByUsername?: string | null;
  usedAt?: number | null;
  batchNo?: string | null;
  note?: string | null;
  createdAt: number;
  expiresAt?: number | null;
};

type CardSettings = {
  monthBuyUrl: string;
  lifetimeBuyUrl: string;
  customNote: string;
};

type Props = {
  token: string;
  hidden?: boolean;
};

export function VipCardsPanel({ token, hidden }: Props) {
  const [cards, setCards] = useState<VipCard[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  // Settings
  const [monthBuyUrl, setMonthBuyUrl] = useState("");
  const [lifetimeBuyUrl, setLifetimeBuyUrl] = useState("");
  const [customNote, setCustomNote] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  // Generator form
  const [genType, setGenType] = useState<"month" | "lifetime" | "custom">("month");
  const [genCount, setGenCount] = useState("10");
  const [genDays, setGenDays] = useState("30");
  const [genBatchNo, setGenBatchNo] = useState("");
  const [genNote, setGenNote] = useState("");
  const [generating, setGenerating] = useState(false);

  // Newly generated cards display
  const [latestGenerated, setLatestGenerated] = useState<string[]>([]);
  const [copiedBatch, setCopiedBatch] = useState(false);

  const fetchCards = useCallback(
    async (targetPage = page, targetStatus = statusFilter, targetType = typeFilter) => {
      setLoading(true);
      setNotice("");
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("limit", "25");
        params.set("status", targetStatus);
        params.set("cardType", targetType);
        const res = await fetch(`/api/admin/vip-cards?${params.toString()}`, {
          cache: "no-store",
          headers: token ? { authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error("获取卡密数据失败。");
        const data = (await res.json()) as {
          ok?: boolean;
          settings: CardSettings;
          cards: VipCard[];
          total: number;
          page: number;
          totalPages: number;
        };
        setCards(data.cards ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
        setPage(data.page ?? 1);
        if (data.settings) {
          setMonthBuyUrl(data.settings.monthBuyUrl || "");
          setLifetimeBuyUrl(data.settings.lifetimeBuyUrl || "");
          setCustomNote(data.settings.customNote || "");
        }
      } catch (err) {
        setNotice(err instanceof Error ? err.message : "获取卡密失败。");
      } finally {
        setLoading(false);
      }
    },
    [token, page, statusFilter, typeFilter],
  );

  useEffect(() => {
    if (!hidden && token) {
      void fetchCards(1, statusFilter, typeFilter);
    }
  }, [hidden, token, statusFilter, typeFilter, fetchCards]);

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/vip-cards", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          action: "update_settings",
          monthBuyUrl,
          lifetimeBuyUrl,
          customNote,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || "保存失败。");
      setNotice("发卡购买链接设置已更新！");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "保存设置失败。");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleBatchGenerate = async () => {
    setGenerating(true);
    setNotice("");
    try {
      const count = parseInt(genCount, 10) || 1;
      const durationDays = genType === "lifetime" ? 0 : parseInt(genDays, 10) || 30;
      const res = await fetch("/api/admin/vip-cards", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          cardType: genType,
          count,
          durationDays,
          batchNo: genBatchNo || undefined,
          note: genNote || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        count: number;
        cards: Array<{ cardCode: string }>;
        error?: string;
      };
      if (!res.ok || !data.cards) throw new Error(data.error || "制卡失败。");
      const codes = data.cards.map((c) => c.cardCode);
      setLatestGenerated(codes);
      setNotice(`成功批量生成 ${codes.length} 张 VIP 卡密！`);
      void fetchCards(1, statusFilter, typeFilter);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "制卡失败。");
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyCodes = () => {
    if (latestGenerated.length === 0) return;
    navigator.clipboard.writeText(latestGenerated.join("\n")).then(() => {
      setCopiedBatch(true);
      setTimeout(() => setCopiedBatch(false), 2000);
    });
  };

  const handleDownloadTxt = () => {
    if (latestGenerated.length === 0) return;
    const blob = new Blob([latestGenerated.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vip-cards-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDisableCard = async (cardId: string, cardCode: string) => {
    if (!window.confirm(`确定作废停用卡密 [${cardCode}] 吗？`)) return;
    setNotice("");
    try {
      const res = await fetch("/api/admin/vip-cards", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          action: "disable_card",
          cardId,
        }),
      });
      if (!res.ok) throw new Error("作废卡密失败。");
      setNotice(`卡密 [${cardCode}] 已作废。`);
      void fetchCards(page, statusFilter, typeFilter);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "作废卡密失败。");
    }
  };

  const formatTime = (seconds?: number | null) => {
    if (!seconds) return "—";
    return new Date(seconds * 1000).toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <article className={`admin-panel wide-panel${hidden ? " is-tab-hidden" : ""}`} id="admin-cards">
      <div className="panel-head">
        <div>
          <span>发卡平台卡密导入与核销系统</span>
          <h2>VIP 卡密与自动发卡管理</h2>
        </div>
        <button
          type="button"
          onClick={() => void fetchCards(1, statusFilter, typeFilter)}
          disabled={loading}
          style={{ fontSize: "12px", padding: "4px 10px" }}
        >
          {loading ? "刷新中…" : "刷新列表"}
        </button>
      </div>

      {/* Grid: Settings & Generator */}
      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: "16px", margin: "16px 0" }}>
        {/* Left: Generator Card */}
        <div
          style={{
            background: "rgba(23, 37, 34, 0.02)",
            border: "1px solid rgba(23, 37, 34, 0.08)",
            borderRadius: "10px",
            padding: "16px",
          }}
        >
          <h3 style={{ margin: "0 0 12px", fontSize: "14px", color: "var(--ink-primary)" }}>
            ⚡ 批量生成卡密 (制卡工具)
          </h3>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
                卡密类型
              </label>
              <select
                value={genType}
                onChange={(e) => setGenType(e.target.value as any)}
                style={{ width: "100%", padding: "6px 8px", fontSize: "12px" }}
              >
                <option value="month">月卡 VIP (30天)</option>
                <option value="lifetime">永久 VIP (终身买断)</option>
                <option value="custom">自定义天数体验卡</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
                生成数量
              </label>
              <select
                value={genCount}
                onChange={(e) => setGenCount(e.target.value)}
                style={{ width: "100%", padding: "6px 8px", fontSize: "12px" }}
              >
                <option value="1">1 张（单张）</option>
                <option value="10">10 张</option>
                <option value="30">30 张</option>
                <option value="50">50 张（推荐一批）</option>
                <option value="100">100 张</option>
              </select>
            </div>
          </div>

          {genType === "custom" && (
            <div style={{ marginBottom: "12px" }}>
              <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
                自定义有效天数
              </label>
              <input
                type="number"
                min={1}
                max={3650}
                value={genDays}
                onChange={(e) => setGenDays(e.target.value)}
                placeholder="30"
                style={{ width: "100px", padding: "6px 8px", fontSize: "12px" }}
              />
              <span style={{ fontSize: "11px", color: "var(--ink-soft)", marginLeft: "6px" }}>天</span>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
                批次名称（选填）
              </label>
              <input
                type="text"
                value={genBatchNo}
                onChange={(e) => setGenBatchNo(e.target.value)}
                placeholder="如 爱发卡9月第1批"
                style={{ width: "100%", padding: "6px 8px", fontSize: "12px" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
                备注信息（选填）
              </label>
              <input
                type="text"
                value={genNote}
                onChange={(e) => setGenNote(e.target.value)}
                placeholder="如 渠道/赠送备注"
                style={{ width: "100%", padding: "6px 8px", fontSize: "12px" }}
              />
            </div>
          </div>

          <button
            type="button"
            className="primary-button"
            onClick={handleBatchGenerate}
            disabled={generating}
            style={{ width: "100%", padding: "9px 0", fontSize: "13px" }}
          >
            {generating ? "正在生成卡密中…" : `立即生成 ${genCount} 张卡密`}
          </button>

          {/* Export card list */}
          {latestGenerated.length > 0 && (
            <div
              style={{
                marginTop: "14px",
                background: "rgba(201, 151, 43, 0.08)",
                border: "1px solid rgba(201, 151, 43, 0.35)",
                borderRadius: "8px",
                padding: "12px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "#8a5d0e" }}>
                  🎉 最新生成 {latestGenerated.length} 张卡密已就绪：
                </span>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    onClick={handleCopyCodes}
                    style={{ fontSize: "11px", padding: "3px 8px", background: copiedBatch ? "#228b22" : "var(--ink-primary)", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
                  >
                    {copiedBatch ? "已复制全部 ✓" : "一键复制导入"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    style={{ fontSize: "11px", padding: "3px 8px", background: "transparent", border: "1px solid var(--border-soft)", borderRadius: "4px", cursor: "pointer" }}
                  >
                    下载 TXT
                  </button>
                </div>
              </div>
              <textarea
                readOnly
                value={latestGenerated.join("\n")}
                rows={4}
                style={{
                  width: "100%",
                  fontSize: "11.5px",
                  fontFamily: "monospace",
                  padding: "6px 8px",
                  borderRadius: "6px",
                  background: "#fff",
                  border: "1px solid rgba(0,0,0,0.1)",
                }}
              />
              <small style={{ color: "var(--ink-soft)", fontSize: "10.5px", marginTop: "4px", display: "block" }}>
                可直接全选复制并粘贴到爱发卡、发卡之家、微店等发卡平台的商品库存中！
              </small>
            </div>
          )}
        </div>

        {/* Right: Buy URL Settings */}
        <div
          style={{
            background: "rgba(23, 37, 34, 0.02)",
            border: "1px solid rgba(23, 37, 34, 0.08)",
            borderRadius: "10px",
            padding: "16px",
          }}
        >
          <h3 style={{ margin: "0 0 12px", fontSize: "14px", color: "var(--ink-primary)" }}>
            🛒 发卡平台在线购买链接设置
          </h3>
          <p style={{ margin: "0 0 12px", fontSize: "11.5px", color: "var(--ink-secondary)", lineHeight: "1.5" }}>
            配置后，用户在前端点击开通 VIP 时，可直接跳转到你的发卡商品链接购买拿卡密，买完直接在网站兑换！
          </p>

          <div style={{ marginBottom: "12px" }}>
            <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
              月卡卡密购买链接（¥6.9 商品地址）
            </label>
            <input
              type="url"
              value={monthBuyUrl}
              onChange={(e) => setMonthBuyUrl(e.target.value)}
              placeholder="https://..."
              style={{ width: "100%", padding: "6px 8px", fontSize: "12px" }}
            />
          </div>

          <div style={{ marginBottom: "12px" }}>
            <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
              永久 VIP 卡密购买链接（¥66 商品地址）
            </label>
            <input
              type="url"
              value={lifetimeBuyUrl}
              onChange={(e) => setLifetimeBuyUrl(e.target.value)}
              placeholder="https://..."
              style={{ width: "100%", padding: "6px 8px", fontSize: "12px" }}
            />
          </div>

          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", fontSize: "12px", color: "var(--ink-soft)", marginBottom: "4px" }}>
              购买说明 / 客服提示（选填）
            </label>
            <input
              type="text"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="例如：付款后页面自动发卡，复制卡密回本站即可激活"
              style={{ width: "100%", padding: "6px 8px", fontSize: "12px" }}
            />
          </div>

          <button
            type="button"
            className="primary-button"
            onClick={handleSaveSettings}
            disabled={savingSettings}
            style={{ width: "100%", padding: "8px 0", fontSize: "13px" }}
          >
            {savingSettings ? "正在保存…" : "保存购买链接配置"}
          </button>
        </div>
      </div>

      {notice && <p className="invite-notice" role="status" style={{ margin: "8px 0" }}>{notice}</p>}

      {/* Cards Table */}
      <div style={{ marginTop: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
          <h3 style={{ margin: 0, fontSize: "15px", color: "var(--ink-primary)" }}>
            📋 卡密库存与兑换记录（共 {total} 张）
          </h3>
          <div style={{ display: "flex", gap: "8px" }}>
            {/* Type filter */}
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                void fetchCards(1, statusFilter, e.target.value);
              }}
              style={{ fontSize: "11px", padding: "3px 6px" }}
            >
              <option value="all">全部类型</option>
              <option value="month">月卡 (30天)</option>
              <option value="lifetime">永久 VIP</option>
              <option value="custom">自定义</option>
            </select>

            {/* Status filter */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                void fetchCards(1, e.target.value, typeFilter);
              }}
              style={{ fontSize: "11px", padding: "3px 6px" }}
            >
              <option value="all">全部状态</option>
              <option value="unused">未使用 (在库)</option>
              <option value="used">已兑换</option>
              <option value="disabled">已作废</option>
            </select>
          </div>
        </div>

        {cards.length === 0 ? (
          <p className="admin-empty">暂无卡密记录，点击上方制卡工具快速生成卡密吧。</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="admin-table" style={{ width: "100%", fontSize: "12px" }}>
              <thead>
                <tr>
                  <th>卡密代码</th>
                  <th>类型</th>
                  <th>批次</th>
                  <th>状态</th>
                  <th>兑换用户</th>
                  <th>兑换时间</th>
                  <th>制卡时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontFamily: "monospace", fontSize: "12px", fontWeight: 700 }}>
                      {c.cardCode}
                    </td>
                    <td>
                      {c.cardType === "month" && <span style={{ color: "#8a5d0e" }}>月卡 (30天)</span>}
                      {c.cardType === "lifetime" && <span style={{ color: "var(--cinnabar)", fontWeight: 700 }}>永久 VIP</span>}
                      {c.cardType === "custom" && <span>自定义 ({c.durationDays}天)</span>}
                    </td>
                    <td style={{ fontSize: "11px", color: "var(--ink-soft)" }}>{c.batchNo || "—"}</td>
                    <td>
                      {c.status === "unused" && <span style={{ color: "#228b22", fontWeight: 600 }}>● 未使用 (库存)</span>}
                      {c.status === "used" && <span style={{ color: "#1677ff" }}>已兑换</span>}
                      {c.status === "disabled" && <span style={{ color: "var(--ink-soft)" }}>已作废</span>}
                    </td>
                    <td>{c.usedByUsername ? <strong>{c.usedByUsername}</strong> : "—"}</td>
                    <td>{formatTime(c.usedAt)}</td>
                    <td>{formatTime(c.createdAt)}</td>
                    <td>
                      {c.status === "unused" ? (
                        <button
                          type="button"
                          onClick={() => handleDisableCard(c.id, c.cardCode)}
                          style={{
                            fontSize: "11px",
                            padding: "2px 6px",
                            borderRadius: "4px",
                            border: "1px solid var(--cinnabar)",
                            color: "var(--cinnabar)",
                            background: "transparent",
                            cursor: "pointer",
                          }}
                        >
                          作废
                        </button>
                      ) : (
                        <span style={{ color: "var(--ink-soft)" }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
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
                    void fetchCards(p, statusFilter, typeFilter);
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
                    void fetchCards(p, statusFilter, typeFilter);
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
