import { isAdminRequest } from "../../../../lib/server/admin-auth";
import { invalidateAdminStatusCache } from "../../../../lib/server/admin-status-cache";
import { isSameOriginRequest } from "../../../../lib/server/request-origin";
import { getRegistrationSettings, saveRegistrationSettings } from "../../../../lib/server/registration";

export const runtime = "edge";

function unauthorized() {
  return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
}

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  return Response.json({ registration: await getRegistrationSettings() }, { headers: { "cache-control": "no-store" } });
}

export async function PATCH(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    if (typeof body.inviteRequired !== "boolean" || typeof body.emailVerificationEnabled !== "boolean") {
      throw new Error("注册设置不完整。");
    }
    const registration = await saveRegistrationSettings(body.inviteRequired, body.emailVerificationEnabled);
    invalidateAdminStatusCache();
    return Response.json({ registration }, { headers: { "cache-control": "no-store" } });
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message : "注册设置无法保存。" }, { status: 400 });
  }
}
