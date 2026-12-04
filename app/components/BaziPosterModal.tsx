"use client";

import { useEffect, useRef, useState } from "react";
import type { BaziChart, BaziForm } from "../../lib/bazi/calculate";

const ELEMENT_COLORS: Record<string, string> = {
  木: "#2d6d63", // 松绿
  火: "#c04838", // 朱砂
  土: "#aa7c38", // 赭石
  金: "#b8860b", // 泥金
  水: "#2a5270", // 黛蓝
};

export default function BaziPosterModal({
  chart,
  form,
  isVip,
  onClose,
}: {
  chart: BaziChart;
  form: BaziForm;
  isVip?: boolean;
  onClose: () => void;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvasRef.current = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Retina 2.5x scale
    const W = 880;
    const H = 1220;
    const scale = 2.5;
    const fontTitle = "'Songti SC', 'STSong', serif";
    const fontKaiti = "'STKaiti', 'KaiTi', serif";
    const fontSans = "'PingFang SC', sans-serif";
    canvas.width = W * scale;
    canvas.height = H * scale;
    ctx.scale(scale, scale);

    // Background paper
    ctx.fillStyle = "#f3efe6";
    ctx.fillRect(0, 0, W, H);

    // Outer double border
    ctx.strokeStyle = "rgba(170, 138, 84, 0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(16, 16, W - 32, H - 32);

    ctx.strokeStyle = "rgba(36, 74, 68, 0.6)";
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, W - 44, H - 44);

    // Corner decorative accents
    const drawCorner = (x: number, y: number, dx: number, dy: number) => {
      ctx.strokeStyle = "#aa8a54";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y + dy * 14);
      ctx.lineTo(x, y);
      ctx.lineTo(x + dx * 14, y);
      ctx.stroke();
    };
    drawCorner(26, 26, 1, 1);
    drawCorner(W - 26, 26, -1, 1);
    drawCorner(26, H - 26, 1, -1);
    drawCorner(W - 26, H - 26, -1, -1);

    // Header seal
    const sealX = W / 2 - 20;
    const sealY = 44;
    const sealSize = 40;
    ctx.fillStyle = "#a34738";
    ctx.beginPath();
    ctx.roundRect(sealX, sealY, sealSize, sealSize, [4, 10, 4, 10]);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 249, 237, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sealX + 3, sealY + 3, sealSize - 6, sealSize - 6);

    ctx.fillStyle = "#fff9ed";
    ctx.font = `bold 20px ${fontKaiti}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("知", W / 2, sealY + sealSize / 2);

    // Title
    ctx.fillStyle = "#172522";
    ctx.font = `500 28px ${fontTitle}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const nameText = form.name ? `${form.name} · 四柱八字` : "四柱八字命盘";
    ctx.fillText(nameText, W / 2, 118);

    // Subtitle & Solar/Lunar details
    ctx.fillStyle = "#63706b";
    ctx.font = `12px ${fontSans}`;
    ctx.fillText(
      `性别：${form.gender}　公历：${chart.solarDate}　农历：${chart.lunarDate}`,
      W / 2,
      142,
    );
    if (chart.correctedTime) {
      ctx.fillStyle = "#8a7556";
      ctx.font = `11.5px ${fontSans}`;
      ctx.fillText(`时辰考证：${chart.correctedTime}`, W / 2, 160);
    }

    // Divider line
    ctx.strokeStyle = "rgba(170, 138, 84, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, 178);
    ctx.lineTo(W - 48, 178);
    ctx.stroke();

    // Day Master Banner
    const dmBoxX = 48;
    const dmBoxY = 192;
    const dmBoxW = W - 96;
    const dmBoxH = 50;
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.strokeStyle = "rgba(36, 74, 68, 0.15)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(dmBoxX, dmBoxY, dmBoxW, dmBoxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#172522";
    ctx.font = `600 15px ${fontTitle}`;
    ctx.textAlign = "left";
    ctx.fillText("【命局核心】", dmBoxX + 16, dmBoxY + 31);

    ctx.fillStyle = ELEMENT_COLORS[chart.dayMaster.element] || "#172522";
    ctx.font = `bold 15px ${fontTitle}`;
    ctx.fillText(
      `日主：${chart.dayMaster.yinYang}${chart.dayMaster.element}（${chart.dayMaster.gan}）`,
      dmBoxX + 104,
      dmBoxY + 31,
    );

    ctx.fillStyle = "#55645e";
    ctx.font = `13px ${fontSans}`;
    ctx.fillText(
      `月令：${chart.monthCommand.season}${chart.monthCommand.zhi}月（${chart.monthCommand.element}）　大运：${chart.luck.direction}`,
      dmBoxX + 276,
      dmBoxY + 31,
    );

    // Four Pillars Grid
    const pillarTop = 260;
    const pillarH = 340;
    const pillarGap = 16;
    const pillarW = (W - 96 - pillarGap * 3) / 4;

    chart.pillars.forEach((pillar, i) => {
      const px = 48 + i * (pillarW + pillarGap);
      const isDay = pillar.key === "day";

      // Card box
      ctx.fillStyle = isDay ? "rgba(240, 232, 218, 0.75)" : "rgba(255, 255, 255, 0.55)";
      ctx.strokeStyle = isDay ? "rgba(163, 71, 56, 0.45)" : "rgba(36, 74, 68, 0.18)";
      ctx.lineWidth = isDay ? 1.5 : 1;
      ctx.beginPath();
      ctx.roundRect(px, pillarTop, pillarW, pillarH, 6);
      ctx.fill();
      ctx.stroke();

      // Pillar Head
      ctx.fillStyle = isDay ? "#a34738" : "#244a44";
      ctx.font = `bold 14px ${fontTitle}`;
      ctx.textAlign = "center";
      ctx.fillText(pillar.label, px + pillarW / 2, pillarTop + 28);

      ctx.fillStyle = "#7a8a84";
      ctx.font = `500 12px ${fontSans}`;
      ctx.fillText(pillar.tenGod, px + pillarW / 2, pillarTop + 48);

      // Dividing dot line
      ctx.strokeStyle = "rgba(36, 74, 68, 0.12)";
      ctx.beginPath();
      ctx.moveTo(px + 14, pillarTop + 60);
      ctx.lineTo(px + pillarW - 14, pillarTop + 60);
      ctx.stroke();

      // Large Gan
      const ganColor = ELEMENT_COLORS[pillar.ganElement] || "#172522";
      ctx.fillStyle = ganColor;
      ctx.font = `bold 44px 'STKaiti', 'KaiTi', ${fontTitle}`;
      ctx.fillText(pillar.gan, px + pillarW / 2, pillarTop + 112);

      // Large Zhi
      const zhiColor = ELEMENT_COLORS[pillar.zhiElement] || "#172522";
      ctx.fillStyle = zhiColor;
      ctx.font = `bold 44px 'STKaiti', 'KaiTi', ${fontTitle}`;
      ctx.fillText(pillar.zhi, px + pillarW / 2, pillarTop + 168);

      // Hidden Stems Section
      ctx.fillStyle = "#63706b";
      ctx.font = `11.5px ${fontSans}`;
      ctx.fillText("藏干", px + pillarW / 2, pillarTop + 196);

      pillar.hiddenStems.forEach((stem, sIndex) => {
        const hY = pillarTop + 216 + sIndex * 18;
        const stemColor = ELEMENT_COLORS[pillar.hiddenElements[sIndex]] || "#172522";
        ctx.fillStyle = stemColor;
        ctx.font = `bold 12.5px ${fontTitle}`;
        ctx.textAlign = "right";
        ctx.fillText(stem, px + pillarW / 2 - 3, hY);

        ctx.fillStyle = "#7a8a84";
        ctx.font = `11.5px ${fontSans}`;
        ctx.textAlign = "left";
        ctx.fillText(pillar.hiddenTenGods[sIndex] || "", px + pillarW / 2 + 5, hY);
      });

      // Bottom Meta (NaYin, Growth, XunKong)
      ctx.textAlign = "center";
      ctx.fillStyle = "#63706b";
      ctx.font = `11.5px ${fontSans}`;
      ctx.fillText(`纳音 · ${pillar.naYin}`, px + pillarW / 2, pillarTop + 280);
      ctx.fillText(`长生 · ${pillar.growthStage}`, px + pillarW / 2, pillarTop + 298);
      ctx.fillText(`旬空 · ${pillar.xunKong}`, px + pillarW / 2, pillarTop + 316);
    });

    // Five Elements Distribution Section
    const elementTop = 624;
    const elemBoxW = W - 96;
    const elemBoxH = 150;
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.strokeStyle = "rgba(36, 74, 68, 0.15)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(48, elementTop, elemBoxW, elemBoxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#172522";
    ctx.font = `600 14px ${fontTitle}`;
    ctx.textAlign = "left";
    ctx.fillText("五行能量分布（字面与藏干权重）", 66, elementTop + 28);

    // Five Element horizontal bars
    const barAreaX = 66;
    const barAreaY = elementTop + 48;
    const barW = (elemBoxW - 36) / 5;

    chart.elements.forEach((item, index) => {
      const bx = barAreaX + index * barW;
      const elemCol = ELEMENT_COLORS[item.name] || "#244a44";

      // Element circle dot
      ctx.fillStyle = elemCol;
      ctx.beginPath();
      ctx.arc(bx + 10, barAreaY + 14, 5, 0, Math.PI * 2);
      ctx.fill();

      // Element text
      ctx.fillStyle = "#172522";
      ctx.font = `bold 13px ${fontTitle}`;
      ctx.textAlign = "left";
      ctx.fillText(item.name, bx + 22, barAreaY + 18);

      // Percentage
      ctx.fillStyle = elemCol;
      ctx.font = `bold 15px ${fontSans}`;
      ctx.fillText(`${item.percent}%`, bx + 50, barAreaY + 18);

      // Mini bar container
      const trackW = barW - 24;
      ctx.fillStyle = "rgba(36, 74, 68, 0.08)";
      ctx.beginPath();
      ctx.roundRect(bx + 8, barAreaY + 30, trackW, 6, 3);
      ctx.fill();

      // Mini bar fill
      const fillW = Math.max(2, (trackW * item.percent) / 100);
      ctx.fillStyle = elemCol;
      ctx.beginPath();
      ctx.roundRect(bx + 8, barAreaY + 30, fillW, 6, 3);
      ctx.fill();
    });

    // Relations text
    ctx.fillStyle = "#63706b";
    ctx.font = `12px ${fontSans}`;
    ctx.textAlign = "left";
    const relText = chart.relations.length
      ? `干支合冲刑害：${chart.relations.slice(0, 5).join("；")}`
      : "四柱之间未检出需单列的合冲刑害，结构平和。";
    ctx.fillText(relText, 66, elementTop + 120);

    // Luck Cycle (大运) Section
    const luckTop = 794;
    const luckBoxH = 175;
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.strokeStyle = "rgba(36, 74, 68, 0.15)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(48, luckTop, elemBoxW, luckBoxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#172522";
    ctx.font = `600 14px ${fontTitle}`;
    ctx.textAlign = "left";
    ctx.fillText(`大运排盘 · ${chart.luck.startText}（${chart.luck.direction}）`, 66, luckTop + 28);

    // Up to 8 luck pillars
    const luckItems = (chart.luck.items || []).slice(0, 8);
    if (luckItems.length > 0) {
      const luckColW = (elemBoxW - 36) / luckItems.length;
      luckItems.forEach((luck, index) => {
        const lx = 66 + index * luckColW;
        const isCurrent = chart.targetYear?.activeLuck?.ganZhi === luck.ganZhi;

        if (isCurrent) {
          ctx.fillStyle = "rgba(163, 71, 56, 0.12)";
          ctx.strokeStyle = "#a34738";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(lx + 2, luckTop + 42, luckColW - 4, 110, 4);
          ctx.fill();
          ctx.stroke();
        }

        ctx.textAlign = "center";
        ctx.fillStyle = isCurrent ? "#a34738" : "#63706b";
        ctx.font = `11.5px ${fontSans}`;
        ctx.fillText(`${luck.startAge}–${luck.endAge}岁`, lx + luckColW / 2, luckTop + 60);

        ctx.fillStyle = isCurrent ? "#a34738" : "#172522";
        ctx.font = `bold 20px 'STKaiti', 'KaiTi', ${fontTitle}`;
        ctx.fillText(luck.ganZhi, lx + luckColW / 2, luckTop + 96);

        ctx.fillStyle = "#7a8a84";
        ctx.font = `11px ${fontSans}`;
        ctx.fillText(`${luck.startYear}`, lx + luckColW / 2, luckTop + 128);
        ctx.fillText(`${luck.endYear}`, lx + luckColW / 2, luckTop + 142);
      });
    }

    // Disclaimer & Footer
    ctx.strokeStyle = "rgba(170, 138, 84, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, 1000);
    ctx.lineTo(W - 48, 1000);
    ctx.stroke();

    if (isVip) {
      const badgeText = "👑 由 知微 VIP 会员生成";
      ctx.font = `bold 12px ${fontTitle}`;
      const badgeW = ctx.measureText(badgeText).width + 24;
      const badgeX = (W - badgeW) / 2;
      const badgeY = 964;
      ctx.fillStyle = "rgba(201, 151, 43, 0.12)";
      ctx.strokeStyle = "rgba(201, 151, 43, 0.6)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, 24, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#8a5d0e";
      ctx.textAlign = "center";
      ctx.fillText(badgeText, W / 2, badgeY + 16);
    }

    ctx.fillStyle = "#8a7556";
    ctx.font = `11.5px ${fontSans}`;
    ctx.textAlign = "center";
    ctx.fillText(
      "传统文化研究与自我认知用途 · 排盘计算完全在本机完成 · 生辰信息不上传",
      W / 2,
      1032,
    );

    ctx.fillStyle = "#63706b";
    ctx.font = `12px ${fontSans}`;
    ctx.fillText("知微 · 传统四柱八字与五行学说研习", W / 2, 1056);

    // Save data URL
    setDataUrl(canvas.toDataURL("image/png"));
  }, [chart, form, isVip]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    const fileName = form.name ? `${form.name}_八字命盘海报.png` : "知微_八字命盘海报.png";
    a.download = fileName;
    a.click();
  };

  return (
    <div className="poster-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="八字命盘海报预览">
      <div className="poster-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="poster-header">
          <div>
            <h3>八字命盘高清长图</h3>
            <small>古典宣纸底色 · 包含四柱十神、藏干纳音、五行结构与大运</small>
          </div>
          <button type="button" className="poster-close" onClick={onClose} aria-label="关闭预览">×</button>
        </div>

        <div className="poster-preview-container">
          {dataUrl ? (
            <img src={dataUrl} alt="八字命盘海报长图预览" className="poster-preview-image" />
          ) : (
            <div className="poster-loading">正在绘制高清八字长图…</div>
          )}
        </div>

        <div className="poster-actions">
          <button type="button" className="poster-download-btn" onClick={handleDownload} disabled={!dataUrl}>
            保存高清长图（PNG）
          </button>
          <button type="button" className="poster-cancel-btn" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
