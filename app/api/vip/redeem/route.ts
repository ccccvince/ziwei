import { identifyVisitor } from "../../../../lib/server/analytics";
import { redeemVipCard } from "../../../../lib/server/vip-cards";

export const runtime = "edge";

export async function POST(request: Request) {
  try {
    const visitor = await identifyVisitor(request);
    const user = visitor.account;
    if (!user) {
      return Response.json({ error: "请先登录账号后再兑换 VIP 卡密。" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { cardCode?: string };
    const rawCode = body.cardCode?.trim();
    if (!rawCode) {
      return Response.json({ error: "请输入 VIP 卡密。" }, { status: 400 });
    }

    const result = await redeemVipCard(rawCode, user, visitor.db);

    return Response.json(
      {
        ok: true,
        ...result,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "兑换失败，请稍后重试。" },
      { status: 400 },
    );
  }
}
