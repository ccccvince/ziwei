import { getDatabase } from "./database";
import { randomToken, sha256Hex } from "./auth-crypto";
import { requestIsSecure } from "./request-origin";

export { hashPassword, normalizeUsername, sha256Hex, validatePassword, validateUsername, verifyPassword } from "./auth-crypto";
export { isSameOriginRequest } from "./request-origin";

const SESSION_COOKIE = "zhiwei_session";
const VISITOR_COOKIE = "xuanshu_uid";
const SESSION_SECONDS = 60 * 60 * 24 * 30;

export type AccountUser = {
  id: string;
  username: string;
  email: string | null;
  status: string;
  vip: number;
  vipExpiresAt: number | null;
  referralCode?: string | null;
};

const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function generateReferralCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const chars = Array.from(bytes, (byte) => REF_ALPHABET[byte % REF_ALPHABET.length]).join("");
  return `ZW${chars}`;
}

export function isUserVipActive(user: { vip?: number | null; vipExpiresAt?: number | null } | null | undefined): boolean {
  if (!user || !user.vip || user.vip <= 0) return false;
  if (!user.vipExpiresAt || user.vipExpiresAt === 0) return true;
  return user.vipExpiresAt > Math.floor(Date.now() / 1000);
}

function cookieValue(request: Request, name: string) {
  const header = request.headers.get("cookie") || "";
  const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : "";
}

function secureCookie(request: Request) {
  return requestIsSecure(request) ? "; Secure" : "";
}

export async function getAccountUser(request: Request, touch = true): Promise<AccountUser | null> {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token || token.length < 32) return null;
  const tokenHash = await sha256Hex(token);
  const db = await getDatabase();
  const now = Math.floor(Date.now() / 1000);
  type UserRow = {
    id: string;
    username: string;
    email: string | null;
    status: string;
    vip: number;
    vip_expires_at?: number | null;
    referral_code?: string | null;
  };
  const user = await db.prepare(
    `SELECT u.id, u.username, u.email, u.status, u.vip, COALESCE(u.vip_expires_at, 0) AS vip_expires_at,
            u.referral_code AS referral_code
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.status = 'active'`,
  ).bind(tokenHash, now).first<UserRow>();
  if (!user) return null;
  let referralCode = user.referral_code;
  if (!referralCode) {
    referralCode = generateReferralCode();
    try {
      await db.prepare("UPDATE users SET referral_code = ? WHERE id = ?").bind(referralCode, user.id).run();
    } catch {
      // Ignore if collision or already set concurrently
    }
  }
  if (touch) {
    await db.batch([
      db.prepare("UPDATE user_sessions SET last_seen_at = ? WHERE token_hash = ?").bind(now, tokenHash),
      db.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").bind(now, user.id),
    ]);
  }
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    status: user.status,
    vip: Number(user.vip) || 0,
    vipExpiresAt: Number(user.vip_expires_at || 0) || null,
    referralCode,
  };
}

export async function currentSessionTokenHash(request: Request) {
  const token = cookieValue(request, SESSION_COOKIE);
  return token && token.length >= 32 ? sha256Hex(token) : "";
}

export async function deleteOtherAccountSessions(request: Request, userId: string) {
  const tokenHash = await currentSessionTokenHash(request);
  if (!tokenHash) return 0;
  const db = await getDatabase();
  const result = await db.prepare(
    "DELETE FROM user_sessions WHERE user_id = ? AND token_hash <> ? RETURNING token_hash",
  ).bind(userId, tokenHash).all<{ token_hash: string }>();
  return result.results?.length ?? 0;
}

