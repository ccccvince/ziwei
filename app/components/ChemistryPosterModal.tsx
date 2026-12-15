"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ChemistryResult } from "../../lib/chemistry";
import { XIUYAO_27 } from "../../lib/xiuyao";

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
    const H = 1320;
    const scale = 2;
    const fontSerif = "'Source Han Serif SC', 'Noto Serif SC', 'Songti SC', 'STSong', serif";
    const fontKai = "'Kaiti SC', 'STKaiti', 'KaiTi', serif";
    const fontSans = "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";

    canvas.width = W * scale;
    canvas.height = H * scale;
    ctx.scale(scale, scale);

    // Parchment background
    ctx.fillStyle = "#f4f0e6";
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.5, 190, 20, W * 0.5, 190, 340);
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

    // Top kicker
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#aa8a54";
    ctx.font = `600 14px ${fontSans}`;
    ctx.fillText(`知 微  ·  二 十 七 星 宿 关 系 卡  ·  ${result.relationLabel}`, W / 2, 62);

    // Mini 27-mansion orbital ring with vermilion seal at center
    const cx = W / 2;
    const cy = 158;
    const outerR = 72;
    ctx.strokeStyle = "rgba(170, 138, 84, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.stroke();

    const leftIdx = result.xiuyao.left.mansion.index;
    const rightIdx = result.xiuyao.right.mansion.index;
    const angleOf = (i: number) => -Math.PI / 2 + (i * Math.PI * 2) / 27;
    const lx = cx + Math.cos(angleOf(leftIdx)) * outerR;
    const ly = cy + Math.sin(angleOf(leftIdx)) * outerR;
    const rx = cx + Math.cos(angleOf(rightIdx)) * outerR;
    const ry = cy + Math.sin(angleOf(rightIdx)) * outerR;

    // Connecting chord
    if (leftIdx !== rightIdx) {
      ctx.strokeStyle = "rgba(163, 71, 56, 0.55)";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 27 mansion ticks
    for (let i = 0; i < 27; i += 1) {
      const a = angleOf(i);
      const px = cx + Math.cos(a) * outerR;
      const py = cy + Math.sin(a) * outerR;
      const isLeft = i === leftIdx;
      const isRight = i === rightIdx;
      ctx.fillStyle = isLeft ? "#244a44" : isRight ? "#a34738" : "rgba(23, 37, 34, 0.24)";
      ctx.beginPath();
      ctx.arc(px, py, isLeft || isRight ? 5.5 : 2, 0, Math.PI * 2);
      ctx.fill();
      if (isLeft || isRight) {
        const tx = cx + Math.cos(a) * (outerR + 18);
        const ty = cy + Math.sin(a) * (outerR + 18);
        ctx.fillStyle = isLeft ? "#244a44" : "#a34738";
        ctx.font = `700 12px ${fontSerif}`;
        ctx.fillText(XIUYAO_27[i].name.replace("宿", ""), tx, ty);
      }
    }

    // Center vermilion seal
    const sealSize = 54;
    ctx.fillStyle = "#a34738";
    ctx.beginPath();
    ctx.roundRect(cx - sealSize / 2, cy - sealSize / 2, sealSize, sealSize, [6, 13, 6, 13]);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 249, 237, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#fff9ed";
    ctx.font = `bold 30px ${fontKai}`;
    ctx.fillText(result.seal, cx, cy + 2);

    // Main Xiuyao Title & Vibe
    ctx.fillStyle = "#172522";
    ctx.font = `700 30px ${fontSerif}`;
    ctx.fillText(result.archetypeTitle, W / 2, 266);

    ctx.fillStyle = "#a34738";
    ctx.font = `500 15.5px ${fontSans}`;
    ctx.fillText(`${result.archetypeSubtitle}  ·  相距 ${result.xiuyao.stepDistance} 宿`, W / 2, 298);

    // Directional role summary
    ctx.fillStyle = "#263532";
    ctx.font = `600 14.5px ${fontSans}`;
    const dirLines = wrapText(ctx, result.oneLiner, W - 120);
    dirLines.slice(0, 2).forEach((line, idx) => {
      ctx.fillText(line, W / 2, 332 + idx * 22);
    });

    // Dual Natal Mansion cards
    const cardY = 382;
    const cardW = 326;
    const cardH = 134;
    const drawPersona = (x: number, person: ChemistryResult["left"], accent: string) => {
      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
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
      ctx.font = `700 19px ${fontSerif}`;
      ctx.fillText(`${person.name.slice(0, 8)} · ${person.mansionName}`, x + 20, cardY + 32);

      ctx.fillStyle = accent;
      ctx.font = `700 13.5px ${fontSans}`;
      ctx.fillText(`关系角色：${person.xiuyaoRoleTitle}（${person.mansionFullName}）`, x + 20, cardY + 60);

      ctx.fillStyle = "#51605c";
      ctx.font = `12.5px ${fontSans}`;
      ctx.fillText(`${person.mansionQuadrant} · ${person.mansionArchetype}`, x + 20, cardY + 86);
      ctx.fillText(`八字日主：${person.stemTag}`, x + 20, cardY + 110);
    };
    drawPersona(52, result.left, "#244a44");
    drawPersona(W - 52 - cardW, result.right, "#a34738");

    ctx.textAlign = "center";
    ctx.fillStyle = "#aa8a54";
    ctx.font = `700 22px ${fontSerif}`;
    ctx.fillText("×", W / 2, cardY + cardH / 2);

    // 4 Style Dimensions bars
    let y = 542;
    ctx.fillStyle = "rgba(255, 255, 255, 0.54)";
    ctx.strokeStyle = "rgba(23, 37, 34, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(52, y, W - 104, 206, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#172522";
    ctx.font = `600 15px ${fontSerif}`;
    ctx.fillText(`星宿 × 五行双维刻度（${result.baziPairTitle}）`, 74, y + 28);

    result.dimensions.forEach((dim, idx) => {
      const rowY = y + 58 + idx * 36;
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

    // Highlights, Pitfalls & Tips
    y = 774;
    const drawSection = (title: string, items: string[], badgeColor: string, maxItems = 2) => {
      ctx.textAlign = "left";
      ctx.fillStyle = badgeColor;
      ctx.font = `700 15px ${fontSerif}`;
      ctx.fillText(title, 66, y);
      y += 26;

      ctx.fillStyle = "#263532";
      ctx.font = `13.5px ${fontSans}`;
      for (const item of items.slice(0, maxItems)) {
        const wrapped = wrapText(ctx, `· ${item}`, W - 136);
        for (const line of wrapped.slice(0, 2)) {
          ctx.fillText(line, 66, y);
          y += 22;
        }
        y += 5;
      }
      y += 10;
    };

    drawSection("✦ 宿缘高光", result.highlights, "#244a44", 2);
    drawSection("⚡ 容易踩的雷", result.pitfalls, "#a34738", 2);
    drawSection("🍵 双向相处锦囊", result.tips, "#8a6830", 2);

    // Footer
    ctx.strokeStyle = "rgba(23, 37, 34, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(56, H - 96);
    ctx.lineTo(W - 56, H - 96);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#172522";
    ctx.font = `600 14px ${fontSerif}`;
    ctx.fillText("知微 · ziwei.chanderaskhar.xyz/chemistry", 56, H - 68);
    ctx.fillStyle = "#51605c";
    ctx.font = `12px ${fontSans}`;
    ctx.fillText(
      referralCode
        ? `注册填写邀请码 ${referralCode}，双方各赠 3 天知微 VIP`
        : "依唐代《宿曜经》二十七星宿与八字本地演算 · 传统文化观察参考",
      56,
      H - 44,
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "#aa8a54";
    ctx.font = `600 13px ${fontSans}`;
    ctx.fillText("测测你和 TA 是安坏还是荣亲 ↗", W - 56, H - 58);

    setDataUrl(canvas.toDataURL("image/png"));
  }, [result, referralCode]);

  function download() {
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.download = `知微-星宿关系-${result.xiuyao.shortTag}-${result.left.name}x${result.right.name}.png`;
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
      <section className="account-dialog chemistry-poster-dialog" role="dialog" aria-modal="true" aria-label="二十七星宿关系海报预览">
        <button type="button" className="account-close" onClick={onClose} aria-label="关闭海报预览">
          ×
        </button>
        <div className="account-dialog-body chemistry-poster-body">
          <div className="chemistry-poster-head">
            <span className="section-kicker">长按或点击下载保存 · 适合发微信 / 小红书</span>
            <h3>二十七星宿关系海报 · {result.xiuyao.shortTag}</h3>
          </div>
          {dataUrl ? (
            <img src={dataUrl} alt="二十七星宿关系海报预览" className="chemistry-poster-img" />
          ) : (
            <div className="archive-loading">正在绘制宣纸星宿海报…</div>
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
