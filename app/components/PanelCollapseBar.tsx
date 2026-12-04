"use client";

import { useEffect, useRef, useState } from "react";

export function isDesktopViewport() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(min-width: 821px)").matches;
}

export type SwitcherSavedItem = {
  id: string;
  label: string;
  meta: string;
};

export default function PanelCollapseBar({
  kicker,
  title,
  summary,
  editLabel,
  switchLabel,
  newLabel = "＋ 新建",
  items,
  activeId,
  onExpand,
  onSelect,
  onManage,
  onNew,
  emptyHint = "还没有保存的档案。请展开左侧栏完成填写并保存。",
}: {
  kicker: string;
  title: string;
  summary: string;
  editLabel: string;
  switchLabel: string;
  newLabel?: string;
  items: SwitcherSavedItem[];
  activeId?: string | null;
  onExpand: () => void;
  onSelect: (id: string) => void;
  onManage: () => void;
  onNew?: () => void;
  emptyHint?: string;
}) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    function onPointerDown(event: MouseEvent | TouchEvent) {
      if (shellRef.current && !shellRef.current.contains(event.target as Node)) {
        setPopoverOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setPopoverOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [popoverOpen]);

  const activeItem = activeId ? items.find((item) => item.id === activeId) : null;

  return (
    <div className="panel-collapse-bar" ref={shellRef}>
      <div className="panel-collapse-info">
        <span className="panel-collapse-kicker">{kicker}</span>
        <strong>{title}</strong>
        {summary && <small>{summary}</small>}
      </div>

      <div className="panel-collapse-actions">
        <div className="panel-switcher-wrap">
          <button
            type="button"
            className={`panel-switch-btn${popoverOpen ? " active" : ""}`}
            onClick={() => setPopoverOpen((current) => !current)}
            aria-expanded={popoverOpen}
            aria-haspopup="true"
          >
            <span>⇄ {activeItem ? `${switchLabel} · ${activeItem.label}` : switchLabel}</span>
            <b>{items.length}</b>
          </button>

          {popoverOpen && (
            <div className="panel-switcher-popover" role="dialog" aria-label={switchLabel}>
              <div className="panel-switcher-head">
                <strong>已保存档案（{items.length}）</strong>
                <button
                  type="button"
                  onClick={() => {
                    setPopoverOpen(false);
                    onManage();
                  }}
                >
                  管理 / 新增 →
                </button>
              </div>
              {items.length === 0 ? (
                <div className="panel-switcher-empty">
                  <p>{emptyHint}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setPopoverOpen(false);
                      onExpand();
                    }}
                  >
                    展开填写 →
                  </button>
                </div>
              ) : (
                <div className="panel-switcher-list">
                  {items.map((item) => {
                    const isCurrent = item.id === activeId;
                    return (
                      <button
                        type="button"
                        key={item.id}
                        className={`panel-switcher-item${isCurrent ? " is-current" : ""}`}
                        onClick={() => {
                          setPopoverOpen(false);
                          onSelect(item.id);
                        }}
                      >
                        <div>
                          <span>{item.label}</span>
                          <small>{item.meta}</small>
                        </div>
                        {isCurrent && <em>当前</em>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <button type="button" className="panel-edit-btn" onClick={onExpand}>
          {editLabel}
        </button>

        {onNew && (
          <button type="button" className="panel-new-btn" onClick={onNew}>
            {newLabel}
          </button>
        )}
      </div>
    </div>
  );
}
