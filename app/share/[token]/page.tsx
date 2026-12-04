"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { createChart, type EngineChart, type ZiweiForm } from "../../../lib/ziwei/chart-engine";
import ZiweiGrid from "../../components/ZiweiGrid";

type SharePayload = {
  ok: true;
  chartType: string;
  label: string;
  form: ZiweiForm;
  expiresAt: string;
  creatorIsVip?: boolean;
  creatorReferralCode?: string | null;
};

type LoadState = "loading" | "ready" | "expired" | "missing" | "invalid" | "error";

export default function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [state, setState] = useState<LoadState>("loading");
  const [label, setLabel] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [chart, setChart] = useState<EngineChart | null>(null);
  const [creatorIsVip, setCreatorIsVip] = useState(false);
  const [creatorReferralCode, setCreatorReferralCode] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(`/api/share/${token}`, { cache: "no-store" });
        if (response.status === 410) {
          if (!cancelled) setState("expired");
          return;
        }
        if (response.status === 404 || response.status === 400) {
          if (!cancelled) setState("missing");
          return;
        }
        if (!response.ok) {
          if (!cancelled) setState("error");
          return;
        }
        const payload = await response.json() as SharePayload;
        if (!payload.ok) {
          if (!cancelled) setState("invalid");
          return;
        }
        const next = createChart(payload.form);
        if (cancelled) return;
        setLabel(payload.label);
        setExpiresAt(payload.expiresAt);
        setChart(next);
        setCreatorIsVip(Boolean(payload.creatorIsVip));
        setCreatorReferralCode(payload.creatorReferralCode ?? null);
        setState("ready");
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <main className="app-shell share-shell">
      <header className="site-header share-header">
        <Link className="brand" href="/" aria-label="知微首页">
          <span className="seal">微</span>
          <span><strong>知微</strong></span>
        </Link>
        <span className="share-header-note">命盘分享 · 只读</span>
        <Link className="header-mode-link share-back" href="/">返回知微</Link>
      </header>

      {state === "loading" && <p className="share-message">正在排盘…</p>}
      {state === "expired" && <ShareFallback title="这条分享链接已过期" note="分享最长保留 180 天，可请分享人重新生成链接。" />}
      {state === "missing" && <ShareFallback title="这条分享不存在" note="分享可能已被撤销，或链接复制不完整。" />}
      {state === "invalid" && <ShareFallback title="分享内容无法读取" note="这条分享的资料已损坏，请分享人重新生成。" />}
      {state === "error" && <ShareFallback title="暂时无法读取分享" note="网络或服务暂时不可用，请稍后再试。" />}

      {state === "ready" && chart && (
        <section className="share-stage">
          <div className="share-heading">
            <div>
              <span className="section-kicker">紫微命盘 · 分享</span>
              <h1>{label || "未命名命盘"}</h1>
              <p>由知微生成 · 本命盘 · {chart.solarDate} · {chart.gender}</p>
            </div>
          </div>
          {creatorIsVip && (
            <div className="share-vip-badge-row" style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              margin: "0 0 16px",
              padding: "10px 16px",
              borderRadius: "8px",
              background: "linear-gradient(135deg, rgba(201,151,43,0.18), rgba(184,115,51,0.08))",
              border: "1px solid rgba(201,151,43,0.45)",
              flexWrap: "wrap",
            }}>
              <span style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                fontWeight: 700,
                fontSize: "13px",
                color: "#8a5d0e",
                background: "rgba(201,151,43,0.25)",
                padding: "3px 10px",
                borderRadius: "16px",
                letterSpacing: "0.5px",
              }}>
                👑 由 知微 VIP 会员生成
              </span>
              <span style={{ fontSize: "12px", color: "var(--ink-soft)" }}>
                尊享每日 100 次高阶问盘 · 深度多模型交叉推理 · 双人八字/紫微合盘
              </span>
            </div>
          )}
          <div className="chart-scroll share-scroll" style={{ position: "relative" }}>
            {creatorIsVip && (
              <div style={{
                position: "absolute",
                top: "14px",
                right: "14px",
                padding: "4px 10px",
                borderRadius: "4px",
                background: "rgba(201,151,43,0.15)",
                border: "1px solid rgba(201,151,43,0.35)",
                fontSize: "11px",
                color: "#8a5d0e",
                fontWeight: 600,
                pointerEvents: "none",
                zIndex: 2,
              }}>
                知微 VIP 会员生成
              </div>
            )}
            <ZiweiGrid chart={chart} />
          </div>
          <div className="legend">
            <span><i className="legend-major" /> 主星</span>
            <span><i className="legend-minor" /> 辅星</span>
            <span><i className="legend-adjective" /> 杂曜</span>
            <span><i className="legend-mutagen" /> 生年四化</span>
            <small>命盘为公开分享内容 · {expiresAt ? `失效时间 ${new Date(expiresAt).toLocaleDateString("zh-CN")}` : ""}</small>
          </div>
          <div className={`share-cta${creatorIsVip ? " share-cta-vip" : ""}`} style={creatorIsVip ? {
            background: "linear-gradient(135deg, rgba(201,151,43,0.12), rgba(255,255,255,0.02))",
            border: "1px solid rgba(201,151,43,0.35)",
            borderRadius: "12px",
            padding: "20px",
          } : undefined}>
            {creatorIsVip ? (
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#8a5d0e", background: "rgba(201,151,43,0.2)", padding: "2px 8px", borderRadius: "12px" }}>
                    👑 知微 VIP 专享命盘
                  </span>
                  <strong style={{ fontSize: "15px" }}>这份命盘由 知微 VIP 会员 测算生成</strong>
                </div>
                <p style={{ margin: "6px 0 12px", fontSize: "13px", color: "var(--ink-soft)", lineHeight: "1.6" }}>
                  知微提供专业紫微斗数与八字排盘、<strong>双人合盘（感情匹配）</strong>、<strong>每日 100 次深度解读</strong>与多模型交叉推理。限时特惠：月卡 ¥6.9 / 永久买断 ¥66！
                </p>
                <Link
                  className="primary-button share-cta-button"
                  href={creatorReferralCode ? `/?ref=${encodeURIComponent(creatorReferralCode)}` : "/"}
                >
                  我也要测算 / 升级 VIP <span>→</span>
                </Link>
              </div>
            ) : (
              <>
                <p>这是别人分享给你的命盘。想自己排盘、合盘或问 AI，可以来知微。</p>
                <Link className="primary-button share-cta-button" href="/">打开知微排盘 <span>→</span></Link>
              </>
            )}
          </div>
          <p className="chat-disclaimer share-disclaimer">传统文化研究与自我观察用途。健康、法律、投资及重要人生决定请以专业意见与现实信息为准。</p>
        </section>
      )}
    </main>
  );
}

function ShareFallback({ title, note }: { title: string; note: string }) {
  return (
    <section className="share-stage">
      <div className="share-message-card">
        <span className="chat-orbit">微</span>
        <h1>{title}</h1>
        <p>{note}</p>
        <Link className="header-mode-link" href="/">返回知微</Link>
      </div>
    </section>
  );
}
