import { Database, getDatabase } from "./database";

export type VipCardType = "month" | "lifetime" | "custom";
export type VipCardStatus = "unused" | "used" | "disabled";

export type CardSettings = {
  id: string;
  monthBuyUrl: string;
  lifetimeBuyUrl: string;
  customNote: string;
  updatedAt: number;
};

export type VipCard = {
  id: string;
  cardCode: string;
  cardType: VipCardType;
  durationDays: number;
  vipLevel: number;
  status: VipCardStatus;
  usedByUserId?: string | null;
  usedByUsername?: string | null;
  usedAt?: number | null;
  batchNo?: string | null;
  note?: string | null;
  createdAt: number;
  expiresAt?: number | null;
};

type DbCardSettingsRow = {
  id: string;
  month_buy_url: string;
  lifetime_buy_url: string;
  custom_note: string;
  updated_at: number;
};

type DbVipCardRow = {
  id: string;
  card_code: string;
  card_type: string;
  duration_days: number;
  vip_level: number;
  status: string;
  used_by_user_id: string | null;
  used_by_username: string | null;
  used_at: number | null;
  batch_no: string | null;
  note: string | null;
  created_at: number;
  expires_at: number | null;
};

const CODE_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generateCardCode(type: VipCardType): string {
  const prefix = type === "month" ? "ZW-M" : type === "lifetime" ? "ZW-L" : "ZW-C";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const part1 = Array.from(bytes.slice(0, 4), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
  const part2 = Array.from(bytes.slice(4, 8), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
  return `${prefix}-${part1}-${part2}`;
}

export async function getCardSettings(customDb?: Database): Promise<CardSettings> {
  const db = customDb || (await getDatabase());
  const row = await db.prepare("SELECT * FROM card_settings WHERE id = 'default'").first<DbCardSettingsRow>();

  if (row) {
    return {
      id: row.id,
      monthBuyUrl: row.month_buy_url || "",
      lifetimeBuyUrl: row.lifetime_buy_url || "",
      customNote: row.custom_note || "",
      updatedAt: Number(row.updated_at) || 0,
    };
  }

  const now = Math.floor(Date.now() / 1000);
  await db
    .prepare(
      "INSERT INTO card_settings (id, month_buy_url, lifetime_buy_url, custom_note, updated_at) VALUES ('default', '', '', '', ?) ON CONFLICT(id) DO NOTHING",
    )
    .bind(now)
    .run();

  return {
    id: "default",
    monthBuyUrl: "",
    lifetimeBuyUrl: "",
    customNote: "",
    updatedAt: now,
  };
}

export async function updateCardSettings(
  partial: Partial<{ monthBuyUrl: string; lifetimeBuyUrl: string; customNote: string }>,
  customDb?: Database,
): Promise<CardSettings> {
  const db = customDb || (await getDatabase());
  const current = await getCardSettings(db);

  const monthBuyUrl = partial.monthBuyUrl !== undefined ? partial.monthBuyUrl.trim() : current.monthBuyUrl;
  const lifetimeBuyUrl = partial.lifetimeBuyUrl !== undefined ? partial.lifetimeBuyUrl.trim() : current.lifetimeBuyUrl;
  const customNote = partial.customNote !== undefined ? partial.customNote.trim() : current.customNote;
  const now = Math.floor(Date.now() / 1000);

  await db
    .prepare(
      "UPDATE card_settings SET month_buy_url = ?, lifetime_buy_url = ?, custom_note = ?, updated_at = ? WHERE id = 'default'",
    )
    .bind(monthBuyUrl, lifetimeBuyUrl, customNote, now)
    .run();

  return {
    id: "default",
    monthBuyUrl,
    lifetimeBuyUrl,
    customNote,
    updatedAt: now,
  };
}

export async function batchGenerateVipCards(
  options: {
    cardType: VipCardType;
    durationDays?: number;
    vipLevel?: number;
    count: number;
    batchNo?: string;
    note?: string;
  },
  customDb?: Database,
): Promise<VipCard[]> {
  const db = customDb || (await getDatabase());
  const count = Math.max(1, Math.min(500, Math.floor(options.count || 1)));
  const cardType = options.cardType;
  const durationDays =
    cardType === "lifetime" ? 0 : options.durationDays !== undefined ? Math.max(1, options.durationDays) : 30;
  const vipLevel = cardType === "lifetime" ? 2 : options.vipLevel || 1;
  const now = Math.floor(Date.now() / 1000);
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const batchNo = options.batchNo?.trim() || `BATCH-${dateStr}-${cardType.toUpperCase()}`;
  const note = options.note?.trim() || `批量制卡：${count}张`;

  const statements = [];
  const createdCards: VipCard[] = [];

  for (let i = 0; i < count; i++) {
    const id = crypto.randomUUID();
    const cardCode = generateCardCode(cardType);
    statements.push(
      db
        .prepare(
          "INSERT INTO vip_cards (id, card_code, card_type, duration_days, vip_level, status, batch_no, note, created_at) VALUES (?, ?, ?, ?, ?, 'unused', ?, ?, ?)",
        )
        .bind(id, cardCode, cardType, durationDays, vipLevel, batchNo, note, now),
    );
    createdCards.push({
      id,
      cardCode,
      cardType,
      durationDays,
      vipLevel,
      status: "unused",
      batchNo,
      note,
      createdAt: now,
    });
  }

  await db.batch(statements);
  return createdCards;
}

export async function redeemVipCard(
  rawInputCode: string,
  user: { id: string; username: string },
  customDb?: Database,
): Promise<{
  success: boolean;
  cardType: VipCardType;
  vipLevel: number;
  durationDays: number;
  message: string;
  vipExpiresAt: number | null;
}> {
  const db = customDb || (await getDatabase());
  const cleanCode = rawInputCode.replace(/\s+/g, "").toUpperCase();

  if (!cleanCode) {
    throw new Error("请输入 VIP 卡密。");
  }

  // Find card matching clean code or with/without dashes
  const normalizedNoDashes = cleanCode.replace(/-/g, "");
  const cardRow = await db
    .prepare(
      "SELECT * FROM vip_cards WHERE UPPER(card_code) = ? OR UPPER(REPLACE(card_code, '-', '')) = ? LIMIT 1",
    )
    .bind(cleanCode, normalizedNoDashes)
    .first<DbVipCardRow>();

  if (!cardRow) {
    throw new Error("卡密不存在或无效，请仔细核对后重试。");
  }

  if (cardRow.status === "disabled") {
    throw new Error("该卡密已被管理员作废，无法兑换。");
  }

  if (cardRow.status === "used") {
    throw new Error(`该卡密已于 ${new Date(Number(cardRow.used_at || 0) * 1000).toLocaleString("zh-CN")} 被兑换，无法重复使用。`);
  }

  const now = Math.floor(Date.now() / 1000);
  if (cardRow.expires_at && Number(cardRow.expires_at) < now) {
    throw new Error("该卡密已过期失效。");
  }

  // Atomic mark as used
  await db
    .prepare(
      "UPDATE vip_cards SET status = 'used', used_by_user_id = ?, used_by_username = ?, used_at = ? WHERE id = ? AND status = 'unused'",
    )
    .bind(user.id, user.username, now, cardRow.id)
    .run();

  // Fetch user current VIP status
  const userRow = await db
    .prepare("SELECT id, vip, vip_expires_at FROM users WHERE id = ?")
    .bind(user.id)
    .first<{ id: string; vip: number; vip_expires_at: number | null }>();

  if (!userRow) {
    throw new Error("用户账号不存在。");
  }

  const currentVip = Number(userRow.vip) || 0;
  const currentExpires = Number(userRow.vip_expires_at) || 0;
  let newExpiresAt: number | null = null;
  const durationDays = Number(cardRow.duration_days);

  if (cardRow.card_type === "lifetime" || durationDays === 0) {
    // Lifetime VIP: vip = 2, vip_expires_at = 0
    newExpiresAt = 0;
    await db.prepare("UPDATE users SET vip = 2, vip_expires_at = 0 WHERE id = ?").bind(user.id).run();
    await db
      .prepare(
        "INSERT INTO vip_orders (id, user_id, order_type, vip_level, duration_days, price_cents, note, created_at) VALUES (?, ?, 'card_redeem', 2, 0, 0, ?, ?)",
      )
      .bind(crypto.randomUUID(), user.id, `卡密兑换永久VIP [${cardRow.card_code}]`, now)
      .run();
  } else {
    // Temporary VIP (e.g. 30 days)
    const baseTime = currentVip > 0 && currentExpires > now ? currentExpires : now;
    newExpiresAt = baseTime + durationDays * 86400;
    await db.prepare("UPDATE users SET vip = 1, vip_expires_at = ? WHERE id = ?").bind(newExpiresAt, user.id).run();
    await db
      .prepare(
        "INSERT INTO vip_orders (id, user_id, order_type, vip_level, duration_days, price_cents, note, created_at) VALUES (?, ?, 'card_redeem', 1, ?, 0, ?, ?)",
      )
      .bind(crypto.randomUUID(), user.id, durationDays, `卡密兑换VIP(${durationDays}天) [${cardRow.card_code}]`, now)
      .run();
  }

  const message =
    cardRow.card_type === "lifetime"
      ? "🎉 恭喜！已成功兑换【永久 VIP 会员】，终身尊享全部特权！"
      : `🎉 恭喜！已成功兑换【VIP 会员】，有效期增加 ${durationDays} 天！`;

  return {
    success: true,
    cardType: cardRow.card_type as VipCardType,
    vipLevel: cardRow.card_type === "lifetime" ? 2 : 1,
    durationDays,
    message,
    vipExpiresAt: newExpiresAt,
  };
}

export async function listVipCards(
  options: {
    page?: number;
    limit?: number;
    status?: string;
    cardType?: string;
    batchNo?: string;
  },
  customDb?: Database,
): Promise<{ cards: VipCard[]; total: number; page: number; totalPages: number }> {
  const db = customDb || (await getDatabase());
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.max(1, Math.min(200, Number(options.limit) || 20));
  const offset = (page - 1) * limit;

  const whereClauses: string[] = [];
  const params: unknown[] = [];

  if (options.status && options.status !== "all") {
    whereClauses.push("status = ?");
    params.push(options.status);
  }
  if (options.cardType && options.cardType !== "all") {
    whereClauses.push("card_type = ?");
    params.push(options.cardType);
  }
  if (options.batchNo && options.batchNo !== "all") {
    whereClauses.push("batch_no = ?");
    params.push(options.batchNo);
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";
  const countSql = `SELECT COUNT(*) AS total FROM vip_cards ${whereSql}`;
  const dataSql = `SELECT * FROM vip_cards ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`;

  const countRow = await db.prepare(countSql).bind(...params).first<{ total: number }>();
  const total = Number(countRow?.total ?? 0);

  const rows = await db.prepare(dataSql).bind(...params, limit, offset).all<DbVipCardRow>();

  const cards: VipCard[] = (rows.results ?? []).map((r) => ({
    id: r.id,
    cardCode: r.card_code,
    cardType: r.card_type as VipCardType,
    durationDays: Number(r.duration_days),
    vipLevel: Number(r.vip_level),
    status: r.status as VipCardStatus,
    usedByUserId: r.used_by_user_id,
    usedByUsername: r.used_by_username,
    usedAt: r.used_at ? Number(r.used_at) : null,
    batchNo: r.batch_no,
    note: r.note,
    createdAt: Number(r.created_at),
    expiresAt: r.expires_at ? Number(r.expires_at) : null,
  }));

  return {
    cards,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

export async function disableVipCard(cardId: string, customDb?: Database): Promise<boolean> {
  const db = customDb || (await getDatabase());
  await db.prepare("UPDATE vip_cards SET status = 'disabled' WHERE id = ? AND status = 'unused'").bind(cardId).run();
  return true;
}
