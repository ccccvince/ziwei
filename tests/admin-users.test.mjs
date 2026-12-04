import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

const databaseDirectory = mkdtempSync(join(tmpdir(), "zhiwei-admin-users-"));
const dbPath = join(databaseDirectory, "admin-users.db");
process.env.SQLITE_PATH = dbPath;

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("admin-users-test", `${process.pid}-${Date.now()}`);
const { default: worker } = await import(workerUrl.href);
const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };

function request(path, init = {}) {
  return worker.fetch(new Request(`http://localhost${path}`, init), env, context);
}

test("admin user management supports pagination, filtering and VIP status toggle", async () => {
  // Initialize db by making a dummy request
  await request("/api/admin/users");

  const db = new DatabaseSync(dbPath);
  const userId = crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);

  // 1. Insert a test user
  db.prepare(
    `INSERT INTO users (id, username, username_normalized, email, password_hash, password_salt, password_iterations, status, vip, created_at, last_seen_at)
     VALUES (?, ?, ?, ?, 'hash', 'salt', 10000, 'active', 0, ?, ?)`
  ).run(userId, "vipcandidate", "vipcandidate", "candidate@test.com", now, now);

  // 2. Fetch admin user list
  const usersRes = await request("/api/admin/users?page=1&limit=10");
  assert.equal(usersRes.status, 200);
  const usersData = await usersRes.json();
  assert.ok(usersData.total >= 1);
  assert.equal(usersData.page, 1);
  const foundUser = usersData.users.find((u) => u.id === userId);
  assert.ok(foundUser);
  assert.equal(foundUser.username, "vipcandidate");
  assert.equal(foundUser.vip, false);

  // 3. Search by username query
  const searchRes = await request("/api/admin/users?query=vipcand");
  assert.equal(searchRes.status, 200);
  const searchData = await searchRes.json();
  assert.ok(searchData.users.some((u) => u.id === userId));

  // 4. Toggle VIP on via PATCH
  const patchVipRes = await request("/api/admin/users", {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ id: userId, vip: true }),
  });
  assert.equal(patchVipRes.status, 200);
  const patchData = await patchVipRes.json();
  assert.equal(patchData.ok, true);
  assert.equal(patchData.vip, true);

  // 5. Query VIP filter
  const vipListRes = await request("/api/admin/users?type=vip");
  assert.equal(vipListRes.status, 200);
  const vipListData = await vipListRes.json();
  assert.ok(vipListData.users.some((u) => u.id === userId));

  // 6. Freeze account via PATCH
  const patchFreezeRes = await request("/api/admin/users", {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ id: userId, status: "frozen" }),
  });
  assert.equal(patchFreezeRes.status, 200);
  const freezeData = await patchFreezeRes.json();
  assert.equal(freezeData.ok, true);
  assert.equal(freezeData.status, "frozen");

  // 7. Query frozen filter
  const frozenListRes = await request("/api/admin/users?type=frozen");
  assert.equal(frozenListRes.status, 200);
  const frozenListData = await frozenListRes.json();
  assert.ok(frozenListData.users.some((u) => u.id === userId));
});
