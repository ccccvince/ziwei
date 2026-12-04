import { getPaySettings } from "../../../../lib/server/pay";
import { getCardSettings } from "../../../../lib/server/vip-cards";

export const runtime = "edge";

export async function GET() {
  const [settings, paySettings] = await Promise.all([
    getCardSettings(),
    getPaySettings(),
  ]);
  return Response.json(
    {
      ok: true,
      monthBuyUrl: settings.monthBuyUrl,
      lifetimeBuyUrl: settings.lifetimeBuyUrl,
      customNote: settings.customNote,
      payEnabled: paySettings.enabled,
      monthPriceCents: paySettings.monthPriceCents,
      lifetimePriceCents: paySettings.lifetimePriceCents,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
