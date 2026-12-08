import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

const databaseDirectory = mkdtempSync(join(tmpdir(), "zhiwei-vip-test-"));
const dbPath = join(databaseDirectory, "vip-test.db");
process.env.SQLITE_PATH = dbPath;

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("vip-system-test", `${process.pid}-${Date.now()}`);
const { default: worker } = await import(workerUrl.href);
const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };

function request(path, init = {}) {
  return worker.fetch(new Request(`http://localhost${path}`, init), env, context);
}

test("VIP system: expiration, daily quota, deep analysis gating, saved chart limits, and admin orders", async () => {
  // Initialize db by making a dummy request
  await request("/api/auth/me");

  const db = new DatabaseSync(dbPath);
  const now = Math.floor(Date.now() / 1000);

  // 1. Create a standard user and a session
  const standardUserId = crypto.randomUUID();
  const standardToken = "standardtoken".repeat(3); // > 32 chars
  const { createHash } = await import("node:crypto");
  const standardTokenHash = createHash("sha256").update(standardToken).digest("hex");

  db.prepare(
    `INSERT INTO users (id, username, username_normalized, email, password_hash, password_salt, password_iterations, status, vip, vip_expires_at, created_at, last_seen_at)
     VALUES (?, 'standarduser', 'standarduser', 'std@test.com', 'hash', 'salt', 10000, 'active', 0, 0, ?, ?)`
  ).run(standardUserId, now, now);

  db.prepare(
    `INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(standardTokenHash, standardUserId, now, now + 86400, now);

  // Check /api/auth/me for standard user
  const meResStd = await request("/api/auth/me", {
    headers: { cookie: `zhiwei_session=${standardToken}` },
  });
  assert.equal(meResStd.status, 200);
  const meDataStd = await meResStd.json();
  assert.equal(meDataStd.authenticated, true);
  assert.equal(meDataStd.user.vip, false);
  assert.equal(meDataStd.maxCharts, 10);
  assert.equal(meDataStd.quota.limit, 4);
  assert.equal(meDataStd.quota.period, "lifetime");
  assert.equal(meDataStd.quota.isVip, false);

  // 1.1 Standard user lifetime 4-question cap enforcement
  db.prepare(
    "INSERT OR REPLACE INTO ai_rate_limits (bucket, count, reset_at) VALUES (?, 4, 0)"
  ).run(`lifetime:${standardUserId}`);
  const quotaBlockedRes = await request("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `zhiwei_session=${standardToken}` },
    body: JSON.stringify({
      messages: [{ role: "user", content: "整体命盘如何？" }],
      chart: JSON.stringify({ mode: "紫微斗数", palaces: [] }),
      analysisMode: "standard",
    }),
  });
  assert.equal(quotaBlockedRes.status, 403);
  const quotaBlockedData = await quotaBlockedRes.json();
  assert.equal(quotaBlockedData.code, "QUOTA_EXCEEDED");
  assert.ok(quotaBlockedData.error.includes("共可免费解读 4 次"));
  const meAfterExhausted = await (await request("/api/auth/me", {
    headers: { cookie: `zhiwei_session=${standardToken}` },
  })).json();
  assert.equal(meAfterExhausted.quota.used, 4);
  assert.equal(meAfterExhausted.quota.remaining, 0);
  // Reset lifetime count for subsequent non-quota assertions
  db.prepare("DELETE FROM ai_rate_limits WHERE bucket = ?").run(`lifetime:${standardUserId}`);

  // 2. Deep analysis check for standard user (should be blocked with 403 VIP_REQUIRED)
  const chatDeepStdRes = await request("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `zhiwei_session=${standardToken}` },
    body: JSON.stringify({
      messages: [{ role: "user", content: "整体命盘如何？" }],
      chart: JSON.stringify({ mode: "紫微斗数", palaces: [] }),
      analysisMode: "deep",
    }),
  });
  assert.equal(chatDeepStdRes.status, 403);
  const chatDeepStdData = await chatDeepStdRes.json();
  assert.equal(chatDeepStdData.code, "VIP_REQUIRED");

  // 3. Grant VIP via Admin PATCH with durationDays: 30
  const patchRes = await request("/api/admin/users", {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ id: standardUserId, vip: true, durationDays: 30, note: "测试开通月度VIP" }),
  });
  assert.equal(patchRes.status, 200);
  const patchData = await patchRes.json();
  assert.equal(patchData.ok, true);
  assert.equal(patchData.vip, true);
  assert.ok(patchData.vipExpiresAt > now);

  // Check vip_orders table for admin grant record
  const orderRow = db.prepare("SELECT * FROM vip_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 1").get(standardUserId);
  assert.ok(orderRow);
  assert.equal(orderRow.order_type, "admin_grant");
  assert.equal(orderRow.duration_days, 30);

  // Check /api/auth/me again (now active VIP)
  const meResVip = await request("/api/auth/me", {
    headers: { cookie: `zhiwei_session=${standardToken}` },
  });
  assert.equal(meResVip.status, 200);
  const meDataVip = await meResVip.json();
  assert.equal(meDataVip.user.vip, true);
  assert.equal(meDataVip.maxCharts, 50);
  assert.equal(meDataVip.quota.limit, 100);
  assert.equal(meDataVip.quota.period, "daily");
  assert.equal(meDataVip.quota.isVip, true);

  // 4. Test expired VIP behavior
  // Manually update user's vip_expires_at to a past timestamp
  db.prepare("UPDATE users SET vip_expires_at = ? WHERE id = ?").run(now - 100, standardUserId);

  const meResExpired = await request("/api/auth/me", {
    headers: { cookie: `zhiwei_session=${standardToken}` },
  });
  assert.equal(meResExpired.status, 200);
  const meDataExpired = await meResExpired.json();
  assert.equal(meDataExpired.user.vip, false); // Expired VIP is no longer active
  assert.equal(meDataExpired.maxCharts, 10);
  assert.equal(meDataExpired.quota.limit, 4);
  assert.equal(meDataExpired.quota.period, "lifetime");
  assert.equal(meDataExpired.quota.isVip, false);

  // 5. Test revoking VIP via Admin PATCH
  const revokeRes = await request("/api/admin/users", {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ id: standardUserId, vip: false }),
  });
  assert.equal(revokeRes.status, 200);
  const revokeData = await revokeRes.json();
  assert.equal(revokeData.ok, true);
  assert.equal(revokeData.vip, false);

  // 6. Test Synastry (合盘) VIP Gating in /api/chat
  const chatSynastryStdRes = await request("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `zhiwei_session=${standardToken}` },
    body: JSON.stringify({
      messages: [{ role: "user", content: "两人合盘如何？" }],
      chart: JSON.stringify({ mode: "八字合盘", primary: {}, companion: {}, synastry: {} }),
      analysisMode: "standard",
    }),
  });
  assert.equal(chatSynastryStdRes.status, 403);
  const chatSynastryStdData = await chatSynastryStdRes.json();
  assert.equal(chatSynastryStdData.code, "VIP_REQUIRED");

  // 6.1 Test Zhouyi follow-up question VIP Gating in /api/chat
  // Standard user asking a 2nd question (追问) on Zhouyi should be blocked with VIP_REQUIRED
  const chatZhouyiFollowUpStdRes = await request("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `zhiwei_session=${standardToken}` },
    body: JSON.stringify({
      messages: [
        { role: "user", content: "这次合作前景如何？" },
        { role: "assistant", content: "本卦为乾为天，刚健中正..." },
        { role: "user", content: "动爻在九二，现实中应该怎么把握？" },
      ],
      chart: JSON.stringify({ mode: "周易起卦", question: "这次合作前景如何？", lines: [] }),
      analysisMode: "standard",
    }),
  });
  assert.equal(chatZhouyiFollowUpStdRes.status, 403);
  const chatZhouyiFollowUpStdData = await chatZhouyiFollowUpStdRes.json();
  assert.equal(chatZhouyiFollowUpStdData.code, "VIP_REQUIRED");
  assert.ok(chatZhouyiFollowUpStdData.error.includes("每卦限提问 1 次"));

  // 7. Test Referral System: VIP user invites new user
  // First, grant VIP to the standardUser again
  await request("/api/admin/users", {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ id: standardUserId, vip: true, durationDays: 30 }),
  });

  // 7.0 Test VIP user CAN ask follow-up questions on Zhouyi without VIP_REQUIRED
  const chatZhouyiFollowUpVipRes = await request("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `zhiwei_session=${standardToken}` },
    body: JSON.stringify({
      messages: [
        { role: "user", content: "这次合作前景如何？" },
        { role: "assistant", content: "本卦为乾为天，刚健中正..." },
        { role: "user", content: "动爻在九二，现实中应该怎么把握？" },
      ],
      chart: JSON.stringify({ mode: "周易起卦", question: "这次合作前景如何？", lines: [] }),
      analysisMode: "standard",
    }),
  });
  assert.notEqual(chatZhouyiFollowUpVipRes.status, 403);

  // Get standardUser's referral code from /api/auth/me
  const meResReferrer = await request("/api/auth/me", {
    headers: { cookie: `zhiwei_session=${standardToken}` },
  });
  const meDataReferrer = await meResReferrer.json();
  assert.ok(meDataReferrer.user.referralCode);
  const refCode = meDataReferrer.user.referralCode;
  const initialVipExpiresAt = meDataReferrer.user.vipExpiresAt;

  // Disable email verification in test environment so register endpoint accepts username/password directly
  db.prepare("UPDATE registration_settings SET email_verification_enabled = 0 WHERE id = 'default'").run();

  // New user registers using the referral code
  const registerRes = await request("/api/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({
      username: "inviteduser1",
      password: "password123",
      inviteCode: refCode,
    }),
  });
  assert.equal(registerRes.status, 201);
  const registerData = await registerRes.json();
  assert.ok(registerData.user.id);
  assert.ok(registerData.message.includes("3 天 VIP 体验"));

  // Verify referee got 3 days VIP
  const refereeRow = db.prepare("SELECT vip, vip_expires_at FROM users WHERE id = ?").get(registerData.user.id);
  assert.equal(refereeRow.vip, 1);
  assert.ok(refereeRow.vip_expires_at > now + 2 * 86400);

  // Verify referrer got +3 days extended VIP
  const referrerRow = db.prepare("SELECT vip, vip_expires_at FROM users WHERE id = ?").get(standardUserId);
  assert.equal(referrerRow.vip, 1);
  assert.equal(referrerRow.vip_expires_at, initialVipExpiresAt + 3 * 86400);

  // Verify user_referrals table
  const referralRow = db.prepare("SELECT * FROM user_referrals WHERE referee_id = ?").get(registerData.user.id);
  assert.ok(referralRow);
  assert.equal(referralRow.referrer_id, standardUserId);
  assert.equal(referralRow.reward_days, 3);

  // Check referrer stats in /api/auth/me
  const meResReferrerAfter = await request("/api/auth/me", {
    headers: { cookie: `zhiwei_session=${standardToken}` },
  });
  const meDataReferrerAfter = await meResReferrerAfter.json();
  assert.equal(meDataReferrerAfter.referralStats.inviteCount, 1);
  assert.equal(meDataReferrerAfter.referralStats.rewardDaysEarned, 3);

  // 8. Test Chart Share VIP Watermark
  // Create a saved chart for standardUser (who is VIP)
  const chartId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO saved_charts (id, user_id, label, gender, calendar, payload, created_at, updated_at)
     VALUES (?, ?, '张三本命盘', '男', 'solar', '{"solarDate":"1990-01-01"}', ?, ?)`
  ).run(chartId, standardUserId, now, now);

  // Create share
  const shareCreateRes = await request("/api/charts/share", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `zhiwei_session=${standardToken}`, origin: "http://localhost" },
    body: JSON.stringify({ chartId }),
  });
  assert.equal(shareCreateRes.status, 201);
  const shareCreateData = await shareCreateRes.json();
  const shareToken = shareCreateData.share.token;

  // View share via /api/share/[token]
  const shareGetRes = await request(`/api/share/${shareToken}`);
  assert.equal(shareGetRes.status, 200);
  const shareGetData = await shareGetRes.json();
  assert.equal(shareGetData.ok, true);
  assert.equal(shareGetData.creatorIsVip, true);
  assert.equal(shareGetData.creatorReferralCode, refCode);
});
