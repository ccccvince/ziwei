import { isAdminRequest } from "../../../../lib/server/admin-auth";
import {
  getPaySettings,
  updatePaySettings,
  listPayOrders,
  manualCompletePayOrder,
  processPaymentNotification,
} from "../../../../lib/server/pay";
import { requestPublicOrigin } from "../../../../lib/server/request-origin";

export const runtime = "edge";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get("page") || "1", 10);
  const limit = parseInt(searchParams.get("limit") || "20", 10);
  const status = searchParams.get("status") || "all";

  const settings = await getPaySettings();
  const origin = requestPublicOrigin(request);
  const notifyUrl = `${origin}/api/pay/notify`;

  const ordersData = await listPayOrders({ page, limit, status });

  return Response.json(
    {
      ok: true,
      settings: {
        ...settings,
        notifyUrl,
      },
      ...ordersData,
    },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      enabled?: boolean;
      secretKey?: string;
      qrCodeUrl?: string;
      monthPriceCents?: number;
      lifetimePriceCents?: number;
      expireMinutes?: number;
    };

    const updated = await updatePaySettings(body);
    return Response.json(
      { ok: true, settings: updated },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "更新支付设置失败。" },
      { status: 400 },
    );
  }
}

export async function POST(request: Request) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "管理员口令不正确。" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action: string;
      orderId?: string;
      price?: string | number;
      note?: string;
    };

    if (body.action === "manual_complete") {
      if (!body.orderId) throw new Error("缺少 orderId。");
      const result = await manualCompletePayOrder(body.orderId, body.note);
      return Response.json({ ok: true, message: result.message }, { headers: { "cache-control": "no-store" } });
    }

    if (body.action === "simulate_notify") {
      if (!body.price) throw new Error("缺少模拟金额 price。");
      const settings = await getPaySettings();
      const result = await processPaymentNotification({
        payId: `sim_${Date.now()}`,
        type: "1",
        price: body.price,
        key: settings.secretKey,
        rawPayload: { simulatedByAdmin: true, at: Date.now() },
      });
      return Response.json({ ok: true, result }, { headers: { "cache-control": "no-store" } });
    }

    throw new Error("不支持的操作指令。");
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "操作失败。" },
      { status: 400 },
    );
  }
}
