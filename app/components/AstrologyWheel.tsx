"use client";

import { memo, useMemo } from "react";
import {
  ZODIAC_SIGNS,
  normalizeDeg,
  shortestSignedDelta,
  type AngleId,
  type AstroAspect,
  type BiWheelAspect,
  type ChartPointId,
  type NatalChart,
  type PlanetPlacement,
} from "../../lib/astrology/engine";

export type WheelSelection =
  | { kind: "planet"; planet: PlanetPlacement; ring: "inner" | "outer" }
  | { kind: "angle"; angleId: AngleId }
  | { kind: "house"; house: number }
  | { kind: "aspect"; aspect: AstroAspect };

type PlacedGlyph = {
  planet: PlanetPlacement;
  rawLon: number;
  displayLon: number;
};

const DEG2RAD = Math.PI / 180;

const ELEMENT_FILL: Record<string, string> = {
  fire: "rgba(180, 74, 52, 0.08)",
  earth: "rgba(154, 122, 68, 0.09)",
  air: "rgba(36, 74, 68, 0.075)",
  water: "rgba(44, 96, 120, 0.08)",
};

const ELEMENT_TEXT: Record<string, string> = {
  fire: "#9e3b2e",
  earth: "#7d6033",
  air: "#244a44",
  water: "#2c5f78",
};

function aspectStroke(nature: AstroAspect["nature"], type: AstroAspect["type"]) {
  if (type === "conjunction") return "#aa8a54";
  if (nature === "major_harmony") return "#24665c";
  if (nature === "major_tension") return "#b03d2e";
  return "#8f8574";
}

/**
 * Angular collision avoidance so crowded stellium planets never overlap on the wheel.
 */
function spreadPlanets(planets: PlanetPlacement[], minGapDeg: number): PlacedGlyph[] {
  const sorted = [...planets]
    .sort((a, b) => a.longitude - b.longitude)
    .map((planet) => ({ planet, rawLon: planet.longitude, displayLon: planet.longitude }));

  if (sorted.length <= 1) return sorted;

  for (let pass = 0; pass < 18; pass += 1) {
    let moved = false;
    for (let i = 0; i < sorted.length; i += 1) {
      const next = (i + 1) % sorted.length;
      const diff = normalizeDeg(sorted[next].displayLon - sorted[i].displayLon);
      if (diff < minGapDeg) {
        const push = (minGapDeg - diff) * 0.52;
        sorted[i].displayLon = normalizeDeg(sorted[i].displayLon - push);
        sorted[next].displayLon = normalizeDeg(sorted[next].displayLon + push);
        moved = true;
      }
    }
    if (!moved) break;
  }

  // Keep slight tether back toward true longitude if unconstrained
  for (const item of sorted) {
    if (Math.abs(shortestSignedDelta(item.displayLon, item.rawLon)) > 22) {
      item.displayLon = normalizeDeg(item.rawLon + Math.sign(shortestSignedDelta(item.displayLon, item.rawLon)) * 22);
    }
  }
  return sorted;
}

