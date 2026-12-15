"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getDateGanzhiMeta,
  TIMELINE_CATEGORY_META,
  TIMELINE_MOOD_META,
  TIMELINE_TEMPLATES,
  TIMELINE_VERDICT_META,
  todayIsoDate,
  type TimelineCategory,
  type TimelineMood,
  type TimelineNote,
  type TimelineVerdict,
} from "../../lib/timeline";

export type TimelineChartOption = {
  id: string;
  label: string;
  chartType: "ziwei" | "bazi" | "zhouyi";
  href: string;
};

export type TimelineDraftSeed = {
  category?: TimelineCategory;
  chartId?: string | null;
  chartLabel?: string | null;
  title?: string;
  prediction?: string;
  key: number;
};

type FormState = {
  id: string | null;
  eventDate: string;
  category: TimelineCategory;
  chartId: string;
  chartLabel: string;
  title: string;
  prediction: string;
  reality: string;
  verdict: TimelineVerdict;
  mood: TimelineMood;
};

function emptyForm(seed?: Partial<FormState>): FormState {
  return {
    id: null,
    eventDate: todayIsoDate(),
    category: "ziwei",
    chartId: "",
    chartLabel: "",
    title: "",
    prediction: "",
    reality: "",
    verdict: "watching",
    mood: "calm",
    ...seed,
  };
}

