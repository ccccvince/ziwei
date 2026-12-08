import { isAdminRequest } from "../../../../lib/server/admin-auth";
import { invalidateAdminStatusCache } from "../../../../lib/server/admin-status-cache";
import { isSameOriginRequest } from "../../../../lib/server/request-origin";
import {
  DEFAULT_FALLBACK_USD_RATE,
  deleteCustomAiModelPricing,
  listCustomAiModelPricing,
  upsertCustomAiModelPricing,
} from "../../../../lib/server/ai-pricing";

export const runtime = "edge";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  const customRates = await listCustomAiModelPricing();
  return Response.json(
    { currency: "USD", defaultFallbackRate: DEFAULT_FALLBACK_USD_RATE, customRates },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function PUT(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const model = typeof body.model === "string" ? body.model : "";
    const saved = await upsertCustomAiModelPricing({
      model,
      inputUsdPer1M: body.inputUsdPer1M,
      outputUsdPer1M: body.outputUsdPer1M,
    });
    invalidateAdminStatusCache();
    const customRates = await listCustomAiModelPricing();
    return Response.json(
      { ok: true, currency: "USD", saved, customRates },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "美元单价保存失败。";
    return Response.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  try {
    const url = new URL(request.url);
    let model = url.searchParams.get("model") || "";
    if (!model) {
      try {
        const body = await request.json() as Record<string, unknown>;
        if (typeof body.model === "string") model = body.model;
      } catch {
        // Optional JSON body
      }
    }
    await deleteCustomAiModelPricing(model);
    invalidateAdminStatusCache();
    const customRates = await listCustomAiModelPricing();
    return Response.json(
      { ok: true, currency: "USD", customRates },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "恢复默认单价失败。";
    return Response.json({ error: message }, { status: 400 });
  }
}