const ZodiacRingLayer = memo(function ZodiacRingLayer({
  asc,
  size,
  rOuterRim,
  rZodiacIn,
  rHouseRim,
  rAspect,
  isBiWheel,
}: {
  asc: number;
  size: number;
  rOuterRim: number;
  rZodiacIn: number;
  rHouseRim: number;
  rAspect: number;
  isBiWheel: boolean;
}) {
  const cx = size / 2;
  const cy = size / 2;
  const polar = (lon: number, r: number) => {
    const rad = (180 - (lon - asc)) * DEG2RAD;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };
  const arcPath = (startLon: number, endLon: number, rOuter: number, rInner: number) => {
    const p1 = polar(startLon, rOuter);
    const p2 = polar(endLon, rOuter);
    const p3 = polar(endLon, rInner);
    const p4 = polar(startLon, rInner);
    return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${rOuter} ${rOuter} 0 0 0 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)} A ${rInner} ${rInner} 0 0 1 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)} Z`;
  };

  return (
    <g>
      <circle cx={cx} cy={cy} r={rOuterRim} fill="url(#astroParchmentGlow)" stroke="#aa8a54" strokeWidth="1.6" />
      {ZODIAC_SIGNS.map((sign) => {
        const startLon = sign.index * 30;
        const endLon = startLon + 30;
        const midLon = startLon + 15;
        const glyphPt = polar(midLon + 4.8, (rOuterRim + rZodiacIn) / 2);
        const namePt = polar(midLon - 5.2, (rOuterRim + rZodiacIn) / 2);
        return (
          <g key={sign.id}>
            <path
              d={arcPath(startLon, endLon, rOuterRim, rZodiacIn)}
              fill={ELEMENT_FILL[sign.element]}
              stroke="rgba(170, 138, 84, 0.42)"
              strokeWidth="0.9"
            />
            <text
              x={glyphPt.x}
              y={glyphPt.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="15"
              fontWeight="600"
              fill={ELEMENT_TEXT[sign.element]}
            >
              {sign.glyph}
            </text>
            <text
              x={namePt.x}
              y={namePt.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="10.5"
              fontWeight="600"
              fill="#444038"
            >
              {sign.shortName}
            </text>
            {[5, 10, 15, 20, 25].map((step) => {
              const tickLen = step === 10 || step === 20 ? 5.5 : 3.2;
              const a = polar(startLon + step, rZodiacIn);
              const b = polar(startLon + step, rZodiacIn + tickLen);
              return (
                <line
                  key={step}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="rgba(110, 96, 72, 0.35)"
                  strokeWidth="0.7"
                />
              );
            })}
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r={rZodiacIn} fill="none" stroke="#244a44" strokeWidth="1.25" />
      {isBiWheel && (
        <circle
          cx={cx}
          cy={cy}
          r={rHouseRim}
          fill="rgba(255, 252, 245, 0.45)"
          stroke="rgba(158, 59, 46, 0.45)"
          strokeWidth="1.1"
          strokeDasharray="3 2.5"
        />
      )}
      <circle cx={cx} cy={cy} r={rAspect} fill="#fbf8f0" stroke="rgba(36, 74, 68, 0.45)" strokeWidth="1.1" />
    </g>
  );
});

const AstrologyWheel = memo(function AstrologyWheel({
  natal,
  outerChart,
  outerLabel,
  crossAspects,
  selection,
  onSelect,
  svgRef,
}: {
  natal: NatalChart;
  outerChart?: NatalChart | null;
  outerLabel?: string;
  crossAspects?: BiWheelAspect[] | null;
  selection: WheelSelection | null;
  onSelect: (sel: WheelSelection) => void;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}) {
  const isBiWheel = Boolean(outerChart);
  const size = 620;
  const cx = size / 2;
  const cy = size / 2;
  const asc = natal.angles.asc.longitude;

  // Screen polar conversion: ASC at 9 o'clock (180°), zodiac runs counter-clockwise
  const polar = (lon: number, r: number) => {
    const rad = (180 - (lon - asc)) * DEG2RAD;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  // Concentric radii
  const R_OUTER_RIM = 296;
  const R_ZODIAC_IN = 254;
  const R_OUTER_PLANET = 229;
  const R_HOUSE_RIM = isBiWheel ? 204 : 254;
  const R_INNER_PLANET = isBiWheel ? 174 : 206;
  const R_HOUSE_NUM = isBiWheel ? 142 : 162;
  const R_ASPECT = isBiWheel ? 124 : 142;

  const innerPlaced = useMemo(
    () => spreadPlanets(natal.planets, isBiWheel ? 10.5 : 9.2),
    [natal.planets, isBiWheel],
  );

  const outerPlaced = useMemo(
    () => (outerChart ? spreadPlanets(outerChart.planets.filter((p) => p.category !== "point" || p.id === "northNode" || p.id === "chiron"), 9.5) : []),
    [outerChart],
  );

  const activeAspects: AstroAspect[] = useMemo(() => {
    if (isBiWheel && crossAspects) return crossAspects.slice(0, 26);
    return natal.aspects.slice(0, 28);
  }, [isBiWheel, crossAspects, natal.aspects]);

  const pointLonLookup = (chart: NatalChart, id: ChartPointId): number | null => {
    if (id === "asc") return chart.angles.asc.longitude;
    if (id === "mc") return chart.angles.mc.longitude;
    if (id === "dsc") return chart.angles.dsc.longitude;
    if (id === "ic") return chart.angles.ic.longitude;
    return chart.planets.find((p) => p.id === id)?.longitude ?? null;
  };

  const selectedPointId: ChartPointId | null =
    selection?.kind === "planet"
      ? selection.planet.id
      : selection?.kind === "angle"
        ? selection.angleId
        : null;

  const angleNodes: Array<{ id: AngleId; label: string; lon: number }> = [
    { id: "asc", label: "AC", lon: natal.angles.asc.longitude },
    { id: "mc", label: "MC", lon: natal.angles.mc.longitude },
    { id: "dsc", label: "DC", lon: natal.angles.dsc.longitude },
    { id: "ic", label: "IC", lon: natal.angles.ic.longitude },
  ];

  return (
    <div className="astro-wheel-frame">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${size} ${size}`}
        className="astro-wheel-svg"
        role="img"
        aria-label={`${natal.input.name} 西方星盘轮盘`}
      >
        <defs>
          <radialGradient id="astroParchmentGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fdfbf5" />
            <stop offset="72%" stopColor="#f7f2e7" />
            <stop offset="100%" stopColor="#efe7d6" />
          </radialGradient>
        </defs>

        <ZodiacRingLayer
          asc={asc}
          size={size}
          rOuterRim={R_OUTER_RIM}
          rZodiacIn={R_ZODIAC_IN}
          rHouseRim={R_HOUSE_RIM}
          rAspect={R_ASPECT}
          isBiWheel={isBiWheel}
        />

        {/* 12 House Cusps & Numbers */}
        {natal.houses.map((cusp, idx) => {
          const isAngle = idx === 0 || idx === 3 || idx === 6 || idx === 9;
          const pOut = polar(cusp.longitude, R_HOUSE_RIM);
          const pIn = polar(cusp.longitude, R_ASPECT);
          const nextLon = natal.houses[(idx + 1) % 12].longitude;
          const span = normalizeDeg(nextLon - cusp.longitude);
          const numPt = polar(normalizeDeg(cusp.longitude + span / 2), R_HOUSE_NUM);
          const isSelectedHouse = selection?.kind === "house" && selection.house === cusp.house;

          return (
            <g key={cusp.house}>
              <line
                x1={pIn.x}
                y1={pIn.y}
                x2={pOut.x}
                y2={pOut.y}
                stroke={isAngle ? "#9e3b2e" : "rgba(36, 74, 68, 0.32)"}
                strokeWidth={isAngle ? 1.8 : 0.85}
                strokeDasharray={isAngle ? undefined : "2.5 2.5"}
              />
              <g
                className="astro-wheel-hit"
                onClick={() => onSelect({ kind: "house", house: cusp.house })}
              >
                <circle
                  cx={numPt.x}
                  cy={numPt.y}
                  r="10.5"
                  fill={isSelectedHouse ? "#244a44" : "rgba(244, 240, 230, 0.88)"}
                  stroke={isSelectedHouse ? "#244a44" : "rgba(170, 138, 84, 0.4)"}
                  strokeWidth="0.9"
                />
                <text
                  x={numPt.x}
                  y={numPt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="10"
                  fontWeight="600"
                  fill={isSelectedHouse ? "#f6f1e5" : "#5a5245"}
                >
                  {cusp.house}
                </text>
              </g>
            </g>
          );
        })}

        {/* Four Angle Badges (AC / MC / DC / IC) */}
        {angleNodes.map((ang) => {
          const p = polar(ang.lon, R_HOUSE_RIM - 6);
          const isSelected = selection?.kind === "angle" && selection.angleId === ang.id;
          return (
            <g
              key={ang.id}
              className="astro-wheel-hit"
              onClick={() => onSelect({ kind: "angle", angleId: ang.id })}
            >
              <rect
                x={p.x - 13}
                y={p.y - 9}
                width="26"
                height="18"
                rx="4"
                fill={isSelected ? "#9e3b2e" : "#244a44"}
                stroke="#f6f1e5"
                strokeWidth="1.2"
              />
              <text
                x={p.x}
                y={p.y + 0.5}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="9.5"
                fontWeight="700"
                fill="#f6f1e5"
              >
                {ang.label}
              </text>
            </g>
          );
        })}

        {/* Central Aspect Web */}
        {activeAspects.map((asp) => {
          const lonA = isBiWheel && outerChart
            ? pointLonLookup(outerChart, asp.pointA)
            : pointLonLookup(natal, asp.pointA);
          const lonB = pointLonLookup(natal, asp.pointB);
          if (lonA === null || lonB === null) return null;

          const p1 = polar(lonA, R_ASPECT - 3);
          const p2 = polar(lonB, R_ASPECT - 3);
          const isDirectSelected = selection?.kind === "aspect" && selection.aspect.id === asp.id;
          const isLinked =
            selectedPointId !== null && (asp.pointA === selectedPointId || asp.pointB === selectedPointId);
          const dimmed = (selectedPointId !== null && !isLinked) || (selection?.kind === "aspect" && !isDirectSelected);

          return (
            <line
              key={asp.id}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={aspectStroke(asp.nature, asp.type)}
              strokeWidth={isDirectSelected || isLinked ? 2.1 : asp.orb < 2 ? 1.35 : 0.95}
              strokeOpacity={dimmed ? 0.14 : isDirectSelected || isLinked ? 0.95 : 0.62}
              strokeDasharray={asp.nature === "minor" ? "3 3" : undefined}
              className="astro-wheel-hit"
              onClick={() => onSelect({ kind: "aspect", aspect: asp })}
            />
          );
        })}

        {/* Inner Ring (Natal) Planets */}
        {innerPlaced.map(({ planet, rawLon, displayLon }) => {
          const rimPt = polar(rawLon, R_HOUSE_RIM);
          const dotPt = polar(rawLon, R_ASPECT);
          const glyphPt = polar(displayLon, R_INNER_PLANET);
          const degPt = polar(displayLon, R_INNER_PLANET - 17);
          const isSelected = selection?.kind === "planet" && selection.ring === "inner" && selection.planet.id === planet.id;
          const color = planet.category === "luminary" ? "#9e3b2e" : planet.category === "point" ? "#6d5f4a" : "#1c3d37";

          return (
            <g
              key={`inner-${planet.id}`}
              className="astro-wheel-hit"
              onClick={() => onSelect({ kind: "planet", planet, ring: "inner" })}
            >
              {/* True-degree pointer line */}
              <line
                x1={rimPt.x}
                y1={rimPt.y}
                x2={glyphPt.x}
                y2={glyphPt.y}
                stroke="rgba(36, 74, 68, 0.25)"
                strokeWidth="0.8"
              />
              <circle cx={dotPt.x} cy={dotPt.y} r="2.2" fill={color} />
              <circle
                cx={glyphPt.x}
                cy={glyphPt.y}
                r={isSelected ? 13 : 11.2}
                fill={isSelected ? "#244a44" : "#fbf8f0"}
                stroke={isSelected ? "#aa8a54" : color}
                strokeWidth={isSelected ? 2 : 1.1}
              />
              <text
                x={glyphPt.x}
                y={glyphPt.y + 0.5}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="13.5"
                fontWeight="700"
                fill={isSelected ? "#fff9ed" : color}
              >
                {planet.glyph}
              </text>
              {planet.retrograde && (
                <text
                  x={glyphPt.x + 11}
                  y={glyphPt.y - 7}
                  fontSize="8"
                  fontWeight="700"
                  fill="#b03d2e"
                >
                  R
                </text>
              )}
              {!isBiWheel && (
                <text
                  x={degPt.x}
                  y={degPt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="8.5"
                  fill="#6e665a"
                >
                  {Math.floor(planet.degreeInSign)}°
                </text>
              )}
            </g>
          );
        })}

        {/* Outer Ring (Transit / Synastry) Planets */}
        {isBiWheel && outerPlaced.map(({ planet, rawLon, displayLon }) => {
          const rimPt = polar(rawLon, R_ZODIAC_IN);
          const glyphPt = polar(displayLon, R_OUTER_PLANET);
          const isSelected = selection?.kind === "planet" && selection.ring === "outer" && selection.planet.id === planet.id;

          return (
            <g
              key={`outer-${planet.id}`}
              className="astro-wheel-hit"
              onClick={() => onSelect({ kind: "planet", planet, ring: "outer" })}
            >
              <line
                x1={rimPt.x}
                y1={rimPt.y}
                x2={glyphPt.x}
                y2={glyphPt.y}
                stroke="rgba(158, 59, 46, 0.3)"
                strokeWidth="0.8"
              />
              <circle
                cx={glyphPt.x}
                cy={glyphPt.y}
                r={isSelected ? 12.2 : 10.4}
                fill={isSelected ? "#9e3b2e" : "#fff5f2"}
                stroke="#9e3b2e"
                strokeWidth={isSelected ? 2 : 1.15}
              />
              <text
                x={glyphPt.x}
                y={glyphPt.y + 0.5}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="12.5"
                fontWeight="700"
                fill={isSelected ? "#fffaf4" : "#9e3b2e"}
              >
                {planet.glyph}
              </text>
              {planet.retrograde && (
                <text
                  x={glyphPt.x + 10}
                  y={glyphPt.y - 6}
                  fontSize="7.5"
                  fontWeight="700"
                  fill="#9e3b2e"
                >
                  R
                </text>
              )}
            </g>
          );
        })}

        {/* Subtle Center Watermark */}
        <text
          x={cx}
          y={cy - 5}
          textAnchor="middle"
          fontSize="11"
          letterSpacing="3"
          fill="rgba(36, 74, 68, 0.25)"
          fontFamily="var(--font-serif, serif)"
        >
          知微星盘
        </text>
        <text
          x={cx}
          y={cy + 11}
          textAnchor="middle"
          fontSize="8.5"
          fill="rgba(110, 96, 72, 0.4)"
        >
          {isBiWheel ? `内盘本命 · 外盘${outerLabel || "行运"}` : natal.input.zodiac === "tropical" ? "回归黄道" : "恒星黄道"}
        </text>
      </svg>

      <div className="astro-wheel-legend">
        <span><i className="dot is-fusion" />合相 0°</span>
        <span><i className="dot is-harmony" />三合/六合</span>
        <span><i className="dot is-tension" />刑/冲相</span>
        {isBiWheel && <span><i className="dot is-outer" />外圈：{outerLabel || "行运"}</span>}
        <span className="astro-wheel-hint">点击星体、宫位或相位线即可查看点读解读</span>
      </div>
    </div>
  );
});

export default AstrologyWheel;
