import { GRID_POSITION, type EngineChart, type EnginePalace } from "../../lib/ziwei/chart-engine";
import { displayPalaceName } from "../../lib/ziwei/palace-names";

function PalacePlate({ palace }: { palace: EnginePalace }) {
  return (
    <div
      className={`palace-cell static`}
      style={GRID_POSITION[palace.earthlyBranch]}
    >
      <span className="palace-topline">
        <span className="stem-branch">{palace.heavenlyStem}{palace.earthlyBranch}</span>
        <span className="palace-flags">{palace.isBodyPalace && <i>身</i>}</span>
      </span>
      <span className="palace-name">{displayPalaceName(palace.name)}</span>
      <span className="star-row major-row">
          {palace.majorStars.length ? palace.majorStars.map((star) => (
            <span className="star major-star" key={star.name}>
              {star.name}
              {star.brightness && <small data-brightness={star.brightness}>{star.brightness}</small>}
              {star.mutagen && <b data-mutagen={star.mutagen}>{star.mutagen}</b>}
            </span>
          )) : <span className="empty-star">空宫</span>}
      </span>
      {palace.minorStars.length > 0 && (
        <span className="star-row minor-row">
          {palace.minorStars.slice(0, 6).map((star) => (
            <span className="star minor-star" key={star.name}>
              {star.name}
              {star.brightness && <small data-brightness={star.brightness}>{star.brightness}</small>}
              {star.mutagen && <b data-mutagen={star.mutagen}>{star.mutagen}</b>}
            </span>
          ))}
          {palace.minorStars.length > 6 && <span className="star-overflow">+{palace.minorStars.length - 6}</span>}
        </span>
      )}
      {palace.adjectiveStars.length > 0 && (
        <span className="star-row adjective-row">
          {palace.adjectiveStars.slice(0, 8).map((star) => (
            <span className="star adjective-star" key={star.name}>{star.name}</span>
          ))}
        </span>
      )}
      <span className="palace-foot">{palace.decadal.range[0]}–{palace.decadal.range[1]} 岁</span>
    </div>
  );
}

export default function ZiweiGrid({ chart }: { chart: EngineChart }) {
  return (
    <div className="ziwei-grid" aria-label="紫微斗数十二宫命盘">
      {chart.palaces.map((palace) => (
        <PalacePlate key={`${palace.index}-${palace.name}`} palace={palace} />
      ))}
      <div className="chart-center">
        <div className="center-data-wrap">
          <div className="center-data">
            <p><span>农历</span>{chart.lunarDate}</p>
            <p><span>四柱</span>{chart.chineseDate}</p>
            <p><span>时辰</span>{chart.time} · {chart.timeRange}</p>
            <p className="center-time-basis"><span>校时</span>{chart.timeBasis}</p>
            <div className="center-tags"><b>{chart.fiveElementsClass}</b><b>命主·{chart.soul}</b><b>身主·{chart.body}</b></div>
          </div>
        </div>
        <span className="rule-version">规则集 ZW-2026.08.1</span>
      </div>
    </div>
  );
}
