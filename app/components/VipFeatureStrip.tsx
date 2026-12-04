"use client";

import { useEffect, useState } from "react";

type MePayload = {
  authenticated?: boolean;
  user?: {
    id: string;
    username: string;
    vip?: boolean;
    vipExpiresAt?: number | null;
  } | null;
  quota?: {
    isAccount: boolean;
    isVip: boolean;
    limit: number;
    used: number;
    remaining: number;
  };
};

export default function VipFeatureStrip() {
  const [data, setData] = useState<MePayload | null>(null);

  useEffect(() => {
    let active = true;
    function loadMe() {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((response) => (response.ok ? (response.json() as Promise<MePayload>) : null))
        .then((payload) => {
          if (active && payload) setData(payload);
        })
        .catch(() => undefined);
    }
    loadMe();
    window.addEventListener("zhiwei:auth-changed", loadMe);
    window.addEventListener("zhiwei:auth-refresh", loadMe);
    return () => {
      active = false;
      window.removeEventListener("zhiwei:auth-changed", loadMe);
      window.removeEventListener("zhiwei:auth-refresh", loadMe);
    };
  }, []);

  const isVip = Boolean(data?.authenticated && data?.user?.vip);
  const quota = data?.quota;

  function handleClick() {
    window.dispatchEvent(new CustomEvent("zhiwei:open-vip"));
  }

  // Keep the SSR fallback text intact for initial HTML consistency.
  let text = "VIP 会员 · 每日 100 次解读 · 深度解读";
  if (isVip) {
    const remainingText = quota ? `今日余 ${quota.remaining} 次` : "每日 100 次";
    text = `知微会员 · ${remainingText}`;
  } else if (data?.authenticated && quota) {
    text = `今日余 ${quota.remaining}/${quota.limit} 次 · 知微会员`;
  } else if (quota) {
    text = `体验余 ${quota.remaining} 次 · 知微会员`;
  }

  const tooltip = isVip
    ? data?.user?.vipExpiresAt
      ? `知微会员生效中，有效期至 ${new Date(data.user.vipExpiresAt * 1000).toLocaleDateString("zh-CN")}`
      : "知微永久会员生效中"
    : "查看知微会员权益：每日 100 次问盘 · 双人合盘 · 深度交叉推理";

  return (
    <button
      type="button"
      className={`vip-strip${isVip ? " active" : ""}`}
      title={tooltip}
      onClick={handleClick}
    >
      <i aria-hidden="true" />
      <span>{text}</span>
    </button>
  );
}
