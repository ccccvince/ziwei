"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { loadChatDraft } from "../../lib/client/chat-memory";
import {
  cleanAiExcerpt,
  getDateGanzhiMeta,
  shanghaiIsoDateFromUnix,
  TIMELINE_CATEGORY_META,
  TIMELINE_MOOD_META,
  TIMELINE_TEMPLATES,
  TIMELINE_VERDICT_META,
  todayIsoDate,
  type TimelineCategory,
  type TimelineChatEntry,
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
  sourceMessageId?: string | null;
  eventDate?: string;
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
  sourceMessageId: string;
  title: string;
  prediction: string;
  reality: string;
  verdict: TimelineVerdict;
  mood: TimelineMood;
};

type UnifiedItem =
  | { kind: "note"; id: string; eventDate: string; createdAt: string; category: TimelineCategory; note: TimelineNote }
  | { kind: "chat"; id: string; eventDate: string; createdAt: string; category: "ziwei" | "bazi" | "zhouyi"; chat: TimelineChatEntry };

function emptyForm(seed?: Partial<FormState>): FormState {
  return {
    id: null,
    eventDate: todayIsoDate(),
    category: "ziwei",
    chartId: "",
    chartLabel: "",
    sourceMessageId: "",
    title: "",
    prediction: "",
    reality: "",
    verdict: "watching",
    mood: "calm",
    ...seed,
  };
}

