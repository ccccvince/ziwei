"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import SubpageHeader from "../components/SubpageHeader";
import LifeTimelineView, { type TimelineChartOption, type TimelineDraftSeed } from "../components/LifeTimelineView";

type SavedBirthSummary = {
  name?: string;
  gender?: string;
  calendar?: string;
  year?: string;
  month?: string;
  day?: string;
  hour?: string;
  minute?: string;
  birthPlace?: string;
};

type SavedChart = {
  id: string;
  label: string;
  form: SavedBirthSummary & {
    chartType?: "ziwei" | "bazi" | "zhouyi";
    synastry?: boolean;
    companion?: SavedBirthSummary;
    question?: string;
    method?: string;
    primaryName?: string;
    changedName?: string | null;
  };
  updatedAt: string;
};

export default function CasesPage() {
  const [activeView, setActiveView] = useState<"charts" | "timeline">("charts");
  const [draftSeed, setDraftSeed] = useState<TimelineDraftSeed | null>(null);
  const [charts, setCharts] = useState<SavedChart[]>([]);
  const [filter, setFilter] = useState<"all" | "ziwei" | "bazi" | "synastry" | "zhouyi">("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<SavedChart | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "timeline") {
      setActiveView("timeline");
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/charts", { cache: "no-store" });
      const data = await response.json() as { charts?: SavedChart[]; error?: string };
      if (!response.ok) throw new Error(data.error || "暂时无法读取档案，请重试。");
      setCharts(data.charts ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "暂时无法读取档案，请重试。");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh(); }, 0);
    window.addEventListener("zhiwei:auth-changed", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("zhiwei:auth-changed", refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (!pendingDelete) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape" && !deleting) setPendingDelete(null); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [pendingDelete, deleting]);

  async function deleteChart() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/charts/${pendingDelete.id}`, { method: "DELETE" });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "删除失败，请重试。");
      setCharts((items) => items.filter((item) => item.id !== pendingDelete.id));
      setPendingDelete(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "删除失败，请重试。");
    } finally {
      setDeleting(false);
    }
  }

  const chartOptions = useMemo<TimelineChartOption[]>(() => {
    return charts.map((item) => {
      const isZhouyi = item.form.chartType === "zhouyi";
      const isBazi = item.form.chartType === "bazi";
      const isSynastry = !isZhouyi && Boolean(item.form.synastry && item.form.companion);
      const href = isZhouyi
        ? `/zhouyi?chart=${encodeURIComponent(item.id)}#zhouyi-result`
        : isBazi
          ? `/bazi?chart=${encodeURIComponent(item.id)}${isSynastry ? "#bazi-synastry-result" : "#bazi-chart"}`
          : `/?chart=${encodeURIComponent(item.id)}${isSynastry ? "#synastry-result" : "#chart"}`;
      return {
        id: item.id,
        label: item.label,
        chartType: isZhouyi ? "zhouyi" : isBazi ? "bazi" : "ziwei",
        href,
      };
    });
  }, [charts]);

  const visibleCharts = charts.filter((item) => {
    const typeMatch = filter === "all"
      ? true
      : filter === "synastry"
        ? Boolean(item.form.synastry)
        : (item.form.chartType ?? "ziwei") === filter;
    const searchText = `${item.label} ${item.form.name ?? ""} ${item.form.birthPlace ?? ""} ${item.form.companion?.name ?? ""} ${item.form.companion?.birthPlace ?? ""} ${item.form.question ?? ""}`.toLowerCase();
    return typeMatch && searchText.includes(query.trim().toLowerCase());
  });

  function switchView(next: "charts" | "timeline") {
    setActiveView(next);
    const url = new URL(window.location.href);
    if (next === "timeline") url.searchParams.set("tab", "timeline");
    else url.searchParams.delete("tab");
    window.history.replaceState({}, "", url.toString());
  }

  function startJournalFromChart(item: SavedChart) {
    const cat = item.form.chartType === "zhouyi" ? "zhouyi" : item.form.chartType === "bazi" ? "bazi" : "ziwei";
    const defaultTitle = item.form.chartType === "zhouyi"
      ? `${item.form.primaryName || "周易起卦"} · ${item.form.question ? item.form.question.slice(0, 20) : "应验记录"}`
      : `${item.label} · 阶段印证`;
    const defaultPrediction = item.form.chartType === "zhouyi" && item.form.primaryName
      ? `本卦：${item.form.primaryName}${item.form.changedName ? ` → 变卦：${item.form.changedName}` : ""}`
      : "";
    setDraftSeed({
      category: cat,
      chartId: item.id,
      chartLabel: item.label,
      title: defaultTitle,
      prediction: defaultPrediction,
      key: Date.now(),
    });
    switchView("timeline");
  }

  return (
    <main className="app-shell archive-shell">
      <SubpageHeader title="档案" activeKey="cases" useHeading />
      <div className="archive-container">
        <div className="cases-view-tabs" role="tablist" aria-label="档案与人生手账切换">
          <button
            type="button"
            role="tab"
            aria-selected={activeView === "charts"}
            className={activeView === "charts" ? "active" : ""}
            onClick={() => switchView("charts")}
          >
            我的命盘
            <em>{charts.length}</em>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === "timeline"}
            className={activeView === "timeline" ? "active" : ""}
            onClick={() => switchView("timeline")}
          >
            人生时间轴手账
            <i>新</i>
          </button>
        </div>

        {activeView === "timeline" ? (
          <LifeTimelineView
            charts={chartOptions}
            draftSeed={draftSeed}
            onClearDraftSeed={() => setDraftSeed(null)}
          />
        ) : (
          <>
            <div className="archive-heading"><div><h2>我的命盘</h2><p>已保存 {charts.length} 份 · 紫微、八字、合盘与周易统一管理</p></div><Link href="/?new=1#top" className="app-primary-link">＋ 新建</Link></div>
            <label className="archive-search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg><input aria-label="搜索命盘" placeholder="搜索姓名、出生地或所问事项" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            <div className="archive-filter" aria-label="档案类型">
              {([
                { id: "all", label: "全部" },
                { id: "ziwei", label: "紫微" },
                { id: "bazi", label: "八字" },
                { id: "synastry", label: "合盘" },
                { id: "zhouyi", label: "周易" },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={filter === item.id}
                  className={filter === item.id ? "active" : ""}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
              <button type="button" className="archive-refresh" onClick={() => void refresh()} disabled={loading}>刷新</button>
            </div>
            {error && <div className="app-inline-notice" role="alert">{error}<button type="button" onClick={() => void refresh()} disabled={loading}>重试</button></div>}
            {loading ? <div className="archive-loading" role="status">正在读取档案…</div> : visibleCharts.length ? <div className="archive-list">
              {visibleCharts.map((item) => {
                const isZhouyi = item.form.chartType === "zhouyi";
                const isBazi = item.form.chartType === "bazi";
                const isSynastry = !isZhouyi && Boolean(item.form.synastry && item.form.companion);
                const companion = item.form.companion;
                const href = isZhouyi
                  ? `/zhouyi?chart=${encodeURIComponent(item.id)}#zhouyi-result`
                  : isBazi
                    ? `/bazi?chart=${encodeURIComponent(item.id)}${isSynastry ? "#bazi-synastry-result" : "#bazi-chart"}`
                    : `/?chart=${encodeURIComponent(item.id)}${isSynastry ? "#synastry-result" : "#chart"}`;
                return <article className="archive-card" key={item.id}>
                  <Link className="archive-card-main" href={href}>
                    <span className={`archive-symbol${isSynastry ? " synastry" : isZhouyi ? " zhouyi" : isBazi ? " bazi" : ""}`} aria-hidden="true">{isSynastry ? "合" : isZhouyi ? "易" : isBazi ? "八" : "紫"}</span>
                    <div className="archive-card-info">
                      <h3>{item.label}</h3>
                      {isZhouyi ? (
                        <>
                          <p>{item.form.question || "未记录所问事项"}</p>
                          <span>周易 · {item.form.method || "铜钱起卦"}{item.form.primaryName ? ` · ${item.form.primaryName}` : ""}</span>
                        </>
                      ) : isSynastry && companion ? (
                        <>
                          <p>甲 {item.form.year}.{item.form.month}.{item.form.day} ({item.form.gender}) × 乙 {companion.year}.{companion.month}.{companion.day} ({companion.gender})</p>
                          <span>{isBazi ? "八字合盘" : "紫微合盘"} · {item.form.calendar === "lunar" ? "农历" : "公历"} / {companion.calendar === "lunar" ? "农历" : "公历"}</span>
                        </>
                      ) : (
                        <>
                          <p>{item.form.year}.{item.form.month}.{item.form.day} · {(item.form.hour ?? "").padStart(2, "0")}:{(item.form.minute ?? "").padStart(2, "0")} · {item.form.gender}</p>
                          <span>{isBazi ? "八字" : "紫微"} · {item.form.calendar === "lunar" ? "农历" : "公历"}{item.form.birthPlace ? ` · ${item.form.birthPlace}` : ""}</span>
                        </>
                      )}
                    </div>
                    <span className="archive-chevron" aria-hidden="true">›</span>
                  </Link>
                  <div className="archive-card-footer">
                    <span>更新于 {new Date(item.updatedAt).toLocaleDateString("zh-CN")}</span>
                    <div className="archive-card-footer-actions">
                      <button type="button" className="archive-journal-btn" onClick={() => startJournalFromChart(item)}>记一条手账</button>
                      <button type="button" aria-label={`删除${item.label}`} onClick={() => setPendingDelete(item)}>删除</button>
                    </div>
                  </div>
                </article>;
              })}
            </div> : !error && <div className="archive-empty"><span aria-hidden="true">档</span><h3>{query || filter !== "all" ? "没有找到匹配的档案" : "还没有保存的档案"}</h3><p>{query || filter !== "all" ? "试试其他关键词，或切换档案类型。" : "排盘、合盘或起卦后点击“保存”，就能在这里随时查看。"}</p><Link className="app-primary-link" href="/">去排盘</Link></div>}
            <p className="archive-footnote">登录后，档案与人生手账均可在多设备同步查看。<Link href="/profile">前往我的 ›</Link></p>
          </>
        )}
      </div>
      {pendingDelete && <div className="app-confirm-backdrop"><section className="app-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="archive-delete-title"><h2 id="archive-delete-title">删除这份档案？</h2><p>「{pendingDelete.label}」删除后无法恢复。</p>{error && <p role="alert">{error}</p>}<div><button type="button" disabled={deleting} onClick={() => setPendingDelete(null)}>取消</button><button type="button" className="is-destructive" disabled={deleting} onClick={() => void deleteChart()} autoFocus>{deleting ? "删除中…" : "删除"}</button></div></section></div>}
    </main>
  );
}
