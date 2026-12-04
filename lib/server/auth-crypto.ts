const PASSWORD_ITERATIONS = 210_000;

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export function randomToken(length = 32) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return bytesToBase64(bytes).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function normalizeUsername(value: string) {
  return value.normalize("NFKC").trim().toLocaleLowerCase("zh-CN");
}

export function validateUsername(value: unknown) {
  const username = typeof value === "string" ? value.normalize("NFKC").trim() : "";
  if (!/^[\p{L}\p{N}_-]{2,24}$/u.test(username)) {
    throw new Error("用户名需为 2–24 位中文、字母、数字、下划线或短横线。");
  }
  return { username, normalized: normalizeUsername(username) };
}

export function validatePassword(value: unknown) {
  const password = typeof value === "string" ? value : "";
  if (password.length < 8 || password.length > 72) throw new Error("密码需为 8–72 位。");
  return password;
}

export async function hashPassword(password: string, saltValue?: string, iterations = PASSWORD_ITERATIONS) {
  const salt = saltValue ? base64ToBytes(saltValue) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return { hash: bytesToBase64(new Uint8Array(bits)), salt: bytesToBase64(salt), iterations };
}

export async function verifyPassword(password: string, storedHash: string, salt: string, iterations: number) {
  const candidate = await hashPassword(password, salt, iterations);
  const left = base64ToBytes(candidate.hash);
  const right = base64ToBytes(storedHash);
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}
