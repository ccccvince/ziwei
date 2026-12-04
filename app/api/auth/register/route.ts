import { checkAuthRateLimit } from "../../../../lib/server/auth-rate-limit";
import {
  createAccountSession,
  generateReferralCode,
  getAccountUser,
  hashPassword,
  isSameOriginRequest,
  mergeVisitorIntoAccount,
  processReferralReward,
  validatePassword,
  validateUsername,
} from "../../../../lib/server/auth";
import {
  checkEmailCode,
  claimEmailCode,
  validateEmail,
  validateEmailCode,
} from "../../../../lib/server/email-verification";
import { getDatabase } from "../../../../lib/server/database";
import { inviteCodeHash, normalizeInviteCode } from "../../../../lib/server/invites";
import { getRegistrationSettings } from "../../../../lib/server/registration";

export const runtime = "edge";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  const rate = await checkAuthRateLimit(request, "register");
  if (!rate.allowed) {
    return Response.json({ error: "尝试次数较多，请稍后再试。" }, { status: 429, headers: { "retry-after": String(rate.retryAfter) } });
  }
  if (await getAccountUser(request, false)) return Response.json({ error: "当前设备已经登录。" }, { status: 409 });

  const settings = await getRegistrationSettings();
  let username: string;
  let normalized: string;
  let password: string;
  let inviteCode = "";
  let email: string | null = null;
  let emailCode = "";
  try {
    const body = await request.json() as Record<string, unknown>;
    ({ username, normalized } = validateUsername(body.username));
    password = validatePassword(body.password);
    inviteCode = normalizeInviteCode(body.inviteCode ?? body.referralCode);
    if (settings.inviteRequired && !inviteCode) {
      throw new Error("请输入邀请码。");
    }
    if (settings.emailVerificationEnabled) {
      if (!settings.resendConfigured) throw new Error("邮箱注册暂时不可用，请联系管理员。");
      email = validateEmail(body.email);
      emailCode = validateEmailCode(body.emailCode);
    }
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message : "注册信息不完整。" }, { status: 400 });
  }

  const db = await getDatabase();
  const existing = await db.prepare("SELECT id FROM users WHERE username_normalized = ?").bind(normalized).first<{ id: string }>();
  if (existing) return Response.json({ error: "该用户名已被使用。" }, { status: 409 });

  const now = Math.floor(Date.now() / 1000);
  let invite: { id: string } | null = null;
  let referrer: { id: string; username: string } | null = null;

  if (inviteCode) {
    if (/^ZW-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(inviteCode)) {
      invite = await db.prepare(
        `UPDATE invite_codes
         SET use_count = use_count + 1, last_used_at = ?
         WHERE code_hash = ? AND disabled = 0
           AND (expires_at IS NULL OR expires_at > ?)
           AND use_count < max_uses
         RETURNING id`,
      ).bind(now, await inviteCodeHash(inviteCode), now).first<{ id: string }>();
    }

    if (!invite) {
      const normalizedRef = inviteCode.replace(/^REF-/, "").trim().toUpperCase();
      referrer = await db.prepare(
        "SELECT id, username FROM users WHERE (upper(COALESCE(referral_code, '')) = ? OR upper(username) = ?) AND status = 'active'",
      ).bind(normalizedRef, normalizedRef).first<{ id: string; username: string }>();
    }

    if (settings.inviteRequired && !invite && !referrer) {
      return Response.json({ error: "邀请码无效、已停用或使用次数已满。" }, { status: 400 });
    }
  }

  let claimedCodeId: string | null = null;
  if (settings.emailVerificationEnabled && email) {
    const checked = await checkEmailCode(email, emailCode);
    if (!checked.valid || !checked.id) {
      if (invite) await db.prepare("UPDATE invite_codes SET use_count = MAX(0, use_count - 1) WHERE id = ?").bind(invite.id).run();
      return Response.json({ error: "邮箱验证码不正确或已过期。" }, { status: 400 });
    }
    const claimed = await claimEmailCode(checked.id);
    if (!claimed) {
      if (invite) await db.prepare("UPDATE invite_codes SET use_count = MAX(0, use_count - 1) WHERE id = ?").bind(invite.id).run();
      return Response.json({ error: "邮箱验证码已使用，请重新获取。" }, { status: 400 });
    }
    claimedCodeId = checked.id;
  }

  const userId = crypto.randomUUID();
  const userReferralCode = generateReferralCode();
  try {
    const credentials = await hashPassword(password);
    const statements = [
      db.prepare(
        `INSERT INTO users
          (id, username, username_normalized, email, email_normalized, email_verified_at,
           password_hash, password_salt, password_iterations, status, created_at, last_login_at, last_seen_at, login_count, referral_code)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, 1, ?)`,
      ).bind(
        userId,
        username,
        normalized,
        email,
        email,
        email ? now : null,
        credentials.hash,
        credentials.salt,
        credentials.iterations,
        now,
        now,
        now,
        userReferralCode,
      ),
    ];
    if (invite) {
      statements.push(
        db.prepare("INSERT INTO invite_redemptions (id, invite_id, user_id, redeemed_at) VALUES (?, ?, ?, ?)")
          .bind(crypto.randomUUID(), invite.id, userId, now),
      );
    }
    await db.batch(statements);
  } catch {
    if (invite) await db.prepare("UPDATE invite_codes SET use_count = MAX(0, use_count - 1) WHERE id = ?").bind(invite.id).run();
    if (claimedCodeId) await db.prepare("UPDATE email_verification_codes SET used_at = NULL WHERE id = ?").bind(claimedCodeId).run();
    return Response.json({ error: email ? "用户名或邮箱已被使用，请更换后重试。" : "该用户名已被使用，请换一个用户名。" }, { status: 409 });
  }

  if (referrer) {
    try {
      await processReferralReward(referrer.id, userId, 3);
    } catch {
      // Non-blocking reward processing error
    }
  }

  await mergeVisitorIntoAccount(request, userId);
  const sessionCookie = await createAccountSession(request, userId);
  const message = referrer
    ? "注册成功！已激活 3 天 VIP 体验，当前设备中的命盘已同步到账号。"
    : "注册成功，当前设备中的命盘已同步到账号。";
  return Response.json(
    { user: { id: userId, username, email }, message },
    { status: 201, headers: { "cache-control": "no-store", "set-cookie": sessionCookie } },
  );
}
