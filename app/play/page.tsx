"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import SubpageHeader from "../components/SubpageHeader";

type Direction = "up" | "down" | "left" | "right";
type Board = number[][]; // 0 = empty, 1..9 = tier

const SIZE = 4;
const BEST_KEY = "ziwei_wuxing_best_score";
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

const TIERS: Record<number, { name: string; sub: string; bg: string; fg: string; border: string }> = {
  1: { name: "木", sub: "生发", bg: "#e4efe9", fg: "#2a634d", border: "#9ec4b2" },
  2: { name: "火", sub: "温煦", bg: "#f9e6e2", fg: "#a34738", border: "#df9d91" },
  3: { name: "土", sub: "载物", bg: "#f4ebd8", fg: "#8f6928", border: "#d8be89" },
  4: { name: "金", sub: "敛肃", bg: "#eceef0", fg: "#4a5359", border: "#b8c0c7" },
  5: { name: "水", sub: "润下", bg: "#dfeaf2", fg: "#27536b", border: "#8cb4cc" },
  6: { name: "太极", sub: "合和", bg: "#244a44", fg: "#f7f1e5", border: "#d3b27b" },
  7: { name: "两仪", sub: "生生", bg: "#a34738", fg: "#fff9ed", border: "#f0c986" },
  8: { name: "四象", sub: "成象", bg: "#8a6220", fg: "#fffaf0", border: "#f5d792" },
  9: { name: "河图", sub: "归元", bg: "#172522", fg: "#f5d792", border: "#e6c47a" },
};

function createEmptyBoard(): Board {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

function spawnTile(board: Board): Board {
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] === 0) empty.push([r, c]);
    }
  }
  if (!empty.length) return board;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = cloneBoard(board);
  next[r][c] = Math.random() < 0.85 ? 1 : 2;
  return next;
}

function initBoard(): Board {
  return spawnTile(spawnTile(createEmptyBoard()));
}

function slideLine(line: number[]): { next: number[]; gained: number; maxMerged: number; moved: boolean } {
  const compact = line.filter((v) => v > 0);
  const out: number[] = [];
  let gained = 0;
  let maxMerged = 0;
  let i = 0;

  while (i < compact.length) {
    if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
      const merged = Math.min(9, compact[i] + 1);
      out.push(merged);
      gained += merged * 10;
      if (merged > maxMerged) maxMerged = merged;
      i += 2;
    } else {
      out.push(compact[i]);
      i += 1;
    }
  }

  while (out.length < SIZE) out.push(0);
  const moved = out.some((v, idx) => v !== line[idx]);
  return { next: out, gained, maxMerged, moved };
}

function moveBoard(board: Board, dir: Direction): { next: Board; gained: number; maxMerged: number; moved: boolean } {
  const next = createEmptyBoard();
  let totalGained = 0;
  let maxMerged = 0;
  let anyMoved = false;

  for (let i = 0; i < SIZE; i++) {
    const line: number[] = [];
    for (let j = 0; j < SIZE; j++) {
      if (dir === "left") line.push(board[i][j]);
      else if (dir === "right") line.push(board[i][SIZE - 1 - j]);
      else if (dir === "up") line.push(board[j][i]);
      else line.push(board[SIZE - 1 - j][i]);
    }

    const res = slideLine(line);
    if (res.moved) anyMoved = true;
    totalGained += res.gained;
    if (res.maxMerged > maxMerged) maxMerged = res.maxMerged;

    for (let j = 0; j < SIZE; j++) {
      const val = res.next[j];
      if (dir === "left") next[i][j] = val;
      else if (dir === "right") next[i][SIZE - 1 - j] = val;
      else if (dir === "up") next[j][i] = val;
      else next[SIZE - 1 - j][i] = val;
    }
  }

  return { next, gained: totalGained, maxMerged, moved: anyMoved };
}

function hasMoves(board: Board): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const v = board[r][c];
      if (v === 0) return true;
      if (r + 1 < SIZE && board[r + 1][c] === v) return true;
      if (c + 1 < SIZE && board[r][c + 1] === v) return true;
    }
  }
  return false;
}

function getHighestTier(board: Board): number {
  let max = 1;
  for (const row of board) {
    for (const v of row) {
      if (v > max) max = v;
    }
  }
  return max;
}

