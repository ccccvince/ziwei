"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type Announcement = {
  title: string;
  content: string;
  enabled: boolean;
  updatedAt: number;
};

const SEEN_KEY = "zhiwei-announcement-seen";

export default function AnnouncementPanel() {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch("/api/announcement", { cache: "no-store" })
      .then((response) => response.json() as Promise<{ announcement: Announcement | null }>)
      .then((payload) => {
        if (!active || !payload.announcement) return;
        setAnnouncement(payload.announcement);
        const isUnread = window.localStorage.getItem(SEEN_KEY) !== String(payload.announcement.updatedAt);
        setUnread(isUnread);
        if (isUnread) setOpen(true);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setUnread(false);
        window.localStorage.setItem(SEEN_KEY, String(announcement?.updatedAt ?? 0));
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", close);
    };
  }, [open, announcement]);

  if (!announcement) return null;

  function showAnnouncement() {
    setOpen(true);
    setUnread(false);
    window.localStorage.setItem(SEEN_KEY, String(announcement?.updatedAt ?? 0));
  }

  function closeAnnouncement() {
    setOpen(false);
    setUnread(false);
    window.localStorage.setItem(SEEN_KEY, String(announcement?.updatedAt ?? 0));
  }

  return (
    <div className="announcement-shell">
      <button
        className={`announcement-trigger${unread ? " has-unread" : ""}`}
        type="button"
        onClick={showAnnouncement}
        aria-label={unread ? "查看新公告" : "查看公告"}
        aria-haspopup="dialog"
      >
        <span aria-hidden="true">告</span>
        {unread && <i aria-hidden="true" />}
      </button>
      {open && createPortal(
        <div className="announcement-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) closeAnnouncement(); }}>
          <section className="announcement-dialog" role="dialog" aria-modal="true" aria-labelledby="announcement-title">
            <button className="announcement-close" type="button" onClick={closeAnnouncement} aria-label="关闭公告">×</button>
            <span className="section-kicker">最新通知</span>
            <h2 id="announcement-title">{announcement.title}</h2>
            <p>{announcement.content}</p>
            <small>{announcement.updatedAt ? new Date(announcement.updatedAt * 1000).toLocaleString("zh-CN") : ""}</small>
            <button className="announcement-confirm" type="button" onClick={closeAnnouncement}>知道了</button>
          </section>
        </div>,
        document.body,
      )}
    </div>
  );
}
