import { getDatabase } from "./database";
import { resendFromAddress } from "./registration";
import {
  emailCodeHash as hashCode,
  generateEmailCode,
} from "./email-code";

export { generateEmailCode, maskEmail, normalizeEmail, validateEmail, validateEmailCode } from "./email-code";

const CODE_TTL_SECONDS = 10 * 60;
const RESEND_COOLDOWN_SECONDS = 60;
const HOURLY_EMAIL_LIMIT = 5;
const MAX_ATTEMPTS = 5;
export type EmailCodePurpose = "register" | "password-reset";

function emailCodeSecret() {
  return process.env.EMAIL_CODE_SECRET?.trim()
    || process.env.RATE_LIMIT_SALT?.trim()
    || process.env.AI_CONFIG_SECRET?.trim()
    || process.env.ADMIN_TOKEN?.trim()
    || "zhiwei-local-email-code-v1";
}

export async function emailCodeHash(email: string, code: string, secret = emailCodeSecret()) {
  return hashCode(email, code, secret);
}

function constantTimeEqual(left: string, right: string) {
  const length = Math.max(left.length, right.length);
  let result = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    result |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return result === 0;
}

export async function createEmailCode(email: string, purpose: EmailCodePurpose = "register") {
  const db = await getDatabase();
  const now = Math.floor(Date.now() / 1000);
  const latest = await db.prepare(
    "SELECT created_at AS createdAt FROM email_verification_codes WHERE email = ? AND purpose = ? ORDER BY created_at DESC LIMIT 1",
  ).bind(email, purpose).first<{ createdAt: number }>();
  if (latest && now - Number(latest.createdAt) < RESEND_COOLDOWN_SECONDS) {
    return { allowed: false as const, retryAfter: RESEND_COOLDOWN_SECONDS - (now - Number(latest.createdAt)) };
  }
  const hourly = await db.prepare(
    "SELECT COUNT(*) AS count FROM email_verification_codes WHERE email = ? AND purpose = ? AND created_at >= ?",
  ).bind(email, purpose, now - 60 * 60).first<{ count: number }>();
  if (Number(hourly?.count ?? 0) >= HOURLY_EMAIL_LIMIT) {
    return { allowed: false as const, retryAfter: 60 * 60 };
  }

  const id = crypto.randomUUID();
  const code = generateEmailCode();
  const expiresAt = now + CODE_TTL_SECONDS;
  await db.batch([
    db.prepare("UPDATE email_verification_codes SET used_at = ? WHERE email = ? AND purpose = ? AND used_at IS NULL").bind(now, email, purpose),
    db.prepare(
      `INSERT INTO email_verification_codes
        (id, email, code_hash, purpose, expires_at, attempts, used_at, created_at)
       VALUES (?, ?, ?, ?, ?, 0, NULL, ?)`,
    ).bind(id, email, await emailCodeHash(email, code), purpose, expiresAt, now),
    db.prepare("DELETE FROM email_verification_codes WHERE created_at < ?").bind(now - 24 * 60 * 60),
  ]);
  return { allowed: true as const, id, code, expiresAt, retryAfter: RESEND_COOLDOWN_SECONDS };
}

export async function invalidateEmailCode(id: string) {
  const db = await getDatabase();
  await db.prepare("UPDATE email_verification_codes SET used_at = ? WHERE id = ?").bind(Math.floor(Date.now() / 1000), id).run();
}

export async function sendEmailCode(email: string, code: string, requestId: string, purpose: EmailCodePurpose = "register") {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) throw new Error("邮箱服务尚未配置。");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
      "idempotency-key": `zhiwei-${purpose}-${requestId}`,
    },
    body: JSON.stringify({
      from: resendFromAddress(),
      to: [email],
      subject: purpose === "password-reset" ? "知微密码重置验证码" : "知微注册验证码",
      html: `<div style="font-family:system-ui,-apple-system,'PingFang SC',sans-serif;color:#172522;line-height:1.7"><h2 style="font-weight:600">${purpose === "password-reset" ? "知微密码重置" : "知微注册验证"}</h2><p>您的验证码是：</p><p style="font-size:30px;letter-spacing:8px;font-weight:700;color:#a34738">${code}</p><p>验证码 10 分钟内有效。若不是您本人操作，请忽略这封邮件。</p></div>`,
      text: `知微${purpose === "password-reset" ? "密码重置" : "注册"}验证码：${code}。验证码 10 分钟内有效，若不是您本人操作，请忽略这封邮件。`,
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("resend_failed", response.status, detail.slice(0, 500));
    throw new Error("验证码邮件暂时无法发送，请稍后重试。");
  }
}

export async function checkEmailCode(email: string, code: string, purpose: EmailCodePurpose = "register") {
  const db = await getDatabase();
  const now = Math.floor(Date.now() / 1000);
  const row = await db.prepare(
    `SELECT id, code_hash AS codeHash, attempts
     FROM email_verification_codes
     WHERE email = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?
     ORDER BY created_at DESC LIMIT 1`,
  ).bind(email, purpose, now).first<{ id: string; codeHash: string; attempts: number }>();
  if (!row || Number(row.attempts) >= MAX_ATTEMPTS) return { valid: false as const, id: null };
  const candidate = await emailCodeHash(email, code);
  const valid = constantTimeEqual(candidate, row.codeHash);
  if (!valid) {
    const nextAttempts = Number(row.attempts) + 1;
    await db.prepare(
      "UPDATE email_verification_codes SET attempts = ?, used_at = CASE WHEN ? >= ? THEN ? ELSE used_at END WHERE id = ?",
    ).bind(nextAttempts, nextAttempts, MAX_ATTEMPTS, now, row.id).run();
    return { valid: false as const, id: null };
  }
  return { valid: true as const, id: row.id };
}

export async function claimEmailCode(id: string) {
  const db = await getDatabase();
  const now = Math.floor(Date.now() / 1000);
  return db.prepare(
    "UPDATE email_verification_codes SET used_at = ? WHERE id = ? AND used_at IS NULL AND expires_at > ? RETURNING id",
  ).bind(now, id, now).first<{ id: string }>();
}
