import { isAdminRequest } from "../../../../lib/server/admin-auth";
import {
  batchGenerateVipCards,
  disableVipCard,
  getCardSettings,
  listVipCards,
  updateCardSettings,
  VipCardType,
} from "../../../../lib/server/vip-cards";

export const runtime = "edge";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get("page") || "1", 10);
  const limit = parseInt(searchParams.get("limit") || "30", 10);
  const status = searchParams.get("status") || "all";
  const cardType = searchParams.get("cardType") || "all";
  const batchNo = searchParams.get("batchNo") || "all";

  const settings = await getCardSettings();
  const cardsData = await listVipCards({ page, limit, status, cardType, batchNo });

  return Response.json(
    {
      ok: true,
      settings,
      ...cardsData,
    },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      cardType?: string;
      durationDays?: number;
      count?: number;
      batchNo?: string;
      note?: string;
    };

    const cardType = (body.cardType === "lifetime" ? "lifetime" : body.cardType === "custom" ? "custom" : "month") as VipCardType;
    const count = Math.max(1, Math.min(500, Number(body.count) || 1));
    const durationDays = cardType === "lifetime" ? 0 : Number(body.durationDays) || 30;

    const cards = await batchGenerateVipCards({
      cardType,
      durationDays,
      count,
      batchNo: body.batchNo,
      note: body.note,
    });

    return Response.json(
      {
        ok: true,
        count: cards.length,
        cards,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "批量制卡失败。" },
      { status: 400 },
    );
  }
}

export async function PATCH(request: Request) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      cardId?: string;
      monthBuyUrl?: string;
      lifetimeBuyUrl?: string;
      customNote?: string;
    };

    if (body.action === "update_settings") {
      const updated = await updateCardSettings({
        monthBuyUrl: body.monthBuyUrl,
        lifetimeBuyUrl: body.lifetimeBuyUrl,
        customNote: body.customNote,
      });
      return Response.json({ ok: true, settings: updated }, { headers: { "cache-control": "no-store" } });
    }

    if (body.action === "disable_card") {
      if (!body.cardId) throw new Error("缺少 cardId。");
      await disableVipCard(body.cardId);
      return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
    }

    throw new Error("不支持的操作。");
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "操作失败。" },
      { status: 400 },
    );
  }
}
