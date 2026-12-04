import { getDatabase } from "./database";

export type Announcement = {
  title: string;
  content: string;
  enabled: boolean;
  updatedAt: number;
};

const DEFAULT_ANNOUNCEMENT: Announcement = {
  title: "网站公告",
  content: "",
  enabled: false,
  updatedAt: 0,
};

export async function getAnnouncement(includeDisabled = false) {
  const db = await getDatabase();
  const row = await db.prepare(
    "SELECT title, content, enabled, updated_at AS updatedAt FROM announcements WHERE id = 'default'",
  ).first<{ title: string; content: string; enabled: number; updatedAt: number }>();
  const announcement = row ? {
    title: row.title,
    content: row.content,
    enabled: Boolean(row.enabled),
    updatedAt: Number(row.updatedAt),
  } : DEFAULT_ANNOUNCEMENT;
  if (!includeDisabled && (!announcement.enabled || !announcement.content.trim())) return null;
  return announcement;
}

export async function saveAnnouncement(input: Pick<Announcement, "title" | "content" | "enabled">) {
  const title = input.title.trim().slice(0, 60) || "网站公告";
  const content = input.content.trim().slice(0, 600);
  const now = Math.floor(Date.now() / 1000);
  const db = await getDatabase();
  await db.prepare(
    `INSERT INTO announcements (id, title, content, enabled, updated_at)
     VALUES ('default', ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, content = excluded.content,
       enabled = excluded.enabled, updated_at = excluded.updated_at`,
  ).bind(title, content, input.enabled && Boolean(content) ? 1 : 0, now).run();
  return getAnnouncement(true);
}