export default function PlayPage() {
  const [board, setBoard] = useState<Board>(() => initBoard());
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [history, setHistory] = useState<Array<{ board: Board; score: number }>>([]);
  const [muted, setMuted] = useState(false);
  const [statusTip, setStatusTip] = useState("木生火、火生土、土生金、金生水，轻松合出「太极」。");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = Number(window.localStorage.getItem(BEST_KEY) || "0");
        if (Number.isFinite(saved) && saved > 0) setBestScore(saved);
      } catch {
        /* ignore storage errors */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const playTone = useCallback(
    (tier: number) => {
      if (muted) return;
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") void ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(
          PENTATONIC_HZ[Math.max(0, tier - 1) % PENTATONIC_HZ.length],
          ctx.currentTime,
        );
        gain.gain.setValueAtTime(0.065, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.14);
      } catch {
        /* ignore audio errors */
      }
    },
    [muted],
  );

  const performMove = useCallback(
    (dir: Direction) => {
      const result = moveBoard(board, dir);
      if (!result.moved) return;

      setHistory((prev) => [...prev.slice(-9), { board: cloneBoard(board), score }]);
      const spawned = spawnTile(result.next);
      const nextScore = score + result.gained;
      setBoard(spawned);
      setScore(nextScore);

      if (result.maxMerged > 0) {
        playTone(result.maxMerged);
        const tierInfo = TIERS[result.maxMerged];
        if (tierInfo) {
          setStatusTip(`相生合化：得「${tierInfo.name} · ${tierInfo.sub}」！`);
        }
      }

      if (nextScore > bestScore) {
        setBestScore(nextScore);
        try {
          window.localStorage.setItem(BEST_KEY, String(nextScore));
        } catch {
          /* ignore */
        }
      }
    },
    [bestScore, board, playTone, score],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowUp" || event.key === "w" || event.key === "W") {
        event.preventDefault();
        performMove("up");
      } else if (event.key === "ArrowDown" || event.key === "s" || event.key === "S") {
        event.preventDefault();
        performMove("down");
      } else if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") {
        event.preventDefault();
        performMove("left");
      } else if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") {
        event.preventDefault();
        performMove("right");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [performMove]);

  function handleUndo() {
    const last = history[history.length - 1];
    if (!last) return;
    setBoard(last.board);
    setScore(last.score);
    setHistory((prev) => prev.slice(0, -1));
    setStatusTip("已退回上一步，慢慢来不着急。");
  }

  function handleReset() {
    setBoard(initBoard());
    setScore(0);
    setHistory([]);
    setStatusTip("新开一局，静心合五行。");
  }

  const stuck = !hasMoves(board);
  const highest = getHighestTier(board);
  const highestInfo = TIERS[highest] ?? TIERS[1];

  return (
    <main className="play-shell">
      <SubpageHeader title="雅趣 · 五行合和" activeKey="play" useHeading />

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
              <span>最高境界</span>
              <strong>{highestInfo.name}</strong>
            </div>
          </div>

          <div className="play-hud-actions">
            <button
              type="button"
              className="play-mute-btn"
              onClick={handleUndo}
              disabled={history.length === 0}
            >
              悔一步
            </button>
            <button
              type="button"
              className="play-mute-btn"
              onClick={handleReset}
            >
              重开
            </button>
            <button
              type="button"
              className="play-mute-btn"
              onClick={() => setMuted((m) => !m)}
              aria-pressed={muted}
            >
              {muted ? "静音" : "五音"}
            </button>
            <Link href="/" className="play-back-link">
              回排盘 ↗
            </Link>
          </div>
        </div>

        <p className="play-tip-banner">{statusTip}</p>

        <div
          className="wuxing-board-wrap"
          onPointerDown={(event) => {
            pointerStartRef.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerUp={(event) => {
            const start = pointerStartRef.current;
            pointerStartRef.current = null;
            if (!start) return;
            const dx = event.clientX - start.x;
            const dy = event.clientY - start.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
            if (Math.abs(dx) > Math.abs(dy)) {
              performMove(dx > 0 ? "right" : "left");
            } else {
              performMove(dy > 0 ? "down" : "up");
            }
          }}
          aria-label="五行合和 4×4 棋盘，滑动或使用方向键合并"
        >
          <div className="wuxing-grid">
            {board.flatMap((row, r) =>
              row.map((val, c) => {
                const info = val ? TIERS[val] : null;
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`wuxing-cell${info ? " has-tile" : ""}`}
                    style={
                      info
                        ? {
                            background: info.bg,
                            color: info.fg,
                            borderColor: info.border,
                          }
                        : undefined
                    }
                  >
                    {info && (
                      <>
                        <strong>{info.name}</strong>
                        <small>{info.sub}</small>
                      </>
                    )}
                  </div>
                );
              }),
            )}
          </div>

          {stuck && (
            <div className="play-overlay">
              <div className="play-overlay-card">
                <span className="section-kicker">五行圆满</span>
                <h2>本局得分 {score} · 止于「{highestInfo.name}」</h2>
                <p>节奏不急，可以退一步继续微调，或重新开一局。</p>
                <div className="play-overlay-actions">
                  {history.length > 0 && (
                    <button type="button" className="play-secondary-btn" onClick={handleUndo}>
                      悔一步继续
                    </button>
                  )}
                  <button type="button" className="primary-button play-start-btn" onClick={handleReset}>
                    再来一局 <span>→</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="wuxing-chain-bar" aria-label="五行相生顺序">
          <span>相生序：</span>
          {Object.entries(TIERS).map(([tier, info], index) => (
            <span key={tier} className="wuxing-chain-step">
              {index > 0 && <i aria-hidden="true">→</i>}
              <b style={{ background: info.bg, color: info.fg, borderColor: info.border }}>
                {info.name}
              </b>
            </span>
          ))}
        </div>

        <p className="wuxing-controls-hint">
          电脑端使用方向键 / WASD；手机端直接在棋盘上向任意方向轻滑即可，无时间限制。
        </p>

        <div className="play-feature-crosslinks">
          <Link href="/chemistry" className="play-feature-link-card">
            <span className="play-feature-seal" aria-hidden="true">契</span>
            <div>
              <strong>相处化学反应卡</strong>
              <small>免费轻合盘 · 测测双人角色分工与相处锦囊，可发链接邀 TA 来合</small>
            </div>
            <i aria-hidden="true">›</i>
          </Link>
          <Link href="/cases?tab=timeline" className="play-feature-link-card">
            <span className="play-feature-seal is-jade" aria-hidden="true">卷</span>
            <div>
              <strong>专属人生时间轴手账</strong>
              <small>按干支岁月记录流年拐点、起卦应验与事后复盘</small>
            </div>
            <i aria-hidden="true">›</i>
          </Link>
        </div>
      </div>
    </main>
  );
}
