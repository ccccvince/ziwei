import assert from "node:assert/strict";
import test from "node:test";
import {
  hashPassword,
  normalizeUsername,
  validatePassword,
  validateUsername,
  verifyPassword,
} from "../lib/server/auth-crypto.ts";
import { generateInviteCode, inviteCodeHash, normalizeInviteCode } from "../lib/server/invite-code.ts";
import {
  emailCodeHash,
  generateEmailCode,
  maskEmail,
  normalizeEmail,
  validateEmail,
  validateEmailCode,
} from "../lib/server/email-code.ts";

test("normalizes and validates account usernames", () => {
  assert.deepEqual(validateUsername("  知微_01  "), { username: "知微_01", normalized: "知微_01" });
  assert.equal(normalizeUsername("Vince-Yuan"), "vince-yuan");
  assert.throws(() => validateUsername("a"), /2–24/);
  assert.throws(() => validateUsername("用户 名"), /2–24/);
});

test("hashes passwords with PBKDF2 and verifies without storing plaintext", async () => {
  const stored = await hashPassword(validatePassword("SecurePass88"), undefined, 10_000);
  assert.notEqual(stored.hash, "SecurePass88");
  assert.equal(await verifyPassword("SecurePass88", stored.hash, stored.salt, stored.iterations), true);
  assert.equal(await verifyPassword("WrongPass88", stored.hash, stored.salt, stored.iterations), false);
  assert.throws(() => validatePassword("short"), /8–72/);
});

test("creates normalized, non-reversible invitation codes", async () => {
  const code = generateInviteCode();
  assert.match(code, /^ZW-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(normalizeInviteCode(` ${code.toLowerCase()} `), code);
  const digest = await inviteCodeHash(code);
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(digest, new RegExp(code));
});

test("validates and protects registration email codes", async () => {
  assert.equal(validateEmail("  User@Example.COM "), "user@example.com");
  assert.equal(normalizeEmail("Ａ@example.com"), "a@example.com");
  assert.throws(() => validateEmail("not-an-email"), /有效的邮箱/);
  const code = generateEmailCode();
  assert.match(code, /^\d{6}$/);
  assert.equal(validateEmailCode(code), code);
  assert.throws(() => validateEmailCode("12345"), /6 位/);
  const digest = await emailCodeHash("user@example.com", code, "test-secret");
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(digest, new RegExp(code));
  assert.equal(maskEmail("vinceyuan@example.com"), "vi***@example.com");
});