export default function LifeTimelineView({
  charts,
  draftSeed,
  onClearDraftSeed,
}: {
  charts: TimelineChartOption[];
  draftSeed?: TimelineDraftSeed | null;
  onClearDraftSeed?: () => void;
}) {
  const [notes, setNotes] = useState<TimelineNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | TimelineCategory>("all");
  const [verdictFilter, setVerdictFilter] = useState<"all" | TimelineVerdict>("all");
  const [query, setQuery] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [form, setForm] = useState<FormState>(() => emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TimelineNote | null>(null);
  const [deleting, setDeleting] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/timeline", { cache: "no-store" });
      const data = (await response.json()) as { notes?: TimelineNote[]; error?: string };
      if (!response.ok) throw new Error(data.error || "暂时无法读取人生时间轴手账。");
      setNotes(data.notes ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "暂时无法读取人生时间轴手账。");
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
    if (!draftSeed) return;
    setForm(
      emptyForm({
        category: draftSeed.category ?? "ziwei",
        chartId: draftSeed.chartId ?? "",
        chartLabel: draftSeed.chartLabel ?? "",
        title: draftSeed.title ?? "",
        prediction: draftSeed.prediction ?? "",
      }),
    );
    setFormError("");
    setComposerOpen(true);
    onClearDraftSeed?.();
  }, [draftSeed, onClearDraftSeed]);

  const chartHrefMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of charts) map.set(c.id, c.href);
    return map;
  }, [charts]);

  const stats = useMemo(() => {
    const matched = notes.filter((n) => n.verdict === "matched" || n.verdict === "partial").length;
    const watching = notes.filter((n) => n.verdict === "watching").length;
    const years = new Set(notes.map((n) => n.eventDate.slice(0, 4))).size;
    return { total: notes.length, matched, watching, years };
  }, [notes]);

  const visibleNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (verdictFilter !== "all" && item.verdict !== verdictFilter) return false;
      if (!q) return true;
      return `${item.title} ${item.prediction} ${item.reality} ${item.chartLabel ?? ""} ${item.eventDate}`.toLowerCase().includes(q);
    });
  }, [notes, categoryFilter, verdictFilter, query]);

  const groupedByYear = useMemo(() => {
    const groups: Array<{ year: string; yearGanZhi: string; items: TimelineNote[] }> = [];
    const byYear = new Map<string, TimelineNote[]>();
    for (const item of visibleNotes) {
      const year = item.eventDate.slice(0, 4);
      const list = byYear.get(year) ?? [];
      list.push(item);
      byYear.set(year, list);
    }
    for (const [year, items] of byYear.entries()) {
      const sampleMeta = getDateGanzhiMeta(`${year}-06-15`);
      groups.push({
        year,
        yearGanZhi: sampleMeta?.yearGanZhi ?? "",
        items,
      });
    }
    return groups;
  }, [visibleNotes]);

  const datePreview = useMemo(() => getDateGanzhiMeta(form.eventDate), [form.eventDate]);

  function openNew(preset?: Partial<FormState>) {
    setForm(emptyForm(preset));
    setFormError("");
    setComposerOpen(true);
  }

  function openEdit(note: TimelineNote) {
    setForm({
      id: note.id,
      eventDate: note.eventDate,
      category: note.category,
      chartId: note.chartId ?? "",
      chartLabel: note.chartLabel ?? "",
      title: note.title,
      prediction: note.prediction,
      reality: note.reality,
      verdict: note.verdict,
      mood: note.mood,
    });
    setFormError("");
    setComposerOpen(true);
  }

  async function saveForm(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!form.title.trim()) {
      setFormError("请先写一句手账标题。");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const selectedChart = charts.find((c) => c.id === form.chartId);
      const payload = {
        eventDate: form.eventDate,
        category: form.category,
        chartId: form.chartId || null,
        chartLabel: selectedChart ? selectedChart.label : (form.chartLabel.trim() || null),
        title: form.title.trim(),
        prediction: form.prediction.trim(),
        reality: form.reality.trim(),
        verdict: form.verdict,
        mood: form.mood,
      };
      const isEdit = Boolean(form.id);
      const response = await fetch(isEdit ? `/api/timeline/${form.id}` : "/api/timeline", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { note?: TimelineNote; error?: string };
      if (!response.ok || !data.note) {
        throw new Error(data.error || "保存失败，请稍后重试。");
      }
      const saved = data.note;
      setNotes((prev) => {
        const next = isEdit ? prev.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...prev];
        return [...next].sort((a, b) => b.eventDate.localeCompare(a.eventDate) || b.createdAt.localeCompare(a.createdAt));
      });
      setComposerOpen(false);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "保存失败，请稍后重试。");
    } finally {
      setSaving(false);
    }
  }

  async function cycleVerdict(note: TimelineNote) {
    if (togglingId) return;
    const nextVerdict = TIMELINE_VERDICT_META[note.verdict].next;
    setTogglingId(note.id);
    try {
      const response = await fetch(`/api/timeline/${note.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ verdict: nextVerdict }),
      });
      const data = (await response.json()) as { note?: TimelineNote; error?: string };
      if (!response.ok || !data.note) throw new Error(data.error || "更新状态失败。");
      const updated = data.note;
      setNotes((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "更新状态失败。");
    } finally {
      setTogglingId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/timeline/${pendingDelete.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("删除失败，请重试。");
      setNotes((prev) => prev.filter((item) => item.id !== pendingDelete.id));
      setPendingDelete(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "删除失败，请重试。");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="timeline-view" aria-label="专属人生时间轴手账">
      <div className="timeline-hero-row">
        <div>
          <h2>专属人生时间轴手账</h2>
          <p>记下每一次流年拐点、起卦提醒与现实印证，按干支岁月排成属于你的人生复盘本。</p>
        </div>
        <button type="button" className="app-primary-link timeline-add-btn" onClick={() => openNew()}>
          ＋ 记一笔手账
        </button>
      </div>

      <div className="timeline-stats-grid" aria-label="手账统计">
        <div className="timeline-stat-card">
          <span>累计记录</span>
          <strong>{stats.total}</strong>
        </div>
        <div className="timeline-stat-card is-matched">
          <span>已有应验</span>
          <strong>{stats.matched}</strong>
        </div>
        <div className="timeline-stat-card">
          <span>持续观察</span>
          <strong>{stats.watching}</strong>
        </div>
        <div className="timeline-stat-card">
          <span>记录跨度</span>
          <strong>{stats.years} 年</strong>
        </div>
      </div>

      {composerOpen && (
        <form className="timeline-composer" onSubmit={saveForm}>
          <div className="timeline-composer-head">
            <div>
              <span className="section-kicker">{form.id ? "编辑印证记录" : "新增人生节点"}</span>
              <h3>{form.id ? "修订这条手账" : "记下此刻的盘象与现实"}</h3>
            </div>
            <button type="button" className="timeline-close-btn" onClick={() => setComposerOpen(false)} aria-label="收起手账编辑区">
              收起
            </button>
          </div>

          {!form.id && (
            <div className="timeline-template-row" aria-label="快速套用模板">
              <span>快速开头：</span>
              {TIMELINE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  className="timeline-template-chip"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      category: tpl.category,
                      title: tpl.title,
                      prediction: tpl.prediction,
                      mood: tpl.mood,
                    }))
                  }
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          )}

          <div className="timeline-form-grid">
            <label className="timeline-field">
              <span>事件日期</span>
              <input
                type="date"
                value={form.eventDate}
                onChange={(e) => setForm((prev) => ({ ...prev, eventDate: e.target.value }))}
                required
              />
              {datePreview && (
                <em className="timeline-ganzhi-preview">
                  {datePreview.yearGanZhi} · {datePreview.monthGanZhi} · {datePreview.dayGanZhi} · {datePreview.lunarLabel}
                  {datePreview.solarTerm ? ` · 节气：${datePreview.solarTerm}` : ""}
                </em>
              )}
            </label>

            <label className="timeline-field">
              <span>关联已存命盘 / 卦例（选填）</span>
              <select
                value={form.chartId}
                onChange={(e) => {
                  const chosen = charts.find((c) => c.id === e.target.value);
                  setForm((prev) => ({
                    ...prev,
                    chartId: e.target.value,
                    chartLabel: chosen ? chosen.label : "",
                    category: chosen ? chosen.chartType : prev.category,
                  }));
                }}
              >
                <option value="">不关联特定命盘</option>
                {charts.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{TIMELINE_CATEGORY_META[c.chartType].badge}] {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="timeline-chip-group">
            <span>记录类型</span>
            <div className="timeline-chips">
              {(["ziwei", "bazi", "zhouyi", "life"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`timeline-chip${form.category === cat ? " active" : ""}`}
                  onClick={() => setForm((prev) => ({ ...prev, category: cat }))}
                >
                  <i>{TIMELINE_CATEGORY_META[cat].badge}</i>
                  {TIMELINE_CATEGORY_META[cat].label}
                </button>
              ))}
            </div>
          </div>

          <label className="timeline-field">
            <span>节点标题</span>
            <input
              type="text"
              maxLength={80}
              placeholder="例如：丙午年冬月 · 收到新机会，决定暂缓跳槽"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              required
            />
          </label>

          <div className="timeline-form-grid">
            <label className="timeline-field">
              <span>当时盘象 / 卦象提示（选填）</span>
              <textarea
                rows={3}
                maxLength={500}
                placeholder="例如：流年官禄动，周易得火天大有，提醒先稳核心人脉再出手…"
                value={form.prediction}
                onChange={(e) => setForm((prev) => ({ ...prev, prediction: e.target.value }))}
              />
            </label>

            <label className="timeline-field">
              <span>现实发生与事后复盘（选填，日后可随时补记）</span>
              <textarea
                rows={3}
                maxLength={800}
                placeholder="例如：两周后旧项目突然拿到追加预算，幸好当时没急着裸辞…"
                value={form.reality}
                onChange={(e) => setForm((prev) => ({ ...prev, reality: e.target.value }))}
              />
            </label>
          </div>

          <div className="timeline-form-grid">
            <div className="timeline-chip-group">
              <span>印证状态</span>
              <div className="timeline-chips">
                {(["watching", "matched", "partial", "shifted"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`timeline-chip verdict-${v}${form.verdict === v ? " active" : ""}`}
                    onClick={() => setForm((prev) => ({ ...prev, verdict: v }))}
                  >
                    {TIMELINE_VERDICT_META[v].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="timeline-chip-group">
              <span>当时心境</span>
              <div className="timeline-chips">
                {(["calm", "bright", "turning", "caution"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`timeline-chip${form.mood === m ? " active" : ""}`}
                    onClick={() => setForm((prev) => ({ ...prev, mood: m }))}
                  >
                    <i>{TIMELINE_MOOD_META[m].seal}</i>
                    {TIMELINE_MOOD_META[m].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {formError && <p className="timeline-form-error" role="alert">{formError}</p>}

          <div className="timeline-composer-actions">
            <button type="button" className="timeline-cancel-btn" onClick={() => setComposerOpen(false)} disabled={saving}>
              取消
            </button>
            <button type="submit" className="timeline-save-btn" disabled={saving}>
              {saving ? "保存中…" : form.id ? "保存修改" : "写入时间轴"}
            </button>
          </div>
        </form>
      )}

      <div className="timeline-toolbar">
        <label className="archive-search timeline-search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            aria-label="搜索人生手账"
            placeholder="搜索标题、盘象提示、现实复盘或年份"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>

        <div className="archive-filter timeline-filter-row" aria-label="手账筛选">
          {(["all", "ziwei", "bazi", "zhouyi", "life"] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              className={categoryFilter === cat ? "active" : ""}
              aria-pressed={categoryFilter === cat}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat === "all" ? "全部" : TIMELINE_CATEGORY_META[cat].label}
            </button>
          ))}
          <select
            className="timeline-verdict-select"
            aria-label="按印证状态筛选"
            value={verdictFilter}
            onChange={(e) => setVerdictFilter(e.target.value as "all" | TimelineVerdict)}
          >
            <option value="all">全部状态</option>
            <option value="watching">观察中</option>
            <option value="matched">已应验</option>
            <option value="partial">部分应验</option>
            <option value="shifted">另有转机</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="app-inline-notice" role="alert">
          {error}
          <button type="button" onClick={() => void refresh()} disabled={loading}>重试</button>
        </div>
      )}

      {loading ? (
        <div className="archive-loading" role="status">正在展开你的时间轴手账…</div>
      ) : groupedByYear.length > 0 ? (
        <div className="timeline-years">
          {groupedByYear.map((group) => (
            <section className="timeline-year-group" key={group.year}>
              <header className="timeline-year-header">
                <span className="timeline-year-dot" aria-hidden="true" />
                <h3>{group.year}</h3>
                {group.yearGanZhi && <em>{group.yearGanZhi}</em>}
                <small>{group.items.length} 条记录</small>
              </header>

              <div className="timeline-list">
                {group.items.map((note) => {
                  const gz = getDateGanzhiMeta(note.eventDate);
                  const catMeta = TIMELINE_CATEGORY_META[note.category];
                  const verdictMeta = TIMELINE_VERDICT_META[note.verdict];
                  const moodMeta = TIMELINE_MOOD_META[note.mood];
                  const linkedHref = note.chartId ? chartHrefMap.get(note.chartId) : undefined;
                  return (
                    <article className="timeline-entry" key={note.id}>
                      <div className="timeline-entry-rail" aria-hidden="true">
                        <span className={`timeline-node-badge cat-${note.category}`}>{catMeta.badge}</span>
                      </div>

                      <div className="timeline-entry-card">
                        <div className="timeline-entry-top">
                          <div className="timeline-entry-date">
                            <strong>{note.eventDate.slice(5)}</strong>
                            {gz && (
                              <span>
                                {gz.monthGanZhi} · {gz.lunarLabel}
                                {gz.solarTerm ? ` · ${gz.solarTerm}` : ""}
                              </span>
                            )}
                          </div>
                          <div className="timeline-entry-badges">
                            <span className="timeline-mood-pill" title={`心境：${moodMeta.label}`}>
                              <i>{moodMeta.seal}</i> {moodMeta.label}
                            </span>
                            <button
                              type="button"
                              className={`timeline-verdict-pill tone-${verdictMeta.tone}`}
                              onClick={() => void cycleVerdict(note)}
                              disabled={togglingId === note.id}
                              title="轻点切换印证状态"
                            >
                              {togglingId === note.id ? "更新中…" : verdictMeta.label}
                            </button>
                          </div>
                        </div>

                        <h4 className="timeline-entry-title">{note.title}</h4>

                        {note.chartLabel && (
                          <div className="timeline-linked-row">
                            {linkedHref ? (
                              <Link href={linkedHref} className="timeline-linked-pill">
                                关联档案：{note.chartLabel} ↗
                              </Link>
                            ) : (
                              <span className="timeline-linked-pill is-static">关联档案：{note.chartLabel}</span>
                            )}
                          </div>
                        )}

                        {(note.prediction || note.reality) && (
                          <div className="timeline-contrast-grid">
                            {note.prediction && (
                              <div className="timeline-contrast-box is-prediction">
                                <span>当时盘象 / 提示</span>
                                <p>{note.prediction}</p>
                              </div>
                            )}
                            {note.reality && (
                              <div className="timeline-contrast-box is-reality">
                                <span>现实印证 / 复盘</span>
                                <p>{note.reality}</p>
                              </div>
                            )}
                          </div>
                        )}

                        <footer className="timeline-entry-footer">
                          <span>{catMeta.label}</span>
                          <div className="timeline-entry-actions">
                            <button type="button" onClick={() => openEdit(note)}>编辑 / 补记</button>
                            <button type="button" className="is-danger" onClick={() => setPendingDelete(note)}>删除</button>
                          </div>
                        </footer>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="archive-empty timeline-empty">
          <span aria-hidden="true">卷</span>
          <h3>{query || categoryFilter !== "all" || verdictFilter !== "all" ? "没有找到匹配的手账记录" : "开启你的专属人生时间轴"}</h3>
          <p>
            {query || categoryFilter !== "all" || verdictFilter !== "all"
              ? "换个关键词或筛选条件试试。"
              : "每次看流年、起一卦或遇到人生拐点时顺手记两句，过几个月回头对照，就是最真实、最有价值的个人经验档案。"}
          </p>
          <div className="timeline-empty-actions">
            <button type="button" className="app-primary-link" onClick={() => openNew()}>
              ＋ 写下第一条手账
            </button>
            <button
              type="button"
              className="timeline-secondary-btn"
              onClick={() => openNew({ category: "zhouyi", title: "一次值得复盘的起卦", prediction: "记下当时的卦象与心里最在意的事…" })}
            >
              记一次周易应验
            </button>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div className="app-confirm-backdrop">
          <section className="app-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="timeline-delete-title">
            <h2 id="timeline-delete-title">删除这条手账？</h2>
            <p>「{pendingDelete.title}」删除后无法恢复。</p>
            <div>
              <button type="button" disabled={deleting} onClick={() => setPendingDelete(null)}>取消</button>
              <button type="button" className="is-destructive" disabled={deleting} onClick={() => void confirmDelete()} autoFocus>
                {deleting ? "删除中…" : "删除"}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