export async function createAccountSession(request: Request, userId: string) {
  const db = await getDatabase();
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  await db.prepare(
    "INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)",
  ).bind(tokenHash, userId, now, now + SESSION_SECONDS, now).run();
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; SameSite=Lax${secureCookie(request)}`;
}

export async function deleteAccountSession(request: Request) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (token) {
    const db = await getDatabase();
    await db.prepare("DELETE FROM user_sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
  }
}

export function clearAccountCookies(request: Request) {
  const secure = secureCookie(request);
  return [
    `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`,
    `${VISITOR_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`,
  ];
}

export function currentVisitorId(request: Request) {
  const value = cookieValue(request, VISITOR_COOKIE);
  return /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(value) ? value : "";
}

export async function mergeVisitorIntoAccount(request: Request, userId: string) {
  const visitorId = currentVisitorId(request);
  if (!visitorId || visitorId === userId) return;
  const db = await getDatabase();
  await db.batch([
    db.prepare("UPDATE saved_charts SET user_id = ? WHERE user_id = ?").bind(userId, visitorId),
    db.prepare("UPDATE timeline_notes SET user_id = ? WHERE user_id = ?").bind(userId, visitorId),
    db.prepare("UPDATE usage_events SET user_id = ? WHERE user_id = ?").bind(userId, visitorId),
    db.prepare("UPDATE feedback_threads SET user_id = ? WHERE user_id = ?").bind(userId, visitorId),
    db.prepare("UPDATE anonymous_users SET account_id = ? WHERE id = ?").bind(userId, visitorId),
  ]);
}

export async function getUserReferralStats(userId: string) {
  const db = await getDatabase();
  const row = await db.prepare(
    "SELECT COUNT(*) AS count, COALESCE(SUM(reward_days), 0) AS total_days FROM user_referrals WHERE referrer_id = ?",
  ).bind(userId).first<{ count: number; total_days: number }>();
  return {
    inviteCount: Number(row?.count ?? 0),
    rewardDaysEarned: Number(row?.total_days ?? 0),
  };
}

export async function processReferralReward(referrerId: string, refereeId: string, days = 3) {
  if (!referrerId || !refereeId || referrerId === refereeId) return false;
  const db = await getDatabase();
  const now = Math.floor(Date.now() / 1000);
  const seconds = days * 86400;

  const existing = await db.prepare("SELECT id FROM user_referrals WHERE referee_id = ?").bind(refereeId).first<{ id: string }>();
  if (existing) return false;

  const referrer = await db.prepare("SELECT id, username, vip, vip_expires_at FROM users WHERE id = ?").bind(referrerId).first<{
    id: string; username: string; vip: number; vip_expires_at: number | null;
  }>();
  if (!referrer) return false;

  const currentReferrerExpires = referrer.vip_expires_at && referrer.vip_expires_at > now ? referrer.vip_expires_at : now;
  const newReferrerExpires = currentReferrerExpires + seconds;

  const referee = await db.prepare("SELECT id, vip, vip_expires_at FROM users WHERE id = ?").bind(refereeId).first<{
    id: string; vip: number; vip_expires_at: number | null;
  }>();
  const currentRefereeExpires = referee?.vip_expires_at && referee.vip_expires_at > now ? referee.vip_expires_at : now;
  const newRefereeExpires = currentRefereeExpires + seconds;

  await db.batch([
    db.prepare("UPDATE users SET vip = 1, vip_expires_at = ? WHERE id = ?").bind(newReferrerExpires, referrerId),
    db.prepare("UPDATE users SET vip = 1, vip_expires_at = ? WHERE id = ?").bind(newRefereeExpires, refereeId),
    db.prepare("INSERT INTO user_referrals (id, referrer_id, referee_id, reward_days, created_at) VALUES (?, ?, ?, ?, ?)").bind(
      crypto.randomUUID(), referrerId, refereeId, days, now,
    ),
    db.prepare("INSERT INTO vip_orders (id, user_id, order_type, vip_level, duration_days, price_cents, note, created_at) VALUES (?, ?, 'invite_reward', 1, ?, 0, ?, ?)").bind(
      crypto.randomUUID(), referrerId, days, `邀请好友注册奖励(${days}天VIP)`, now,
    ),
    db.prepare("INSERT INTO vip_orders (id, user_id, order_type, vip_level, duration_days, price_cents, note, created_at) VALUES (?, ?, 'invite_reward', 1, ?, 0, ?, ?)").bind(
      crypto.randomUUID(), refereeId, days, `受邀注册赠送体验(${days}天VIP)`, now,
    ),
  ]);
  return true;
}

