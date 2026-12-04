"use client";

import { useEffect, useRef } from "react";
import { displayPalaceName } from "../../lib/ziwei/palace-names";
import { starNote, type StarNote } from "../../lib/ziwei/star-notes";

export type PalaceStar = {
  name: string;
  type?: "major" | "minor" | "adjective";
  brightness?: string;
  mutagen?: string;
};

export type PalaceData = {
  index: number;
  name: string;
  isBodyPalace: boolean;
  heavenlyStem: string;
  earthlyBranch: string;
  majorStars: PalaceStar[];
  minorStars: PalaceStar[];
  adjectiveStars: PalaceStar[];
  changsheng12?: string;
  boshi12?: string;
  jiangqian12?: string;
  suiqian12?: string;
  decadal: {
    range: [number, number];
  };
};

export type SurroundPalaces = {
  target: PalaceData;
  opposite: PalaceData;
  wealth: PalaceData;
  career: PalaceData;
};

type HoroscopeData = {
  decadal: { index: number; name: string };
  yearly: { index: number; name: string; stars?: Record<number, PalaceStar[]> };
};

const PALACE_CONTEXTS: Record<string, string> = {
  "命宫": "本命核心，统领整体格局、个性心性、精神气度与人生基本调性。",
  "兄弟宫": "手足同侪、合作搭档、资金过手流动与日常同辈际遇。",
  "夫妻宫": "婚恋观念、择偶偏好、伴侣相处模式与感情关系中的互动张力。",
  "子女宫": "晚辈传承、下属合作、生活生殖与投资偏财偏向。",
  "财帛宫": "进财方式、理财风格、金钱周转节奏与现实财务安全感。",
  "疾厄宫": "身心状态、体质短板、潜在情绪积压与自我隐秘潜意识。",
  "迁移宫": "外向发展、外出际遇、社交公众形象与环境适应能力。",
  "朋友宫": "大众人缘、朋友圈层、合作搭档与外围人际支持度。",
  "交友宫": "大众人缘、朋友圈层、部属得力与外围人际支持度。",
  "官禄宫": "事业定位、工作作风、职业抱负与专业能力的发挥轨道。",
  "田宅宫": "不动产运、家宅环境、原生家庭底蕴与资产稳固积累。",
  "福德宫": "精神享受、心理韧性、福分寿命与深层内在安全感。",
  "父母宫": "父母长辈、上级贵人、文书法律条文与外部评价系统。",
};

function starModifier(star: PalaceStar): string {
  const parts: string[] = [];
  if (star.brightness) {
    const brightnessNotes: Record<string, string> = {
      "庙": "（庙旺特质显露从容充分，正面力量明晰稳健）",
      "旺": "（气势充足，利于主动开拓，行动力强）",
      "得": "（气度适中，能稳步发挥相应星性）",
      "利": "（尚有余力，需借力周围吉曜相衬）",
      "平": "（平淡内敛，力量稍弱，需防煞曜干扰）",
      "不": "（不得地，特质有所受限，需谨慎调适）",
      "陷": "（落陷失辉，特质易现偏激或转为被动阻力）",
    };
    parts.push(brightnessNotes[star.brightness] ?? `（落宫亮度：${star.brightness}）`);
  }
  if (star.mutagen) {
    const mutagenNotes: Record<string, string> = {
      "禄": " · 生年化禄带来丰足机缘、好人缘与主动进取红利",
      "权": " · 生年化权强化掌控欲望、领导气场与决断威势",
      "科": " · 生年化科利于考运、名誉声望、温和理性与贵人逢迎",
      "忌": " · 生年化忌提示此处为执念核心、操心挂虑或人生磨砺所在",
    };
    parts.push(mutagenNotes[star.mutagen] ?? ` · 生年化${star.mutagen}`);
  }
  return parts.join("");
}

