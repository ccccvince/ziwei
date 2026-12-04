function isHostRequest(request: Request) {
  const hostname = new URL(request.url).hostname.replace(/^\[|\]$/g, "");
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function constantTimeEqual(left: string, right: string) {
  const length = Math.max(left.length, right.length);
  let result = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    result |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return result === 0;
}

export function isAdminRequest(request: Request) {
  const configuredToken = process.env.ADMIN_TOKEN || "";
  if (isHostRequest(request) && (!configuredToken || process.env.NODE_ENV !== "production")) return true;
  const suppliedToken = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  return Boolean(configuredToken && constantTimeEqual(suppliedToken, configuredToken));
}
