function requestIp(request: Request) {
  return request.headers.get("cf-connecting-ip")
    || request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "";
}

export function maskIpAddress(value: string) {
  const ip = value.trim().replace(/^\[|\]$/g, "");
  const ipv4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4 && ipv4.slice(1).every((part) => Number(part) >= 0 && Number(part) <= 255)) {
    return `${ipv4[1]}.${ipv4[2]}.*.*`;
  }
  if (ip.includes(":")) {
    const visible = ip.split(":").filter(Boolean).slice(0, 3);
    return visible.length ? `${visible.join(":")}::***` : "IPv6 · 已脱敏";
  }
  return "未识别";
}

function browserName(userAgent: string) {
  if (/MicroMessenger/i.test(userAgent)) return "微信浏览器";
  if (/Edg(?:e|A|iOS)?\//i.test(userAgent)) return "Edge";
  if (/CriOS|Chrome\//i.test(userAgent)) return "Chrome";
  if (/FxiOS|Firefox\//i.test(userAgent)) return "Firefox";
  if (/Safari\//i.test(userAgent) && !/Chrome|CriOS|Edg/i.test(userAgent)) return "Safari";
  return "浏览器";
}

export function describeDevice(userAgent: string, mobileHint = "", platformHint = "") {
  const ua = userAgent.slice(0, 500);
  const platform = platformHint.replaceAll('"', "").trim();
  let device = "其他设备";
  if (/iPhone/i.test(ua)) device = "iPhone";
  else if (/iPad/i.test(ua)) device = "iPad";
  else if (/Android/i.test(ua)) device = /Mobile/i.test(ua) || mobileHint === "?1" ? "Android 手机" : "Android 平板";
  else if (/Windows/i.test(ua) || /Windows/i.test(platform)) device = "Windows";
  else if (/Macintosh|Mac OS X/i.test(ua) || /macOS/i.test(platform)) device = "Mac";
  else if (/Linux/i.test(ua) || /Linux/i.test(platform)) device = "Linux";
  return `${device} · ${browserName(ua)}`.slice(0, 80);
}

export function requestDeviceSummary(request: Request) {
  return {
    maskedIp: maskIpAddress(requestIp(request)),
    deviceLabel: describeDevice(
      request.headers.get("user-agent") || "",
      request.headers.get("sec-ch-ua-mobile") || "",
      request.headers.get("sec-ch-ua-platform") || "",
    ),
  };
}
