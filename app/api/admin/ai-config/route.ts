import { isAdminRequest } from "../../../../lib/server/admin-auth";
import { invalidateAdminStatusCache } from "../../../../lib/server/admin-status-cache";
import { isSameOriginRequest } from "../../../../lib/server/request-origin";
import { getAiConfigSummary, isAiProfileSlot, isAiRoutingSlot, saveAiRouting, saveAiRuntimeConfig } from "../../../../lib/server/ai-config";
import { isAiAuthMode, isAiProtocol } from "../../../../lib/server/ai-provider";

export const runtime = "edge";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  return Response.json(await getAiConfigSummary(), { headers: { "cache-control": "no-store" } });
}

export async function PUT(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    if (body.action === "routing") {
      const activeSlot = isAiRoutingSlot(body.activeSlot) ? body.activeSlot : undefined;
      const autoFailover = typeof body.autoFailover === "boolean" ? body.autoFailover : undefined;
      await saveAiRouting({ activeSlot, autoFailover });
    } else {
      const slot = isAiProfileSlot(body.slot) ? body.slot : "primary";
      const protocol = isAiProtocol(body.protocol) ? body.protocol : "anthropic";
      const authMode = isAiAuthMode(body.authMode) ? body.authMode : "auto";
      const displayName = typeof body.displayName === "string" ? body.displayName : undefined;
      const baseUrl = typeof body.baseUrl === "string" ? body.baseUrl : "";
      const model = typeof body.model === "string" ? body.model : "";
      const apiKey = typeof body.apiKey === "string" ? body.apiKey : undefined;
      await saveAiRuntimeConfig({ slot, displayName, protocol, authMode, baseUrl, model, apiKey });
    }
    invalidateAdminStatusCache();
    return Response.json(await getAiConfigSummary(), { headers: { "cache-control": "no-store" } });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "AI 配置无法保存。";
    return Response.json({ error: message }, { status: 400 });
  }
}
