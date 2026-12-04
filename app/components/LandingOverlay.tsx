"use client";

import { useEffect } from "react";

export default function LandingOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const starNodes = Array.from({ length: 12 }, (_, index) => {
    const angle = (index * 30 - 90) * Math.PI / 180;
    const x = 300 + Math.cos(angle) * 288, y = 300 + Math.sin(angle) * 288;
    return <circle key={`star-${index}`} cx={x} cy={y} r="2.6" fill="rgba(170,138,84,.62)" />;
  });
  const palaceDots = Array.from({ length: 12 }, (_, index) => {
    const angle = (index * 30 - 90) * Math.PI / 180;
    const x = 300 + Math.cos(angle) * 176, y = 300 + Math.sin(angle) * 176;
    return <circle key={`palace-${index}`} cx={x} cy={y} r="2" fill="rgba(36,74,68,.32)" />;
  });

  return (
    <div className="landing-overlay" role="dialog" aria-modal="true" aria-label="知微介绍">
      <div className="landing-art" aria-hidden="true">
        <div className="landing-glow" />
        <svg viewBox="0 0 600 600" className="landing-chart-ring">
          <circle cx="300" cy="300" r="288" fill="none" stroke="rgba(36,74,68,.14)" strokeWidth="1" />
          <circle cx="300" cy="300" r="252" fill="none" stroke="rgba(36,74,68,.1)" strokeWidth="1" />
          <circle cx="300" cy="300" r="176" fill="none" stroke="rgba(36,74,68,.1)" strokeWidth="1" />
          <circle cx="300" cy="300" r="120" fill="none" stroke="rgba(170,138,84,.16)" strokeWidth="1" />
          <circle cx="300" cy="300" r="88" fill="none" stroke="rgba(170,138,84,.24)" strokeWidth="1" />
          {Array.from({ length: 12 }, (_, index) => {
            const angle = (index * 30 - 90) * Math.PI / 180;
            const x1 = 300 + Math.cos(angle) * 176, y1 = 300 + Math.sin(angle) * 176;
            const x2 = 300 + Math.cos(angle) * 288, y2 = 300 + Math.sin(angle) * 288;
            return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(36,74,68,.1)" strokeWidth="1" />;
          })}
          {Array.from({ length: 4 }, (_, index) => {
            const angle = (index * 90 - 90) * Math.PI / 180;
            const x = 300 + Math.cos(angle) * 288, y = 300 + Math.sin(angle) * 288;
            const x2 = 300 - Math.cos(angle) * 288, y2 = 300 - Math.sin(angle) * 288;
            return <line key={index} x1={x} y1={y} x2={x2} y2={y2} stroke="rgba(170,138,84,.28)" strokeWidth="1" />;
          })}
          {palaceDots}
          {starNodes}
          <circle cx="300" cy="300" r="3" fill="rgba(163,71,56,.55)" />
          <circle cx="300" cy="300" r="9" fill="none" stroke="rgba(163,71,56,.3)" strokeWidth="1" />
        </svg>
      </div>

      <button type="button" className="landing-close" onClick={onClose} aria-label="关闭介绍">×</button>

      <div className="landing-body">
        <div className="landing-hero">
          <span className="landing-seal" aria-hidden="true">微</span>
          <h1>知微</h1>
          <p className="landing-motto">见微知著 · 以古法观今事</p>
          <span className="landing-divider" aria-hidden="true" />
          <p className="landing-sub">紫微斗数 · 四柱八字 · 周易起卦，三种传统术数工具与 AI 解读，都在这里。</p>
        </div>

        <div className="landing-features">
          <article>
            <span className="landing-feature-mark">紫</span>
            <h3>紫微斗数</h3>
            <p>十二宫命盘，倪海厦体系为主、三合派为补；安星、换年、子时口径均可复核。</p>
          </article>
          <article>
            <span className="landing-feature-mark">八</span>
            <h3>四柱八字</h3>
            <p>节气换年、真太阳时校正，十神与大运流年同看，不出无依据的断语。</p>
          </article>
          <article>
            <span className="landing-feature-mark">易</span>
            <h3>周易起卦</h3>
            <p>三枚铜钱起卦，本卦动爻变卦一目了然，卦爻辞与卦图分开引用。</p>
          </article>
        </div>

        <button type="button" className="landing-cta" onClick={onClose}>开始排盘 <span>→</span></button>

        <p className="landing-note">排盘计算在你的浏览器本地完成，生辰信息不会自动上传；AI 解读只接收命盘摘要与你的问题。</p>
      </div>
    </div>
  );
}
