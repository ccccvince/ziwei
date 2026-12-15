"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ChemistryResult } from "../../lib/chemistry";

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let line = "";
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export default function ChemistryPosterModal({
  result,
  referralCode,
  onClose,
}: {
  result: ChemistryResult;
  referralCode?: string;
  onClose: () => void;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 780;
    const H = 1280;
    const scale = 2;
    const fontSerif = "'Source Han Serif SC', 'Noto Serif SC', 'Songti SC', 'STSong', serif";
    const fontKai = "'Kaiti SC', 'STKaiti', 'KaiTi', serif";
    const fontSans = "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";

    canvas.width = W * scale;
    canvas.height = H * scale;
    ctx.scale(scale, scale);

    // Warm parchment background with subtle glow
    ctx.fillStyle = "#f4f0e6";
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.16, 120, 10, W * 0.16, 120, 320);
    glow.addColorStop(0, "rgba(170, 138, 84, 0.16)");
    glow.addColorStop(1, "rgba(170, 138, 84, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Double Oriental frame
    ctx.strokeStyle = "rgba(170, 138, 84, 0.42)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.strokeStyle = "rgba(36, 74, 68, 0.55)";
    ctx.lineWidth = 1.8;
    ctx.strokeRect(26, 26, W - 52, H - 52);

    const drawCorner = (x: number, y: number, dx: number, dy: number) => {
      ctx.strokeStyle = "#aa8a54";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y + dy * 14);
      ctx.lineTo(x, y);
      ctx.lineTo(x + dx * 14, y);
      ctx.stroke();
    };
    drawCorner(30, 30, 1, 1);
    drawCorner(W - 30, 30, -1, 1);
    drawCorner(30, H - 30, 1, -1);
    drawCorner(W - 30, H - 30, -1, -1);

    // Top kicker & relation tag
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#aa8a54";
    ctx.font = `600 14px ${fontSans}`;
    ctx.fillText(`知 微  ·  相 处 化 学 反 应 卡  ·  ${result.relationLabel}`, W / 2, 66);

    // Vermilion seal
    const sealSize = 58;
    ctx.fillStyle = "#a34738";
    ctx.beginPath();
    ctx.roundRect(W / 2 - sealSize / 2, 92, sealSize, sealSize, [6, 14, 6, 14]);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 249, 237, 0.45)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#fff9ed";
    ctx.font = `bold 32px ${fontKai}`;
    ctx.fillText(result.seal, W / 2, 92 + sealSize / 2 + 2);

    // Archetype title & subtitle
    ctx.fillStyle = "#172522";
    ctx.font = `700 30px ${fontSerif}`;
    ctx.fillText(result.archetypeTitle, W / 2, 184);

    ctx.fillStyle = "#a34738";
    ctx.font = `500 16px ${fontSans}`;
    ctx.fillText(result.archetypeSubtitle, W / 2, 218);

    // One-liner quote
    ctx.fillStyle = "#51605c";
    ctx.font = `15px ${fontSans}`;
    const quoteLines = wrapText(ctx, `“${result.oneLiner}”`, W - 130);
    quoteLines.slice(0, 2).forEach((line, idx) => {
      ctx.fillText(line, W / 2, 250 + idx * 24);
    });

    // Dual persona cards
    const cardY = 306;
    const cardW = 326;
    const cardH = 128;
    const drawPersona = (x: number, person: ChemistryResult["left"], accent: string) => {
      ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
      ctx.strokeStyle = "rgba(23, 37, 34, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, cardY, cardW, cardH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.fillRect(x, cardY + 14, 4, cardH - 28);

      ctx.textAlign = "left";
      ctx.fillStyle = "#172522";
      ctx.font = `700 20px ${fontSerif}`;
      ctx.fillText(person.name.slice(0, 10), x + 20, cardY + 32);

      ctx.fillStyle = accent;
      ctx.font = `600 13px ${fontSans}`;
      ctx.fillText(person.roleTitle, x + 20, cardY + 60);

      ctx.fillStyle = "#51605c";
      ctx.font = `13px ${fontSans}`;
      ctx.fillText(`${person.stemTag} · ${person.seasonTag}`, x + 20, cardY + 86);
      ctx.fillText(person.ziweiStarLabel, x + 20, cardY + 108);
    };
    drawPersona(52, result.left, "#244a44");
    drawPersona(W - 52 - cardW, result.right, "#a34738");

    // Center "×"
    ctx.textAlign = "center";
    ctx.fillStyle = "#aa8a54";
    ctx.font = `700 22px ${fontSerif}`;
    ctx.fillText("×", W / 2, cardY + cardH / 2);

    // 4 Chemistry Dimensions bars
    let y = 464;
    ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
    ctx.strokeStyle = "rgba(23, 37, 34, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(52, y, W - 104, 214, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#172522";
    ctx.font = `600 15px ${fontSerif}`;
    ctx.fillText("四维相处风格刻度", 74, y + 28);

    result.dimensions.forEach((dim, idx) => {
      const rowY = y + 60 + idx * 38;
      ctx.fillStyle = "#172522";
      ctx.font = `600 14px ${fontSans}`;
      ctx.textAlign = "left";
      ctx.fillText(dim.label, 74, rowY);

      const barX = 160;
      const barW = 468;
      ctx.fillStyle = "rgba(23, 37, 34, 0.1)";
      ctx.beginPath();
      ctx.roundRect(barX, rowY - 6, barW, 12, 6);
      ctx.fill();

      ctx.fillStyle = dim.key === "spark" ? "#a34738" : dim.key === "complement" ? "#aa8a54" : "#244a44";
      ctx.beginPath();
      ctx.roundRect(barX, rowY - 6, Math.round((barW * dim.value) / 100), 12, 6);
      ctx.fill();

      ctx.textAlign = "right";
      ctx.fillStyle = "#172522";
      ctx.font = `700 14px ${fontSans}`;
      ctx.fillText(`${dim.value}`, W - 74, rowY);
    });

    // Highlights, Pitfalls & Tips blocks
    y = 702;
    const drawSection = (title: string, items: string[], badgeColor: string, maxItems = 2) => {
      const startY = y;
      ctx.textAlign = "left";
      ctx.fillStyle = badgeColor;
      ctx.font = `700 15px ${fontSerif}`;
      ctx.fillText(title, 66, startY);
      y += 26;

      ctx.fillStyle = "#263532";
      ctx.font = `14px ${fontSans}`;
      for (const item of items.slice(0, maxItems)) {
        const wrapped = wrapText(ctx, `· ${item}`, W - 136);
        for (const line of wrapped.slice(0, 2)) {
          ctx.fillText(line, 66, y);
          y += 22;
        }
        y += 6;
      }
      y += 12;
    };

    drawSection("✦ 默契高光", result.highlights, "#244a44", 2);
    drawSection("⚡ 容易踩的小坑", result.pitfalls, "#a34738", 2);
    drawSection("🍵 相处锦囊", result.tips, "#8a6830", 2);

    // Footer
    ctx.strokeStyle = "rgba(23, 37, 34, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(56, H - 102);
    ctx.lineTo(W - 56, H - 102);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#172522";
    ctx.font = `600 14px ${fontSerif}`;
    ctx.fillText("知微 · ziwei.chanderaskhar.xyz/chemistry", 56, H - 72);
    ctx.fillStyle = "#51605c";
    ctx.font = `12px ${fontSans}`;
    ctx.fillText(
      referralCode
        ? `注册填写邀请码 ${referralCode}，双方各赠 3 天知微 VIP`
        : "传统文化与相处风格观察参考 · 非宿命结论",
      56,
      H - 48,
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "#aa8a54";
    ctx.font = `600 13px ${fontSans}`;
    ctx.fillText("免费测你们的相处化学反应 ↗", W - 56, H - 62);

    setDataUrl(canvas.toDataURL("image/png"));
  }, [result, referralCode]);

  function download() {
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.download = `知微-相处化学反应卡-${result.left.name}x${result.right.name}.png`;
    link.href = dataUrl;
    link.click();
  }

  return createPortal(
    <div
      className="account-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.currentTarget === e.target) onClose();
      }}
    >
      <section className="account-dialog chemistry-poster-dialog" role="dialog" aria-modal="true" aria-label="相处化学反应海报预览">
        <button type="button" className="account-close" onClick={onClose} aria-label="关闭海报预览">
          ×
        </button>
        <div className="account-dialog-body chemistry-poster-body">
          <div className="chemistry-poster-head">
            <span className="section-kicker">长按或点击下载保存 · 适合发微信 / 小红书</span>
            <h3>相处化学反应海报</h3>
          </div>
          {dataUrl ? (
            <img src={dataUrl} alt="相处化学反应海报预览" className="chemistry-poster-img" />
          ) : (
            <div className="archive-loading">正在绘制宣纸海报…</div>
          )}
          <div className="chemistry-poster-actions">
            <button type="button" className="timeline-cancel-btn" onClick={onClose}>关闭</button>
            <button type="button" className="timeline-save-btn" onClick={download} disabled={!dataUrl}>
              下载高清海报 (PNG)
            </button>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
