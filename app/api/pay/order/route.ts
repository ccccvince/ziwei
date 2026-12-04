import { identifyVisitor } from "../../../../lib/server/analytics";
import { createPayOrder, getPayOrder, PayPlan } from "../../../../lib/server/pay";

export const runtime = "edge";

export async function POST(request: Request) {
  try {
    const visitor = await identifyVisitor(request);
    const user = visitor.account;
    if (!user) {
      return Response.json({ error: "请先登录账号后再开通 VIP 会员。" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { plan?: string };
    const plan = (body.plan === "lifetime" ? "lifetime" : "month") as PayPlan;

    const order = await createPayOrder(user, plan, visitor.db);
    return Response.json(
      {
        ok: true,
        order,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "订单创建失败，请稍后重试。" },
      { status: 400 },
    );
  }
}

export async function GET(request: Request) {
  try {
    const visitor = await identifyVisitor(request);
    const user = visitor.account;
    if (!user) {
      return Response.json({ error: "请先登录账号。" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get("orderId")?.trim();
    if (!orderId) {
      return Response.json({ error: "缺少订单号。" }, { status: 400 });
    }

    const order = await getPayOrder(orderId, user.id, visitor.db);
    if (!order) {
      return Response.json({ error: "订单不存在。" }, { status: 404 });
    }

    return Response.json(
      {
        ok: true,
        order,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "查询订单失败。" },
      { status: 400 },
    );
  }
}
