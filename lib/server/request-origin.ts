function firstForwardedValue(value: string | null) {
  return value?.split(",", 1)[0]?.trim() || "";
}

function forwardedProtocol(request: Request) {
  const explicit = firstForwardedValue(request.headers.get("x-forwarded-proto")).toLowerCase();
  if (explicit === "http" || explicit === "https") return explicit;

  const visitor = request.headers.get("cf-visitor");
  if (visitor) {
    try {
      const scheme = String((JSON.parse(visitor) as { scheme?: unknown }).scheme || "").toLowerCase();
      if (scheme === "http" || scheme === "https") return scheme;
    } catch {
      // Ignore malformed proxy metadata and fall back to the request URL.
    }
  }

  return new URL(request.url).protocol.replace(":", "").toLowerCase();
}

function forwardedHost(request: Request) {
  return (
    firstForwardedValue(request.headers.get("x-forwarded-host"))
    || firstForwardedValue(request.headers.get("host"))
    || new URL(request.url).host
  ).toLowerCase();
}

export function requestPublicOrigin(request: Request) {
  return `${forwardedProtocol(request)}://${forwardedHost(request)}`;
}

export function requestIsSecure(request: Request) {
  return forwardedProtocol(request) === "https";
}

export function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  try {
    const source = new URL(origin);
    const targetUrl = new URL(request.url);
    const targetHost = forwardedHost(request);
    if (source.host.toLowerCase() !== targetHost) return false;

    const targetProtocol = forwardedProtocol(request);
    if (`${targetProtocol}:` === source.protocol) return true;

    // Some reverse proxies do not forward the public protocol. Allow only the
    // common HTTPS-to-HTTP proxy downgrade, and only after the host matched.
    return source.protocol === "https:" && targetUrl.protocol === "http:";
  } catch {
    return false;
  }
}
