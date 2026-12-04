"use client";

import { useEffect, useRef, useState } from "react";
import { GRID_POSITION, type EngineChart, type ZiweiForm } from "../../lib/ziwei/chart-engine";
import { displayPalaceName } from "../../lib/ziwei/palace-names";

export default function ChartPosterModal({
  chart,
  form,
  isVip,
  onClose,
}: {
  chart: EngineChart;
  form: ZiweiForm;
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

    // Retina 2.5x scale for crisp text
    const W = 920;
    const H = 1140;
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

    // Subtle paper pattern border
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
    ctx.stroke();

    ctx.fillStyle = "#fff9ed";
    ctx.font = `bold 22px 'STKaiti', 'KaiTi', ${fontTitle}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("微", sealX + sealSize / 2, sealY + sealSize / 2 + 1);

    // Brand Title
    ctx.fillStyle = "#172522";
    ctx.font = `600 24px ${fontTitle}`;
    ctx.fillText("知微 · 紫微斗数命盘", W / 2, 114);

    // Subtitle / motto
    ctx.fillStyle = "#aa8a54";
    ctx.font = `12px ${fontSans}`;
    ctx.fillText("见 微 知 著 · 以 古 法 观 今 事", W / 2, 138);

    // Person Information Header Block
    const infoY = 158;
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.strokeStyle = "rgba(23, 37, 34, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(40, infoY, W - 80, 72, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#172522";
    ctx.font = `13px ${fontSans}`;
    ctx.textAlign = "left";

    const labelName = form.name ? form.name.trim() : "命主";
    ctx.fillText(`命盘称呼：${labelName}`, 58, infoY + 26);
    ctx.fillText(`性别：${chart.gender}`, 270, infoY + 26);
    ctx.fillText(`五行局：${chart.fiveElementsClass}`, 400, infoY + 26);
    ctx.fillText(`命主：${chart.soul}`, 580, infoY + 26);
    ctx.fillText(`身主：${chart.body}`, 740, infoY + 26);

    ctx.fillStyle = "#51605c";
    ctx.font = `12px ${fontSans}`;
    ctx.fillText(`公历：${chart.solarDate}`, 58, infoY + 52);
    ctx.fillText(`农历：${chart.lunarDate}`, 270, infoY + 52);
    ctx.fillText(`四柱：${chart.chineseDate} ${chart.timeRange}`, 580, infoY + 52);

    // 4x4 Chart Grid coordinates
    const gridX = 40;
    const gridY = 244;
    const gridW = W - 80; // 840
    const gridH = 760;
    const cellW = gridW / 4; // 210
    const cellH = gridH / 4; // 190

    // Grid outer border
    ctx.strokeStyle = "#172522";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(gridX, gridY, gridW, gridH);

    // Draw palaces
    chart.palaces.forEach((palace) => {
      const pos = GRID_POSITION[palace.earthlyBranch];
      if (!pos) return;
      const cX = gridX + (pos.gridColumn - 1) * cellW;
      const cY = gridY + (pos.gridRow - 1) * cellH;

      // Cell border
      ctx.strokeStyle = "rgba(23, 37, 34, 0.4)";
      ctx.lineWidth = 1;
      ctx.strokeRect(cX, cY, cellW, cellH);

      // Light cell background
      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      ctx.fillRect(cX + 1, cY + 1, cellW - 2, cellH - 2);

      // Palace Name (top left)
      const pDisplayName = displayPalaceName(palace.name);
      ctx.fillStyle = "#172522";
      ctx.font = `bold 15px ${fontTitle}`;
      ctx.textAlign = "left";
      ctx.fillText(pDisplayName, cX + 10, cY + 24);

      // Body palace badge
      if (palace.isBodyPalace) {
        ctx.fillStyle = "#a34738";
        ctx.beginPath();
        ctx.roundRect(cX + 10 + ctx.measureText(pDisplayName).width + 6, cY + 11, 20, 16, 8);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = `bold 9.5px ${fontSans}`;
        ctx.fillText("身", cX + 10 + ctx.measureText(pDisplayName).width + 11.5, cY + 23);
      }

      // Heavenly Stem + Earthly Branch (top right)
      ctx.fillStyle = "#51605c";
      ctx.font = `13px ${fontKaiti}`;
      ctx.textAlign = "right";
      ctx.fillText(`${palace.heavenlyStem}${palace.earthlyBranch}`, cX + cellW - 10, cY + 24);

      // Major Stars (Cinnabar bold)
      let starY = cY + 48;
      ctx.textAlign = "left";

      if (palace.majorStars.length === 0) {
        ctx.fillStyle = "#8b918c";
        ctx.font = `12px ${fontKaiti}`;
        ctx.fillText("空宫", cX + 10, starY);
        starY += 22;
      } else {
        palace.majorStars.forEach((star) => {
          ctx.fillStyle = "#a34738";
          ctx.font = `bold 14px ${fontTitle}`;
          ctx.fillText(star.name, cX + 10, starY);

          let offset = cX + 10 + ctx.measureText(star.name).width + 3;
          if (star.brightness) {
            ctx.fillStyle = "#aa8a54";
            ctx.font = `10px ${fontSans}`;
            ctx.fillText(star.brightness, offset, starY);
            offset += ctx.measureText(star.brightness).width + 3;
          }
          if (star.mutagen) {
            ctx.fillStyle = "#a34738";
            ctx.beginPath();
            ctx.arc(offset + 7, starY - 4, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.font = `bold 8px ${fontSans}`;
            ctx.textAlign = "center";
            ctx.fillText(star.mutagen, offset + 7, starY - 1);
            ctx.textAlign = "left";
          }
          starY += 20;
        });
      }

      // Minor Stars (Dark Green)
      starY = Math.max(starY, cY + 98);
      const minorStarNames = palace.minorStars.slice(0, 6).map((s) => s.name);
      if (minorStarNames.length > 0) {
        ctx.fillStyle = "#244a44";
        ctx.font = `12px ${fontSans}`;
        ctx.fillText(minorStarNames.slice(0, 3).join("  "), cX + 10, starY);
        if (minorStarNames.length > 3) {
          ctx.fillText(minorStarNames.slice(3, 6).join("  "), cX + 10, starY + 18);
        }
      }

      // Decadal Range (bottom)
      ctx.fillStyle = "#51605c";
      ctx.font = `11px ${fontSans}`;
      ctx.textAlign = "left";
      ctx.fillText(`大限 ${palace.decadal.range[0]}–${palace.decadal.range[1]} 岁`, cX + 10, cY + cellH - 10);
    });

    // Center Box (Cols 2-3, Rows 2-3)
    const centerBoxX = gridX + cellW;
    const centerBoxY = gridY + cellH;
    const centerBoxW = cellW * 2;
    const centerBoxH = cellH * 2;

    ctx.fillStyle = "rgba(247, 243, 235, 0.95)";
    ctx.fillRect(centerBoxX, centerBoxY, centerBoxW, centerBoxH);
    ctx.strokeStyle = "rgba(23, 37, 34, 0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(centerBoxX, centerBoxY, centerBoxW, centerBoxH);

    // Decorative inner box
    ctx.strokeStyle = "rgba(170, 138, 84, 0.4)";
    ctx.lineWidth = 1;
    ctx.strokeRect(centerBoxX + 12, centerBoxY + 12, centerBoxW - 24, centerBoxH - 24);

    // Center content
    ctx.fillStyle = "#172522";
    ctx.textAlign = "center";
    ctx.font = `600 20px ${fontTitle}`;
    ctx.fillText(`${labelName} 之命盘`, centerBoxX + centerBoxW / 2, centerBoxY + 54);

    ctx.fillStyle = "#a34738";
    ctx.font = `500 12px ${fontSans}`;
    ctx.fillText(`${chart.gender} · ${chart.fiveElementsClass} · ${chart.timeRange}`, centerBoxX + centerBoxW / 2, centerBoxY + 84);

    ctx.strokeStyle = "rgba(170, 138, 84, 0.3)";
    ctx.beginPath();
    ctx.moveTo(centerBoxX + 40, centerBoxY + 106);
    ctx.lineTo(centerBoxX + centerBoxW - 40, centerBoxY + 106);
    ctx.stroke();

    ctx.fillStyle = "#172522";
    ctx.textAlign = "left";
    ctx.font = `500 13.5px ${fontTitle}`;
    const lineX = centerBoxX + 60;
    ctx.fillText(`四柱八字：${chart.chineseDate}`, lineX, centerBoxY + 140);
    ctx.fillText(`公历生辰：${chart.solarDate}`, lineX, centerBoxY + 172);
    ctx.fillText(`农历生辰：${chart.lunarDate}`, lineX, centerBoxY + 204);
    ctx.fillText(`命主星：${chart.soul}    身主星：${chart.body}`, lineX, centerBoxY + 236);
    ctx.fillText(`排盘基准：${chart.timeBasis || "真太阳时校正"}`, lineX, centerBoxY + 268);

    ctx.fillStyle = "#51605c";
    ctx.font = `11.5px ${fontSans}`;
    ctx.textAlign = "center";
    ctx.fillText("通行三合为主 · 传承倪师天纪法理", centerBoxX + centerBoxW / 2, centerBoxY + 320);

    // Footer copyright & link
    const footerY = H - 56;
    ctx.strokeStyle = "rgba(23, 37, 34, 0.15)";
    ctx.beginPath();
    ctx.moveTo(40, footerY);
    ctx.lineTo(W - 40, footerY);
    ctx.stroke();

    if (isVip) {
      const badgeText = "👑 由 知微 VIP 会员生成";
      ctx.font = `bold 12px ${fontTitle}`;
      const badgeW = ctx.measureText(badgeText).width + 24;
      const badgeX = (W - badgeW) / 2;
      const badgeY = footerY - 34;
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

    ctx.fillStyle = "#51605c";
    ctx.font = `11.5px ${fontSans}`;
    ctx.textAlign = "center";
    ctx.fillText("知微 · 紫微斗数与传统数理研习  ziwei.chanderaskhar.xyz", W / 2, footerY + 24);

    setDataUrl(canvas.toDataURL("image/png"));
  }, [chart, form, isVip]);

  const [shareNotice, setShareNotice] = useState("");

  const downloadImage = () => {
    if (!dataUrl) return;
    const a = document.createElement("a");
    const name = form.name ? form.name.trim() : "知微命盘";
    a.download = `${name}-${chart.solarDate.slice(0, 10)}.png`;
    a.href = dataUrl;
    a.click();
  };

  const handleShare = async () => {
    if (!dataUrl) return;
    const name = form.name ? form.name.trim() : "知微命盘";
    const filename = `${name}-${chart.solarDate.slice(0, 10)}.png`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: "知微紫微斗数命盘",
            text: `${name} · 生辰 ${chart.solarDate} · 知微排盘`,
            files: [file],
          });
          setShareNotice("已调起系统分享");
          return;
        }
      }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
    // Fallback: download image or prompt
    downloadImage();
    setShareNotice("已开始下载。手机端长按海报图即可保存到相册。");
  };

  return (
    <div className="account-backdrop poster-backdrop" role="presentation" onClick={(e) => { if (e.currentTarget === e.target) onClose(); }}>
      <section className="account-dialog poster-dialog" role="dialog" aria-modal="true" aria-labelledby="poster-title">
        <button className="account-close" type="button" onClick={onClose} aria-label="关闭海报窗口">×</button>
        <div className="poster-dialog-body">
          <div className="poster-head">
            <span className="section-kicker">高清命盘海报</span>
            <h2 id="poster-title">命盘海报</h2>
            <p className="poster-tip">手机端可<strong>长按图片直接存入相册</strong>，或点击「系统分享」直接发到微信/保存文件。</p>
          </div>

          <div className="poster-preview-container">
            {dataUrl ? (
              <img src={dataUrl} alt="紫微命盘海报" className="poster-image" />
            ) : (
              <div className="poster-loading">正在绘制高清海报…</div>
            )}
          </div>

          {shareNotice && <p className="poster-share-notice" role="status">{shareNotice}</p>}

          <div className="poster-actions">
            <button type="button" className="primary-button poster-share-btn" onClick={handleShare} disabled={!dataUrl}>
              系统分享 / 存图 ↗
            </button>
            <button type="button" className="poster-download-btn" onClick={downloadImage} disabled={!dataUrl}>
              下载 PNG <span>↓</span>
            </button>
            <button type="button" className="poster-cancel-btn" onClick={onClose}>
              完成
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
