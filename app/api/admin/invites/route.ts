import { isAdminRequest } from "../../../../lib/server/admin-auth";
import { invalidateAdminStatusCache } from "../../../../lib/server/admin-status-cache";
import { isSameOriginRequest } from "../../../../lib/server/request-origin";
import { getDatabase } from "../../../../lib/server/database";
import { generateInviteCode, inviteCodeHash, listInviteCodes, listInviteRedemptions } from "../../../../lib/server/invites";

export const runtime = "edge";

function unauthorized() {
  return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
}

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  const url = new URL(request.url);
  const [invites, redemptions] = await Promise.all([
    listInviteCodes(),
    listInviteRedemptions({ inviteId: url.searchParams.get("inviteId") ?? "", query: url.searchParams.get("query") ?? "" }),
  ]);
  return Response.json({ invites, redemptions }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  if (!isSameOriginRequest(request)) return Response.json({ error: "请求来源不正确，请刷新页面后重试。" }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const label = typeof body.label === "string" ? body.label.trim().slice(0, 50) : "";
    const maxUses = Math.floor(Number(body.maxUses ?? 1));
    const expiresDays = body.expiresDays == null || body.expiresDays === "" ? null : Math.floor(Number(body.expiresDays));
    if (!label) throw new Error("请填写邀请码用途。 ");
    if (!Number.isFinite(maxUses) || maxUses < 1 || maxUses > 500) throw new Error("可用次数需为 1–500。 ");
    if (expiresDays != null && (!Number.isFinite(expiresDays) || expiresDays < 1 || expiresDays > 365)) throw new Error("有效期需为 1–365 天。 ");

    const code = generateInviteCode();
    const now = Math.floor(Date.now() / 1000);
    const id = crypto.randomUUID();
    const expiresAt = expiresDays == null ? null : now + expiresDays * 24 * 60 * 60;
    const codeHint = `${code.slice(0, 7)}-••••-${code.slice(-4)}`;
    const db = await getDatabase();
    await db.prepare(
      `INSERT INTO invite_codes
        (id, code_hash, code_hint, label, max_uses, use_count, expires_at, disabled, created_at, last_used_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, 0, ?, NULL)`,
    ).bind(id, await inviteCodeHash(code), codeHint, label, maxUses, expiresAt, now).run();
    return Response.json({ code, invite: { id, codeHint, label, maxUses, useCount: 0, expiresAt, disabled: false, createdAt: now, lastUsedAt: null } }, { status: 201 });
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message.trim() : "邀请码无法创建。" }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  if (!isAdminRequest(request)) return unauthorized();
  try {
    const body = await request.json() as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id : "";
    if (!id || typeof body.disabled !== "boolean") throw new Error("操作信息不完整。 ");
    const db = await getDatabase();
    await db.prepare("UPDATE invite_codes SET disabled = ? WHERE id = ?").bind(body.disabled ? 1 : 0, id).run();
    invalidateAdminStatusCache();
    return Response.json({ invites: await listInviteCodes() }, { headers: { "cache-control": "no-store" } });
  } catch (cause) {
    return Response.json({ error: cause instanceof Error ? cause.message.trim() : "邀请码状态无法更新。" }, { status: 400 });
  }
}