function readLocalGuestChatEntries(promotedSourceIds: Set<string>): TimelineChatEntry[] {
  const scopes: Array<"ziwei" | "bazi" | "zhouyi"> = ["ziwei", "bazi", "zhouyi"];
  const results: TimelineChatEntry[] = [];
  for (const scope of scopes) {
    const draft = loadChatDraft(scope);
    if (!draft || !draft.messages.length) continue;
    const savedUnix = draft.savedAt ? Math.floor(draft.savedAt / 1000) : Math.floor(Date.now() / 1000);
    const eventDate = shanghaiIsoDateFromUnix(savedUnix);
    let pendingQ = "";
    draft.messages.forEach((msg, idx) => {
      if (msg.role === "user") {
        pendingQ = msg.content.trim();
      } else if (msg.role === "assistant" && msg.content.trim()) {
        const localSourceId = `local-${scope}-${idx}-${savedUnix}`;
        if (promotedSourceIds.has(localSourceId)) {
          pendingQ = "";
          return;
        }
        results.push({
          id: `chat-${localSourceId}`,
          sourceMessageId: localSourceId,
          threadId: draft.threadId || `local-${scope}`,
          threadTitle: (pendingQ || "本机 AI 问盘").slice(0, 40),
          eventDate,
          category: scope,
          question: pendingQ || "AI 问盘解读",
          answer: msg.content.trim(),
          createdAt: new Date(savedUnix * 1000 + idx).toISOString(),
        });
        pendingQ = "";
      }
    });
  }
  return results;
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
  const [chatEntries, setChatEntries] = useState<TimelineChatEntry[]>([]);
  const [includeChats, setIncludeChats] = useState(true);
  const [expandedChatIds, setExpandedChatIds] = useState<Record<string, boolean>>({});
  const [promotingChatId, setPromotingChatId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | TimelineCategory>("all");
  const [verdictFilter, setVerdictFilter] = useState<"all" | TimelineVerdict | "ai">("all");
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
      const data = (await response.json()) as {
        notes?: TimelineNote[];
        chatEntries?: TimelineChatEntry[];
        authenticated?: boolean;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "暂时无法读取人生时间轴手账。");
      const loadedNotes = data.notes ?? [];
      setNotes(loadedNotes);
      const serverChats = data.chatEntries ?? [];
      if (data.authenticated) {
        setChatEntries(serverChats);
      } else {
        const promotedIds = new Set(
          loadedNotes.map((n) => n.sourceMessageId).filter((v): v is string => Boolean(v)),
        );
        setChatEntries(readLocalGuestChatEntries(promotedIds));
      }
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
        eventDate: draftSeed.eventDate ?? todayIsoDate(),
        category: draftSeed.category ?? "ziwei",
        chartId: draftSeed.chartId ?? "",
        chartLabel: draftSeed.chartLabel ?? "",
        sourceMessageId: draftSeed.sourceMessageId ?? "",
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

  const promotedSourceIds = useMemo(
    () => new Set(notes.map((n) => n.sourceMessageId).filter((v): v is string => Boolean(v))),
    [notes],
  );

  const activeChatEntries = useMemo(
    () => chatEntries.filter((c) => !promotedSourceIds.has(c.sourceMessageId)),
    [chatEntries, promotedSourceIds],
  );

  const stats = useMemo(() => {
    const matched = notes.filter((n) => n.verdict === "matched" || n.verdict === "partial").length;
    const allDates = [
      ...notes.map((n) => n.eventDate.slice(0, 4)),
      ...(includeChats ? activeChatEntries.map((c) => c.eventDate.slice(0, 4)) : []),
    ];
    const years = new Set(allDates).size;
    return {
      notesTotal: notes.length,
      chatsTotal: activeChatEntries.length,
      matched,
      years,
    };
  }, [notes, activeChatEntries, includeChats]);

  const visibleItems = useMemo<UnifiedItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: UnifiedItem[] = [];

    if (verdictFilter !== "ai") {
      for (const item of notes) {
        if (categoryFilter !== "all" && item.category !== categoryFilter) continue;
        if (verdictFilter !== "all" && item.verdict !== verdictFilter) continue;
        if (q) {
          const hay = `${item.title} ${item.prediction} ${item.reality} ${item.chartLabel ?? ""} ${item.eventDate}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        list.push({
          kind: "note",
          id: item.id,
          eventDate: item.eventDate,
          createdAt: item.createdAt,
          category: item.category,
          note: item,
        });
      }
    }

    if (includeChats && (verdictFilter === "all" || verdictFilter === "ai")) {
      for (const chat of activeChatEntries) {
        if (categoryFilter !== "all" && chat.category !== categoryFilter) continue;
        if (q) {
          const hay = `${chat.question} ${chat.answer} ${chat.threadTitle} ${chat.eventDate}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        list.push({
          kind: "chat",
          id: chat.id,
          eventDate: chat.eventDate,
          createdAt: chat.createdAt,
          category: chat.category,
          chat,
        });
      }
    }

    list.sort((a, b) => b.eventDate.localeCompare(a.eventDate) || b.createdAt.localeCompare(a.createdAt));
    return list;
  }, [notes, activeChatEntries, includeChats, categoryFilter, verdictFilter, query]);

  const groupedByYear = useMemo(() => {
    const groups: Array<{ year: string; yearGanZhi: string; items: UnifiedItem[] }> = [];
    const byYear = new Map<string, UnifiedItem[]>();
    for (const item of visibleItems) {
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
  }, [visibleItems]);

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
      sourceMessageId: note.sourceMessageId ?? "",
      title: note.title,
      prediction: note.prediction,
      reality: note.reality,
      verdict: note.verdict,
      mood: note.mood,
    });
    setFormError("");
    setComposerOpen(true);
  }

  function openPromoteChat(chat: TimelineChatEntry) {
    setForm(
      emptyForm({
        eventDate: chat.eventDate,
        category: chat.category,
        sourceMessageId: chat.sourceMessageId,
        title: Array.from(chat.question).slice(0, 72).join(""),
        prediction: cleanAiExcerpt(chat.answer, 480),
        reality: "",
        verdict: "watching",
        mood: "calm",
      }),
    );
    setFormError("");
    setComposerOpen(true);
    window.setTimeout(() => {
      document.querySelector(".timeline-composer")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 30);
  }

  async function quickPromoteChat(chat: TimelineChatEntry, verdict: TimelineVerdict) {
    if (promotingChatId) return;
    setPromotingChatId(chat.id);
    setError("");
    try {
      const response = await fetch("/api/timeline", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eventDate: chat.eventDate,
          category: chat.category,
          sourceMessageId: chat.sourceMessageId,
          title: Array.from(chat.question).slice(0, 72).join(""),
          prediction: cleanAiExcerpt(chat.answer, 480),
          reality: "",
          verdict,
          mood: verdict === "matched" ? "bright" : "calm",
        }),
      });
      const data = (await response.json()) as { note?: TimelineNote; error?: string };
      if (!response.ok || !data.note) throw new Error(data.error || "转入手账失败，请稍后重试。");
      const saved = data.note;
      setNotes((prev) => {
        const exists = prev.some((item) => item.id === saved.id);
        const next = exists ? prev.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...prev];
        return [...next].sort((a, b) => b.eventDate.localeCompare(a.eventDate) || b.createdAt.localeCompare(a.createdAt));
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "转入手账失败，请稍后重试。");
    } finally {
      setPromotingChatId(null);
    }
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
        sourceMessageId: form.sourceMessageId || null,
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
        const exists = prev.some((item) => item.id === saved.id);
        const next = exists ? prev.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...prev];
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
          <p>自动汇聚你的 AI 问盘记录与手动复盘手账，按干支岁月排成可回头印证的人生时间轴。</p>
        </div>
        <button type="button" className="app-primary-link timeline-add-btn" onClick={() => openNew()}>
          ＋ 记一笔手账
        </button>
      </div>

      <div className="timeline-stats-grid" aria-label="手账统计">
        <div className="timeline-stat-card">
          <span>手账记录</span>
          <strong>{stats.notesTotal}</strong>
        </div>
        <div className="timeline-stat-card is-ai">
          <span>AI 问盘</span>
          <strong>{stats.chatsTotal}</strong>
        </div>
        <div className="timeline-stat-card is-matched">
          <span>已有应验</span>
          <strong>{stats.matched}</strong>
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
              <span className="section-kicker">
                {form.id ? "编辑印证记录" : form.sourceMessageId ? "由 AI 问盘转入手账" : "新增人生节点"}
              </span>
              <h3>{form.id ? "修订这条手账" : form.sourceMessageId ? "为这条 AI 解读补记现实印证" : "记下此刻的盘象与现实"}</h3>
            </div>
            <button type="button" className="timeline-close-btn" onClick={() => setComposerOpen(false)} aria-label="收起手账编辑区">
              收起
            </button>
          </div>

          {!form.id && !form.sourceMessageId && (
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
            <span>节点标题（或当时向 AI 提的问题）</span>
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
              <span>当时盘象 / AI 解读摘要（选填）</span>
              <textarea
                rows={4}
                maxLength={500}
                placeholder="例如：流年官禄动，AI 提醒先稳核心节奏再出手…"
                value={form.prediction}
                onChange={(e) => setForm((prev) => ({ ...prev, prediction: e.target.value }))}
              />
            </label>

            <label className="timeline-field">
              <span>现实发生与事后复盘（选填，日后可随时补记）</span>
              <textarea
                rows={4}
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
            aria-label="搜索人生手账与 AI 提问"
            placeholder="搜索标题、AI 提问内容、解读摘要或年份"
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
          <button
            type="button"
            className={`timeline-ai-toggle${includeChats ? " active" : ""}`}
            aria-pressed={includeChats}
            onClick={() => setIncludeChats((v) => !v)}
            title="在时间轴中自动展示你向 AI 提问的历史记录"
          >
            {includeChats ? "✓ 含 AI 问盘" : "显示 AI 问盘"}
          </button>
          <select
            className="timeline-verdict-select"
            aria-label="按印证状态筛选"
            value={verdictFilter}
            onChange={(e) => setVerdictFilter(e.target.value as "all" | TimelineVerdict | "ai")}
          >
            <option value="all">全部状态</option>
            <option value="ai">仅看 AI 问盘</option>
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
                {group.items.map((item) => {
                  const gz = getDateGanzhiMeta(item.eventDate);
                  const catMeta = TIMELINE_CATEGORY_META[item.category];

                  if (item.kind === "chat") {
                    const chat = item.chat;
                    const expanded = Boolean(expandedChatIds[chat.id]);
                    const fullClean = cleanAiExcerpt(chat.answer, 2400);
                    const previewClean = cleanAiExcerpt(chat.answer, 180);
                    const hasMore = fullClean.length > previewClean.length + 10;
                    const isPromoting = promotingChatId === chat.id;
                    return (
                      <article className="timeline-entry is-ai-entry" key={chat.id}>
                        <div className="timeline-entry-rail" aria-hidden="true">
                          <span className={`timeline-node-badge cat-${chat.category}`}>{catMeta.badge}</span>
                        </div>

                        <div className="timeline-entry-card is-ai-card">
                          <div className="timeline-entry-top">
                            <div className="timeline-entry-date">
                              <strong>{chat.eventDate.slice(5)}</strong>
                              {gz && (
                                <span>
                                  {gz.monthGanZhi} · {gz.lunarLabel}
                                  {gz.solarTerm ? ` · ${gz.solarTerm}` : ""}
                                </span>
                              )}
                            </div>
                            <div className="timeline-entry-badges">
                              <span className="timeline-ai-badge">AI 问盘</span>
                            </div>
                          </div>

                          <h4 className="timeline-entry-title">问：{chat.question}</h4>

                          <div className="timeline-contrast-box is-ai-answer">
                            <span>知微 AI 解读</span>
                            <p>{expanded ? fullClean : previewClean}</p>
                            {hasMore && (
                              <button
                                type="button"
                                className="timeline-expand-btn"
                                onClick={() => setExpandedChatIds((prev) => ({ ...prev, [chat.id]: !prev[chat.id] }))}
                              >
                                {expanded ? "收起解读 ▴" : "展开完整解读 ▾"}
                              </button>
                            )}
                          </div>

                          <footer className="timeline-entry-footer">
                            <span>{catMeta.label} · 来自历史问盘</span>
                            <div className="timeline-entry-actions">
                              <button
                                type="button"
                                onClick={() => void quickPromoteChat(chat, "matched")}
                                disabled={isPromoting}
                              >
                                {isPromoting ? "保存中…" : "标为已应验"}
                              </button>
                              <button
                                type="button"
                                className="is-promote"
                                onClick={() => openPromoteChat(chat)}
                                disabled={isPromoting}
                              >
                                补记现实 / 转为手账
                              </button>
                            </div>
                          </footer>
                        </div>
                      </article>
                    );
                  }

                  const note = item.note;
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
                            {note.sourceMessageId && <span className="timeline-ai-badge is-subtle">来自 AI 问盘</span>}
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
                                <span>{note.sourceMessageId ? "当时 AI 解读要点" : "当时盘象 / 提示"}</span>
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
              : "你向知微 AI 提过的紫微、八字、周易问题都会自动按时间汇聚在这里，也可以随时手动记下流年转折与事后应验。"}
          </p>
          <div className="timeline-empty-actions">
            <button type="button" className="app-primary-link" onClick={() => openNew()}>
              ＋ 写下第一条手账
            </button>
            <Link href="/#chat" className="timeline-secondary-btn">
              去向 AI 问盘 ↗
            </Link>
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
