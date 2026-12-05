"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import SubpageHeader from "../components/SubpageHeader";

type GamePhase = "ready" | "playing" | "gameover";

type StarKind = "lu" | "ke" | "ziwei" | "ji" | "yang";

type Entity = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: StarKind;
  label: string;
  phase: number;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
};

const BEST_SCORE_KEY = "ziwei_qinghe_best_score";
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0];

function getRankComment(score: number): string {
  if (score >= 400) return "紫微入命 · 御风万里，三方四正皆明！";
  if (score >= 220) return "机月同梁 · 乘风得禄，进退自有章法。";
  if (score >= 100) return "文昌照命 · 灵鹤衔星，渐入佳境。";
  if (score >= 30) return "初试羽翼 · 小试身手，再来一局试试！";
  return "云深雾重 · 稍作调息，再起风帆。";
}

export default function PlayPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [phase, setPhase] = useState<GamePhase>("ready");
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [shield, setShield] = useState(false);
  const [caughtCount, setCaughtCount] = useState(0);
  const [muted, setMuted] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const stateRef = useRef({
    phase: "ready" as GamePhase,
    score: 0,
    combo: 0,
    shield: false,
    caught: 0,
    birdY: 200,
    birdVy: 0,
    wingPhase: 0,
    happyTimer: 0,
    invulnTimer: 0,
    spawnTimer: 0,
    nextId: 1,
    entities: [] as Entity[],
    particles: [] as Particle[],
    bgOffset: 0,
    muted: false,
    dark: false,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = Number(window.localStorage.getItem(BEST_SCORE_KEY) || "0");
        if (Number.isFinite(saved) && saved > 0) setBestScore(saved);
      } catch {
        /* ignore storage errors */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const syncTheme = () => {
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      setDarkMode(isDark);
      stateRef.current.dark = isDark;
    };
    syncTheme();
    window.addEventListener("zhiwei:theme-changed", syncTheme);
    return () => window.removeEventListener("zhiwei:theme-changed", syncTheme);
  }, []);

  useEffect(() => {
    stateRef.current.muted = muted;
  }, [muted]);

  const playTone = useCallback((freq: number, duration = 0.12, type: OscillatorType = "sine") => {
    if (stateRef.current.muted) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      /* audio blocked or unsupported */
    }
  }, []);

  const resetAndStart = useCallback(() => {
    const s = stateRef.current;
    s.phase = "playing";
    s.score = 0;
    s.combo = 0;
    s.shield = false;
    s.caught = 0;
    s.birdY = 200;
    s.birdVy = -5.4;
    s.wingPhase = 0;
    s.happyTimer = 0;
    s.invulnTimer = 0;
    s.spawnTimer = 0.35;
    s.entities = [];
    s.particles = [];
    setPhase("playing");
    setScore(0);
    setCombo(0);
    setShield(false);
    setCaughtCount(0);
    playTone(523.25, 0.1, "triangle");
  }, [playTone]);

  const flap = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === "ready") {
      resetAndStart();
      return;
    }
    if (s.phase === "gameover") return;
    s.birdVy = -6.1;
    s.wingPhase = Math.PI * 0.4;
    for (let i = 0; i < 4; i++) {
      s.particles.push({
        x: 92,
        y: s.birdY + 6,
        vx: -1.4 - Math.random() * 1.4,
        vy: 0.8 + Math.random() * 1.4,
        life: 0.45,
        maxLife: 0.45,
        color: s.dark ? "rgba(140, 212, 197, 0.55)" : "rgba(36, 74, 68, 0.35)",
        size: 2.5 + Math.random() * 2,
      });
    }
    playTone(392, 0.06, "sine");
  }, [playTone, resetAndStart]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space" || event.code === "ArrowUp" || event.code === "KeyW") {
        event.preventDefault();
        if (stateRef.current.phase === "gameover") {
          resetAndStart();
        } else {
          flap();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flap, resetAndStart]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const LOGICAL_W = 680;
    const LOGICAL_H = 420;
    const BIRD_X = 108;

    let rafId = 0;
    let lastTime = performance.now();

    function spawnEntity(w: number, h: number, currentScore: number) {
      const s = stateRef.current;
      const roll = Math.random();
      const hazardRate = Math.min(0.42, 0.24 + currentScore / 1400);
      let kind: StarKind = "lu";
      let label = "禄";
      let r = 18;

      if (roll < hazardRate) {
        kind = Math.random() < 0.58 ? "ji" : "yang";
        label = kind === "ji" ? "忌" : "羊";
        r = 21;
      } else if (roll < hazardRate + 0.14) {
        kind = "ziwei";
        label = "紫";
        r = 20;
      } else if (roll < hazardRate + 0.38) {
        kind = "ke";
        label = "科";
        r = 18;
      }

      const speedBoost = Math.min(2.6, currentScore / 220);
      s.entities.push({
        id: s.nextId++,
        x: w + 32,
        y: 44 + Math.random() * (h - 96),
        vx: -(2.7 + speedBoost + Math.random() * 1.1),
        vy: kind === "ji" || kind === "yang" ? (Math.random() - 0.5) * 0.9 : Math.sin(s.nextId) * 0.35,
        r,
        kind,
        label,
        phase: Math.random() * Math.PI * 2,
      });
    }

    function drawCrane(x: number, y: number, vy: number, wing: number, happy: number, shielded: boolean, invuln: number, isDark: boolean) {
      ctx.save();
      ctx.translate(x, y);
      const tilt = Math.max(-0.38, Math.min(0.42, vy * 0.048));
      ctx.rotate(tilt);

      if (invuln > 0 && Math.floor(invuln * 14) % 2 === 0) {
        ctx.globalAlpha = 0.45;
      }

      if (shielded) {
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(211, 178, 123, 0.85)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(211, 178, 123, 0.12)";
        ctx.fill();
      }

      // Trailing slender legs in flight
      ctx.strokeStyle = "#c8a464";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-10, 5);
      ctx.lineTo(-27, 9);
      ctx.moveTo(-12, 7);
      ctx.lineTo(-29, 12);
      ctx.stroke();

      // Layered tail plumes
      ctx.fillStyle = isDark ? "#193b35" : "#17332e";
      ctx.beginPath();
      ctx.moveTo(-13, 1);
      ctx.quadraticCurveTo(-26, -3, -32, 4);
      ctx.quadraticCurveTo(-24, 9, -13, 6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isDark ? "#2d6459" : "#25544b";
      ctx.beginPath();
      ctx.moveTo(-12, -1);
      ctx.quadraticCurveTo(-25, -7, -30, -1);
      ctx.quadraticCurveTo(-22, 4, -12, 3);
      ctx.closePath();
      ctx.fill();

      // Far wing
      const wingLift = Math.sin(wing) * 12;
      ctx.fillStyle = isDark ? "#26544b" : "#2d6459";
      ctx.beginPath();
      ctx.moveTo(-2, -1);
      ctx.quadraticCurveTo(6, -18 - wingLift * 0.85, -14, -12 - wingLift * 0.55);
      ctx.quadraticCurveTo(-6, 1, -2, 2);
      ctx.closePath();
      ctx.fill();

      // Sleek body
      ctx.fillStyle = "#fffdf7";
      ctx.strokeStyle = isDark ? "#8cd4c5" : "#244a44";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-14, 3);
      ctx.quadraticCurveTo(0, -8, 16, -2);
      ctx.quadraticCurveTo(18, 6, 4, 9);
      ctx.quadraticCurveTo(-8, 10, -14, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Primary celadon wing with feather sheen
      ctx.fillStyle = isDark ? "#43877a" : "#2f665c";
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.quadraticCurveTo(3, -18 - wingLift, -19, -8 - wingLift * 0.65);
      ctx.quadraticCurveTo(-11, 4, -4, 4);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isDark ? "#a7d5ca" : "#8cc3b7";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.quadraticCurveTo(-2, -10 - wingLift * 0.6, -13, -6 - wingLift * 0.4);
      ctx.stroke();

      // Graceful S-curved neck
      ctx.strokeStyle = isDark ? "#8cd4c5" : "#244a44";
      ctx.lineWidth = 7.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.bezierCurveTo(17, -2, 16, -11, 22, -14);
      ctx.stroke();

      ctx.strokeStyle = "#fffdf7";
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.bezierCurveTo(17, -2, 16, -11, 22, -14);
      ctx.stroke();

      // Refined oval head
      ctx.fillStyle = "#fffdf7";
      ctx.strokeStyle = isDark ? "#8cd4c5" : "#244a44";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(23, -14.5, 7.6, 6.2, -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cinnabar crown
      ctx.fillStyle = "#b34535";
      ctx.beginPath();
      ctx.ellipse(22.5, -19.8, 4.2, 2.1, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Tapered gold beak
      ctx.fillStyle = "#d3b27b";
      ctx.strokeStyle = "#8a682d";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(29.5, -15.5);
      ctx.lineTo(40, -13.5);
      ctx.lineTo(29.5, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Eye
      if (happy > 0) {
        ctx.strokeStyle = "#193b35";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(25, -14.5, 2.2, Math.PI, 0);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#193b35";
        ctx.beginPath();
        ctx.arc(25, -14.8, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(25.6, -15.3, 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    function drawEntity(e: Entity, isDark: boolean) {
      ctx.save();
      ctx.translate(e.x, e.y + Math.sin(e.phase) * 3);

      const isHazard = e.kind === "ji" || e.kind === "yang";
      if (isHazard) {
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(163, 71, 56, 0.16)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fillStyle = e.kind === "ji" ? "#6d2b23" : "#4a2b28";
        ctx.fill();
        ctx.strokeStyle = "#d46a5a";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = "#fff4ee";
      } else {
        const bg =
          e.kind === "ziwei"
            ? "#a34738"
            : e.kind === "ke"
              ? "#244a44"
              : "#b99049";
        const ring = e.kind === "ziwei" ? "#f4d48e" : isDark ? "#8cd4c5" : "#e6c47a";

        ctx.beginPath();
        ctx.arc(0, 0, e.r + 4, 0, Math.PI * 2);
        ctx.fillStyle = e.kind === "ziwei" ? "rgba(211, 178, 123, 0.25)" : "rgba(36, 74, 68, 0.12)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = ring;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.fillStyle = "#fffaf0";
      }

      ctx.font = '700 15px "Noto Serif SC", "Songti SC", serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(e.label, 0, 1);
      ctx.restore();
    }

    function step(now: number) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = LOGICAL_W * dpr;
      const targetH = LOGICAL_H * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const s = stateRef.current;
      const isDark = s.dark;

      // Sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      if (isDark) {
        grad.addColorStop(0, "#121a17");
        grad.addColorStop(1, "#1c2a25");
      } else {
        grad.addColorStop(0, "#f7f3ea");
        grad.addColorStop(1, "#eae2d0");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Distant ink mountains
      s.bgOffset = (s.bgOffset + (s.phase === "playing" ? 38 * dt : 12 * dt)) % LOGICAL_W;
      ctx.fillStyle = isDark ? "rgba(127, 208, 192, 0.06)" : "rgba(36, 74, 68, 0.075)";
      for (let rep = 0; rep < 2; rep++) {
        const ox = rep * LOGICAL_W - s.bgOffset;
        ctx.beginPath();
        ctx.moveTo(ox, LOGICAL_H);
        ctx.lineTo(ox, LOGICAL_H - 64);
        ctx.quadraticCurveTo(ox + 110, LOGICAL_H - 120, ox + 220, LOGICAL_H - 68);
        ctx.quadraticCurveTo(ox + 360, LOGICAL_H - 18, ox + 480, LOGICAL_H - 96);
        ctx.quadraticCurveTo(ox + 590, LOGICAL_H - 140, ox + LOGICAL_W, LOGICAL_H - 64);
        ctx.lineTo(ox + LOGICAL_W, LOGICAL_H);
        ctx.closePath();
        ctx.fill();
      }

      if (s.phase === "ready") {
        s.birdY = 200 + Math.sin(now * 0.003) * 10;
        s.wingPhase += dt * 5.2;
      } else if (s.phase === "playing") {
        s.birdVy += 15.5 * dt;
        s.birdY += s.birdVy * 60 * dt * 0.65;
        s.wingPhase += dt * (s.birdVy < 0 ? 14 : 6.5);
        if (s.happyTimer > 0) s.happyTimer = Math.max(0, s.happyTimer - dt);
        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);

        if (s.birdY < 24) {
          s.birdY = 24;
          s.birdVy = 0.5;
        }
        if (s.birdY > LOGICAL_H - 22) {
          s.birdY = LOGICAL_H - 22;
          if (s.shield) {
            s.shield = false;
            setShield(false);
            s.birdVy = -6.2;
            s.invulnTimer = 1.1;
            playTone(330, 0.14, "triangle");
          } else {
            s.phase = "gameover";
            setPhase("gameover");
            playTone(220, 0.25, "sawtooth");
          }
        }

        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          spawnEntity(LOGICAL_W, LOGICAL_H, s.score);
          s.spawnTimer = Math.max(0.46, 0.92 - s.score / 900);
        }

        const nextEntities: Entity[] = [];
        for (const e of s.entities) {
          e.x += e.vx * 60 * dt;
          e.y += e.vy * 60 * dt;
          e.phase += dt * 3.2;

          if (e.x < -40) continue;

          const dx = e.x - BIRD_X;
          const dy = e.y - s.birdY;
          const dist = Math.hypot(dx, dy);

          if (dist < e.r + 17) {
            if (e.kind === "ji" || e.kind === "yang") {
              if (s.invulnTimer > 0) {
                continue;
              }
              if (s.shield) {
                s.shield = false;
                s.invulnTimer = 1.2;
                s.combo = 0;
                setShield(false);
                setCombo(0);
                playTone(330, 0.16, "triangle");
                for (let i = 0; i < 12; i++) {
                  const ang = (Math.PI * 2 * i) / 12;
                  s.particles.push({
                    x: BIRD_X,
                    y: s.birdY,
                    vx: Math.cos(ang) * 2.8,
                    vy: Math.sin(ang) * 2.8,
                    life: 0.55,
                    maxLife: 0.55,
                    color: "#d3b27b",
                    size: 3,
                  });
                }
                continue;
              } else {
                s.phase = "gameover";
                setPhase("gameover");
                playTone(196, 0.28, "sawtooth");
                try {
                  const prevBest = Number(window.localStorage.getItem(BEST_SCORE_KEY) || "0");
                  if (s.score > prevBest) {
                    window.localStorage.setItem(BEST_SCORE_KEY, String(s.score));
                    setBestScore(s.score);
                  }
                } catch {
                  /* ignore */
                }
                break;
              }
            } else {
              const pts = e.kind === "ziwei" ? 30 : e.kind === "ke" ? 15 : 10;
              s.combo += 1;
              s.caught += 1;
              const bonus = Math.min(20, (s.combo - 1) * 2);
              s.score += pts + bonus;
              s.happyTimer = 0.55;

              if (s.combo > 0 && s.combo % 5 === 0 && !s.shield) {
                s.shield = true;
                setShield(true);
                playTone(880, 0.22, "triangle");
              } else {
                playTone(PENTATONIC_HZ[(s.combo - 1) % PENTATONIC_HZ.length], 0.14, "sine");
              }

              setScore(s.score);
              setCombo(s.combo);
              setCaughtCount(s.caught);
              setBestScore((prev) => {
                if (s.score > prev) {
                  try {
                    window.localStorage.setItem(BEST_SCORE_KEY, String(s.score));
                  } catch {
                    /* ignore */
                  }
                  return s.score;
                }
                return prev;
              });

              for (let i = 0; i < 8; i++) {
                const ang = (Math.PI * 2 * i) / 8;
                s.particles.push({
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(ang) * 2.1,
                  vy: Math.sin(ang) * 2.1,
                  life: 0.45,
                  maxLife: 0.45,
                  color: e.kind === "ziwei" ? "#f4d48e" : "#d3b27b",
                  size: 3,
                });
              }
              continue;
            }
          }

          nextEntities.push(e);
        }
        if (s.phase === "playing") {
          s.entities = nextEntities;
        }
      }

      // Draw entities
      for (const e of s.entities) {
        drawEntity(e, isDark);
      }

      // Update & draw particles
      const aliveParticles: Particle[] = [];
      for (const p of s.particles) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.x += p.vx * 60 * dt;
        p.y += p.vy * 60 * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        aliveParticles.push(p);
      }
      s.particles = aliveParticles;

      // Draw crane
      drawCrane(BIRD_X, s.birdY, s.birdVy, s.wingPhase, s.happyTimer, s.shield, s.invulnTimer, isDark);

      ctx.restore();
      rafId = requestAnimationFrame(step);
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [playTone]);

  return (
    <main className="play-shell">
      <SubpageHeader title="雅趣 · 青鹤衔星" activeKey="play" useHeading />

      <div className="play-container">
        <div className="play-hud">
          <div className="play-hud-stats">
            <div className="play-stat">
              <span>当前得分</span>
              <strong>{score}</strong>
            </div>
            <div className="play-stat">
              <span>最高纪录</span>
              <strong>{bestScore}</strong>
            </div>
            <div className="play-stat">
              <span>连衔</span>
              <strong>{combo > 0 ? `×${combo}` : "—"}</strong>
            </div>
            {shield && <span className="play-shield-pill">三方护体中</span>}
          </div>

          <div className="play-hud-actions">
            <button
              type="button"
              className="play-mute-btn"
              onClick={() => setMuted((m) => !m)}
              aria-pressed={muted}
            >
              {muted ? "静音" : "五音开启"}
            </button>
            <Link href="/" className="play-back-link">
              回排盘 ↗
            </Link>
          </div>
        </div>

        <div className="play-stage-wrap">
          <canvas
            ref={canvasRef}
            className={`play-canvas${darkMode ? " is-dark" : ""}`}
            onPointerDown={(event) => {
              event.preventDefault();
              flap();
            }}
            aria-label="青鹤衔星游戏画布，点击或按空格键控制青鹤飞翔"
          />

          {phase === "ready" && (
            <div className="play-overlay">
              <div className="play-overlay-card">
                <span className="eyebrow"><span>雅</span>青鹤衔星</span>
                <h2>乘风衔吉星，避开化忌云</h2>
                <p>
                  点击画面或按 <b>空格 / ↑</b> 控制青鹤振翅飞翔：接住 <b>禄 / 科 / 紫</b> 吉星得分，每连衔 5 颗自动触发「三方护体」金盾，避开 <b>忌 / 羊</b> 乌云。
                </p>
                <button type="button" className="primary-button play-start-btn" onClick={resetAndStart}>
                  起飞衔星 <span>→</span>
                </button>
              </div>
            </div>
          )}

          {phase === "gameover" && (
            <div className="play-overlay">
              <div className="play-overlay-card">
                <span className="section-kicker">本局结算</span>
                <h2>得分 {score} · 衔星 {caughtCount} 颗</h2>
                <p className="play-rank-comment">{getRankComment(score)}</p>
                <div className="play-overlay-actions">
                  <button type="button" className="primary-button play-start-btn" onClick={resetAndStart}>
                    再来一局 <span>→</span>
                  </button>
                  <Link href="/" className="play-secondary-btn">
                    回去问盘
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="play-legend-bar">
          <span><i className="dot-lu" /> 禄 +10</span>
          <span><i className="dot-ke" /> 科 +15</span>
          <span><i className="dot-ziwei" /> 紫微 +30</span>
          <span><i className="dot-ji" /> 忌 / 羊 乌云（躲避）</span>
          <small>电脑端支持 空格 / W / ↑ 键；手机端轻触画布即可</small>
        </div>
      </div>
    </main>
  );
}
