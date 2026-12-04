import { getDatabase } from "./database";
import { maskEmail } from "./email-code";
export { generateInviteCode, inviteCodeHash, normalizeInviteCode } from "./invite-code";

export async function listInviteCodes() {
  const db = await getDatabase();
  const now = Math.floor(Date.now() / 1000);
  const result = await db.prepare(
    `SELECT id, code_hint AS codeHint, label, max_uses AS maxUses, use_count AS useCount,
      expires_at AS expiresAt, disabled, created_at AS createdAt, last_used_at AS lastUsedAt
     FROM invite_codes ORDER BY created_at DESC LIMIT 100`,
  ).all<{ id: string; codeHint: string; label: string; maxUses: number; useCount: number; expiresAt: number | null; disabled: number; createdAt: number; lastUsedAt: number | null }>();
  return (result.results ?? []).map((row) => ({
    ...row,
    maxUses: Number(row.maxUses),
    useCount: Number(row.useCount),
    disabled: Boolean(row.disabled),
    expired: row.expiresAt != null && Number(row.expiresAt) <= now,
    expiresAt: row.expiresAt == null ? null : Number(row.expiresAt),
    createdAt: Number(row.createdAt),
    lastUsedAt: row.lastUsedAt == null ? null : Number(row.lastUsedAt),
  }));
}

export async function listInviteRedemptions(filters: { inviteId?: string; query?: string } = {}) {
  const db = await getDatabase();
  const inviteId = filters.inviteId?.trim() || "";
  const query = filters.query?.trim().toLocaleLowerCase() || "";
  const like = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const result = await db.prepare(
    `SELECT r.id, r.invite_id AS inviteId, r.user_id AS userId, r.redeemed_at AS redeemedAt,
       i.code_hint AS codeHint, i.label AS inviteLabel,
       u.username AS username, u.email AS email, u.status AS userStatus
     FROM invite_redemptions r
     JOIN invite_codes i ON i.id = r.invite_id
     LEFT JOIN users u ON u.id = r.user_id
     WHERE (? = '' OR r.invite_id = ?)
       AND (? = '' OR lower(COALESCE(u.username, '')) LIKE ? ESCAPE '\\' OR lower(COALESCE(u.email, '')) LIKE ? ESCAPE '\\')
     ORDER BY r.redeemed_at DESC
     LIMIT 200`,
  ).bind(inviteId, inviteId, query, like, like).all<{
    id: string; inviteId: string; userId: string; redeemedAt: number; codeHint: string; inviteLabel: string;
    username: string | null; email: string | null; userStatus: string | null;
  }>();
  return (result.results ?? []).map((row) => ({
    ...row,
    maskedEmail: row.email ? maskEmail(row.email) : null,
    email: undefined,
    redeemedAt: Number(row.redeemedAt),
    userStatus: row.userStatus ?? "unknown",
  }));
}
