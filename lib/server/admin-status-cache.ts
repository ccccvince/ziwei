let cached: { payload: Record<string, unknown>; expiresAt: number } | null = null;
const TTL_MS = 30_000;

export function readAdminStatusCache() {
  if (!cached || cached.expiresAt < Date.now()) return null;
  return cached.payload;
}

export function writeAdminStatusCache(payload: Record<string, unknown>) {
  cached = { payload, expiresAt: Date.now() + TTL_MS };
}

export function invalidateAdminStatusCache() {
  cached = null;
}
