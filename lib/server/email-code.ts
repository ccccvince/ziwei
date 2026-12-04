export function normalizeEmail(value: string) {
  return value.normalize("NFKC").trim().toLocaleLowerCase("en-US");
}

export function validateEmail(value: unknown) {
  const email = normalizeEmail(typeof value === "string" ? value : "");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
    throw new Error("请输入有效的邮箱地址。");
  }
  return email;
}

export function validateEmailCode(value: unknown) {
  const code = typeof value === "string" ? value.trim() : "";
  if (!/^\d{6}$/.test(code)) throw new Error("请输入 6 位邮箱验证码。");
  return code;
}

export function generateEmailCode() {
  const bytes = crypto.getRandomValues(new Uint32Array(1));
  return String(100000 + (bytes[0] % 900000));
}

export async function emailCodeHash(email: string, code: string, secret: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${secret}:${normalizeEmail(email)}:${code}`),
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function maskEmail(email: string) {
  const [local, domain] = normalizeEmail(email).split("@");
  if (!local || !domain) return "";
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${local.length > 2 ? "***" : "*"}@${domain}`;
}
