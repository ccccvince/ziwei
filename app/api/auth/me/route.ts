import { identifyVisitor, getDailyChatQuota } from "../../../../lib/server/analytics";
import { getUserReferralStats, isUserVipActive } from "../../../../lib/server/auth";

export const runtime = "edge";

export async function GET(request: Request) {
  const visitor = await identifyVisitor(request);
  const user = visitor.account;
  const quota = await getDailyChatQuota(visitor);

  if (!user) {
    const row = await visitor.db.prepare("SELECT COUNT(*) AS count FROM saved_charts WHERE user_id = ?").bind(visitor.id).first<{ count: number }>();
    return Response.json(
      {
        authenticated: false,
        user: null,
        savedCharts: Number(row?.count ?? 0),
        maxCharts: 5,
        quota,
      },
      { headers: { "cache-control": "no-store" } },
    );
  }

  const row = await visitor.db.prepare("SELECT COUNT(*) AS count FROM saved_charts WHERE user_id = ?").bind(user.id).first<{ count: number }>();
  const isVip = isUserVipActive(user);
  const referralStats = await getUserReferralStats(user.id);
  return Response.json(
    {
      authenticated: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        vip: isVip,
        vipLevel: user.vip,
        vipExpiresAt: user.vipExpiresAt,
        referralCode: user.referralCode,
      },
      savedCharts: Number(row?.count ?? 0),
      maxCharts: isVip ? 50 : 10,
      quota,
      referralStats,
    },
    { headers: { "cache-control": "no-store" } },
  );
}