export default function PalaceDetailDrawer({
  open,
  onClose,
  palace,
  surrounded,
  scope = "natal",
  horoscope,
  mutations = [],
  onAskAi,
}: {
  open: boolean;
  onClose: () => void;
  palace: PalaceData | null;
  surrounded?: SurroundPalaces | null;
  scope?: "natal" | "yearly";
  horoscope?: HoroscopeData | null;
  mutations?: { star: string; mutagen: string; palace: string }[];
  onAskAi?: (palaceName: string, promptText: string) => void;
}) {
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open || !palace) return null;

  const palaceTitle = displayPalaceName(palace.name);
  const isDecadal = scope === "yearly" && horoscope?.decadal.index === palace.index;
  const isYearly = scope === "yearly" && horoscope?.yearly.index === palace.index;

  const handleAsk = () => {
    const majorNames = palace.majorStars.map((s) => s.name).join("、") || "空宫（需借对宫参看）";
    const prompt = `请帮我重点深度解读一下【${palaceTitle}】（位于${palace.heavenlyStem}${palace.earthlyBranch}）。本宫主星有${majorNames}，在我的个人命盘中主要对应哪些现实情况与需要留意的节奏？`;
    onAskAi?.(palaceTitle, prompt);
  };

  return (
    <div className="palace-drawer-overlay" onClick={onClose} role="presentation">
      <div
        className="palace-drawer-dialog"
        ref={drawerRef}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-palace-title"
      >
        {/* Drag indicator handle */}
        <div className="drawer-handle-bar">
          <div className="drawer-handle-pill" />
        </div>

        {/* Header */}
        <div className="drawer-head">
          <div className="drawer-title-group">
            <span className="drawer-stem-branch">{palace.heavenlyStem}{palace.earthlyBranch}</span>
            <h3 id="drawer-palace-title">{palaceTitle}</h3>
            <div className="drawer-badges">
              {palace.isBodyPalace && <span className="drawer-tag body">身宫</span>}
              {isYearly && <span className="drawer-tag yearly">流年命宫</span>}
              {isDecadal && <span className="drawer-tag decadal">大限命宫</span>}
              <span className="drawer-tag decadal-range">{palace.decadal.range[0]}–{palace.decadal.range[1]} 岁</span>
            </div>
          </div>

          <div className="drawer-head-actions">
            {onAskAi && (
              <button
                type="button"
                className="drawer-ai-ask-btn"
                onClick={handleAsk}
                title="针对此宫位向 AI 发起深度追问"
              >
                <span>✦</span> 问此宫
              </button>
            )}
            <button
              type="button"
              className="drawer-close-btn"
              onClick={onClose}
              aria-label="关闭详情面板"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="drawer-content-scroll">
          {/* Section 1: Overview and Ni Haixia Palace Context */}
          <div className="drawer-card context-card">
            <span className="drawer-section-kicker">宫位主旨</span>
            <p className="drawer-context-text">
              {PALACE_CONTEXTS[palaceTitle] ?? `落在${palaceTitle}，需将星曜本义放回本宫主题理解。`}
            </p>
          </div>

          {/* Section 2: Major Stars with Visual Art and Notes */}
          <div className="drawer-card stars-card">
            <span className="drawer-section-kicker">本宫主星</span>
            {palace.majorStars.length > 0 ? (
              <div className="drawer-major-list">
                {palace.majorStars.map((star) => {
                  const note = starNote(star.name);
                  const modifier = starModifier(star);
                  return (
                    <article className="drawer-star-item" key={star.name}>
                      <div className="drawer-star-info">
                        <div className="drawer-star-title-row">
                          <strong className="drawer-star-name">{star.name}</strong>
                          {star.brightness && <span className="drawer-star-brightness">{star.brightness}</span>}
                          {star.mutagen && <span className="drawer-star-mutagen">生年化{star.mutagen}</span>}
                        </div>
                        <p className="drawer-star-summary">{note.summary}</p>
                        {modifier && <p className="drawer-star-modifier">{modifier}</p>}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="drawer-empty-star-box">
                <strong>本宫为空宫</strong>
                <p>本宫没有十四正星，并非没有作用。倪派与经典三合口径需重点借对宫主星参看，并结合三方四正与生年四化综合权衡。</p>
              </div>
            )}
          </div>

          {/* Section 3: Sanfang Sizheng (三方四正) Quick Review */}
          {surrounded && (
            <div className="drawer-card sanfang-card">
              <span className="drawer-section-kicker">三方四正格局</span>
              <div className="drawer-sanfang-grid">
                <div className="drawer-sanfang-col opposite">
                  <span className="sanfang-label">对宫</span>
                  <strong>{displayPalaceName(surrounded.opposite.name)}</strong>
                  <small>{surrounded.opposite.heavenlyStem}{surrounded.opposite.earthlyBranch}</small>
                  <p>{surrounded.opposite.majorStars.map((s) => s.name).join("、") || "空宫"}</p>
                </div>
                <div className="drawer-sanfang-col wealth">
                  <span className="sanfang-label">财帛位</span>
                  <strong>{displayPalaceName(surrounded.wealth.name)}</strong>
                  <small>{surrounded.wealth.heavenlyStem}{surrounded.wealth.earthlyBranch}</small>
                  <p>{surrounded.wealth.majorStars.map((s) => s.name).join("、") || "空宫"}</p>
                </div>
                <div className="drawer-sanfang-col career">
                  <span className="sanfang-label">官禄位</span>
                  <strong>{displayPalaceName(surrounded.career.name)}</strong>
                  <small>{surrounded.career.heavenlyStem}{surrounded.career.earthlyBranch}</small>
                  <p>{surrounded.career.majorStars.map((s) => s.name).join("、") || "空宫"}</p>
                </div>
              </div>
            </div>
          )}

          {/* Section 4: Auxiliary and Miscellaneous Stars */}
          <div className="drawer-card catalog-card">
            <span className="drawer-section-kicker">星曜明细</span>
            <div className="drawer-tag-row">
              <span className="tag-row-label">辅星</span>
              <div className="tag-chips">
                {palace.minorStars.length > 0 ? (
                  palace.minorStars.map((star) => (
                    <span className="chip minor" key={star.name}>
                      {star.name}
                      {star.brightness && <small>{star.brightness}</small>}
                      {star.mutagen && <b>化{star.mutagen}</b>}
                    </span>
                  ))
                ) : (
                  <em className="chip empty">无辅星</em>
                )}
              </div>
            </div>

            <div className="drawer-tag-row">
              <span className="tag-row-label">杂曜</span>
              <div className="tag-chips">
                {palace.adjectiveStars.length > 0 ? (
                  palace.adjectiveStars.map((star) => (
                    <span className="chip adjective" key={star.name}>
                      {star.name}
                      {star.mutagen && <b>化{star.mutagen}</b>}
                    </span>
                  ))
                ) : (
                  <em className="chip empty">无杂曜</em>
                )}
              </div>
            </div>

            {(palace.changsheng12 || palace.boshi12) && (
              <div className="drawer-tag-row gods">
                <span className="tag-row-label">神煞</span>
                <div className="tag-chips">
                  {palace.changsheng12 && <span className="chip god">长生·{palace.changsheng12}</span>}
                  {palace.boshi12 && <span className="chip god">博士·{palace.boshi12}</span>}
                  {palace.jiangqian12 && <span className="chip god">将前·{palace.jiangqian12}</span>}
                  {palace.suiqian12 && <span className="chip god">岁前·{palace.suiqian12}</span>}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="drawer-footer">
          <button type="button" className="drawer-done-btn" onClick={onClose}>
            收起面板 · 继续看盘
          </button>
        </div>
      </div>
    </div>
  );
}
