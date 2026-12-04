export type VipPlanType = "month" | "lifetime";

export type VipPublicConfig = {
  monthBuyUrl: string;
  lifetimeBuyUrl: string;
  customNote: string;
  payEnabled: boolean;
  monthPriceCents: number;
  lifetimePriceCents: number;
};

export const DEFAULT_VIP_CONFIG: VipPublicConfig = {
  monthBuyUrl: "",
  lifetimeBuyUrl: "",
  customNote: "",
  payEnabled: true,
  monthPriceCents: 690,
  lifetimePriceCents: 6600,
};

export function formatPriceYuan(cents: number): string {
  const safeCents = Number.isFinite(cents) && cents > 0 ? Math.round(cents) : 0;
  const yuan = safeCents / 100;
  if (Number.isInteger(yuan)) return String(yuan);
  return yuan.toFixed(2).replace(/0$/, "");
}

export function formatDailyCostYuan(cents: number, days = 30): string {
  const safeCents = Number.isFinite(cents) && cents > 0 ? cents : 690;
  return (safeCents / 100 / Math.max(1, days)).toFixed(2);
}

export function notifyAuthUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("zhiwei:auth-refresh"));
  window.dispatchEvent(new Event("zhiwei:auth-changed"));
}

export function triggerVipCelebration(detail: {
  planTitle: string;
  vipLevel: number;
  expiresText: string;
}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("zhiwei:vip-congratulations", { detail }));
}
