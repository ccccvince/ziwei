import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { createHash } from "node:crypto";

const databaseDirectory = mkdtempSync(join(tmpdir(), "zhiwei-vip-cards-test-"));
const dbPath = join(databaseDirectory, "vip-cards-test.db");
process.env.SQLITE_PATH = dbPath;

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("vip-cards-test", `${process.pid}-${Date.now()}`);
const { default: worker } = await import(workerUrl.href);
const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };

function request(path, init = {}) {
  return worker.fetch(new Request(`http://localhost${path}`, init), env, context);
}

test("VIP card issuing and automated redemption system", async () => {
  // 1. Initialize DB by making a ping request
  await request("/api/vip/config");

  const db = new DatabaseSync(dbPath);
  const now = Math.floor(Date.now() / 1000);

  // Setup 2 test users
  const user1Id = crypto.randomUUID();
  const token1 = "tokenuser1tokenuser1tokenuser1tok";
  const token1Hash = createHash("sha256").update(token1).digest("hex");

  const user2Id = crypto.randomUUID();
  const token2 = "tokenuser2tokenuser2tokenuser2tok";
  const token2Hash = createHash("sha256").update(token2).digest("hex");

  db.prepare(
    `INSERT INTO users (id, username, username_normalized, email, password_hash, password_salt, password_iterations, status, vip, vip_expires_at, created_at, last_seen_at)
     VALUES (?, 'carduser1', 'carduser1', 'u1@card.com', 'h', 's', 1000, 'active', 0, 0, ?, ?)`
  ).run(user1Id, now, now);
  db.prepare(`INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)`).run(token1Hash, user1Id, now, now + 86400, now);

  db.prepare(
    `INSERT INTO users (id, username, username_normalized, email, password_hash, password_salt, password_iterations, status, vip, vip_expires_at, created_at, last_seen_at)
     VALUES (?, 'carduser2', 'carduser2', 'u2@card.com', 'h', 's', 1000, 'active', 0, 0, ?, ?)`
  ).run(user2Id, now, now);
  db.prepare(`INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)`).run(token2Hash, user2Id, now, now + 86400, now);

  const authHeader1 = { Cookie: `zhiwei_session=${token1}` };
  const authHeader2 = { Cookie: `zhiwei_session=${token2}` };

  // 2. Admin batch generate month cards
  const genMonthRes = await request("/api/admin/vip-cards", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({
      action: "generate",
      cardType: "month",
      count: 3,
      note: "Batch test month",
    }),
  });
  assert.equal(genMonthRes.status, 200);
  const genMonthData = await genMonthRes.json();
  assert.equal(genMonthData.ok, true);
  assert.equal(genMonthData.cards.length, 3);
  for (const card of genMonthData.cards) {
    assert.match(card.cardCode, /^ZW-M-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    assert.equal(card.cardType, "month");
    assert.equal(card.durationDays, 30);
    assert.equal(card.status, "unused");
  }

  const monthCard1 = genMonthData.cards[0].cardCode;
  const monthCard2 = genMonthData.cards[1].cardCode;
  const monthCard3 = genMonthData.cards[2].cardCode;

  // 3. Admin batch generate lifetime cards
  const genLifeRes = await request("/api/admin/vip-cards", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({
      action: "generate",
      cardType: "lifetime",
      count: 2,
      note: "Batch test lifetime",
    }),
  });
  assert.equal(genLifeRes.status, 200);
  const genLifeData = await genLifeRes.json();
  assert.equal(genLifeData.cards.length, 2);
  for (const card of genLifeData.cards) {
    assert.match(card.cardCode, /^ZW-L-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    assert.equal(card.cardType, "lifetime");
    assert.equal(card.status, "unused");
  }
  const lifetimeCard1 = genLifeData.cards[0].cardCode;

  // 4. Admin update storefront URLs
  const updateSettingsRes = await request("/api/admin/vip-cards", {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({
      action: "update_settings",
      monthBuyUrl: "https://cardplatform.com/buy-month",
      lifetimeBuyUrl: "https://cardplatform.com/buy-lifetime",
      customNote: "付款后系统自动发送卡密，复制到此兑换即可激活 VIP",
    }),
  });
  assert.equal(updateSettingsRes.status, 200);

  // 5. Public config endpoint verification
  const publicConfigRes = await request("/api/vip/config");
  assert.equal(publicConfigRes.status, 200);
  const publicConfig = await publicConfigRes.json();
  assert.equal(publicConfig.monthBuyUrl, "https://cardplatform.com/buy-month");
  assert.equal(publicConfig.lifetimeBuyUrl, "https://cardplatform.com/buy-lifetime");
  assert.ok(publicConfig.customNote.includes("自动发送卡密"));

  // 6. User redemption: unauthenticated should fail
  const unauthRedeem = await request("/api/vip/redeem", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ cardCode: monthCard1 }),
  });
  assert.equal(unauthRedeem.status, 401);

  // 7. User redemption: non-existent card should fail
  const invalidRedeem = await request("/api/vip/redeem", {
    method: "POST",
    headers: { ...authHeader1, "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ cardCode: "ZW-M-INVALID-XXXX" }),
  });
  assert.equal(invalidRedeem.status, 400);

  // 8. User1 redeems Month Card 1 (testing lowercase without dashes)
  const codeFormatted = monthCard1.toLowerCase().replace(/-/g, "");
  const redeem1Res = await request("/api/vip/redeem", {
    method: "POST",
    headers: { ...authHeader1, "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ cardCode: codeFormatted }),
  });
  assert.equal(redeem1Res.status, 200);
  const redeem1Data = await redeem1Res.json();
  assert.equal(redeem1Data.ok, true);
  assert.equal(redeem1Data.vipLevel, 1);
  assert.ok(redeem1Data.vipExpiresAt > now + 29 * 86400);

  // Verify User1 in DB
  const user1Db = db.prepare("SELECT vip, vip_expires_at FROM users WHERE id = ?").get(user1Id);
  assert.equal(user1Db.vip, 1);
  assert.ok(user1Db.vip_expires_at > now + 29 * 86400);

  // Verify card status in DB
  const card1Db = db.prepare("SELECT status, used_by_user_id, used_by_username FROM vip_cards WHERE card_code = ?").get(monthCard1);
  assert.equal(card1Db.status, "used");
  assert.equal(card1Db.used_by_user_id, user1Id);
  assert.equal(card1Db.used_by_username, "carduser1");

  // Verify order logged in vip_orders
  const order1 = db.prepare("SELECT * FROM vip_orders WHERE user_id = ?").get(user1Id);
  assert.ok(order1);
  assert.equal(order1.order_type, "card_redeem");
  assert.equal(order1.vip_level, 1);

  // 9. Re-redeeming already used card should fail
  const reuseRes = await request("/api/vip/redeem", {
    method: "POST",
    headers: { ...authHeader1, "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ cardCode: monthCard1 }),
  });
  assert.equal(reuseRes.status, 400);
  const reuseData = await reuseRes.json();
  assert.match(reuseData.error, /被兑换/);

  // 10. User1 redeems Month Card 2 -> should extend existing expiry date by 30 days
  const prevExpiry = user1Db.vip_expires_at;
  const redeem2Res = await request("/api/vip/redeem", {
    method: "POST",
    headers: { ...authHeader1, "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ cardCode: monthCard2 }),
  });
  assert.equal(redeem2Res.status, 200);
  const user1ExtendedDb = db.prepare("SELECT vip, vip_expires_at FROM users WHERE id = ?").get(user1Id);
  assert.equal(user1ExtendedDb.vip_expires_at, prevExpiry + 30 * 86400);

  // 11. Admin disables Month Card 3
  const card3Row = db.prepare("SELECT id FROM vip_cards WHERE card_code = ?").get(monthCard3);
  const disableRes = await request("/api/admin/vip-cards", {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ action: "disable_card", cardId: card3Row.id }),
  });
  assert.equal(disableRes.status, 200);

  // Trying to redeem disabled card should fail
  const redeemDisabledRes = await request("/api/vip/redeem", {
    method: "POST",
    headers: { ...authHeader2, "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ cardCode: monthCard3 }),
  });
  assert.equal(redeemDisabledRes.status, 400);
  const disabledData = await redeemDisabledRes.json();
  assert.match(disabledData.error, /作废/);

  // 12. User2 redeems Lifetime Card
  const redeemLifeRes = await request("/api/vip/redeem", {
    method: "POST",
    headers: { ...authHeader2, "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ cardCode: lifetimeCard1 }),
  });
  assert.equal(redeemLifeRes.status, 200);
  const user2Db = db.prepare("SELECT vip, vip_expires_at FROM users WHERE id = ?").get(user2Id);
  assert.equal(user2Db.vip, 2);
  assert.equal(user2Db.vip_expires_at, 0);

  // 13. Admin query cards list with pagination
  const listRes = await request("/api/admin/vip-cards?page=1&limit=10");
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  assert.equal(listData.total, 5);
  assert.equal(listData.cards.length, 5);
});
