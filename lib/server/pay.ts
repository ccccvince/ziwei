import { Database, getDatabase } from "./database";
import { md5 } from "./pay-crypto";

export type PayPlan = "month" | "lifetime";
export type PayOrderStatus = "pending" | "paid" | "expired" | "manual_paid";

export type PaySettings = {
  id: string;
  enabled: boolean;
  secretKey: string;
  qrCodeUrl: string;
  monthPriceCents: number;
  lifetimePriceCents: number;
  expireMinutes: number;
  updatedAt: number;
};

export type PayOrder = {
  id: string;
  userId: string;
  username: string;
  plan: PayPlan;
  basePriceCents: number;
  payAmount: string;
  status: PayOrderStatus;
  qrCodeUrl: string;
  notifyPayload?: string | null;
  createdAt: number;
  expiresAt: number;
  paidAt?: number | null;
};

type DbPaySettingsRow = {
  id: string;
  enabled: number;
  secret_key: string;
  qr_code_url: string;
  month_price_cents: number;
  lifetime_price_cents: number;
  expire_minutes: number;
  updated_at: number;
};

type DbPayOrderRow = {
  id: string;
  user_id: string;
  username: string;
  plan: string;
  base_price_cents: number;
  pay_amount: string;
  status: string;
  qr_code_url: string;
  notify_payload: string | null;
  created_at: number;
  expires_at: number;
  paid_at: number | null;
};

function generateSecretKey(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return "zw_" + Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export function generatePayOrderId(): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const suffix = Array.from(bytes, (b) => randChars[b % randChars.length]).join("");
  return `PO${dateStr}${suffix}`;
}

export async function getPaySettings(customDb?: Database): Promise<PaySettings> {
  const db = customDb || (await getDatabase());
  const row = await db
    .prepare("SELECT * FROM pay_settings WHERE id = 'default'")
    .first<DbPaySettingsRow>();

  if (row) {
    return {
      id: row.id,
      enabled: Boolean(row.enabled),
      secretKey: row.secret_key,
      qrCodeUrl: row.qr_code_url || "/alipay-qr.png",
      monthPriceCents: Number(row.month_price_cents) || 690,
      lifetimePriceCents: Number(row.lifetime_price_cents) || 6600,
      expireMinutes: Number(row.expire_minutes) || 5,
      updatedAt: Number(row.updated_at) || 0,
    };
  }

  // Initialize default settings
  const defaultKey = generateSecretKey();
  const now = Math.floor(Date.now() / 1000);
  await db
    .prepare(
      "INSERT INTO pay_settings (id, enabled, secret_key, qr_code_url, month_price_cents, lifetime_price_cents, expire_minutes, updated_at) VALUES ('default', 1, ?, '/alipay-qr.png', 690, 6600, 5, ?)",
    )
    .bind(defaultKey, now)
    .run();

  return {
    id: "default",
    enabled: true,
    secretKey: defaultKey,
    qrCodeUrl: "/alipay-qr.png",
    monthPriceCents: 690,
    lifetimePriceCents: 6600,
    expireMinutes: 5,
    updatedAt: now,
  };
}

export async function updatePaySettings(
  partial: Partial<{
    enabled: boolean;
    secretKey: string;
    qrCodeUrl: string;
    monthPriceCents: number;
    lifetimePriceCents: number;
    expireMinutes: number;
  }>,
  customDb?: Database,
): Promise<PaySettings> {
  const db = customDb || (await getDatabase());
  const current = await getPaySettings(db);

  const enabled = partial.enabled !== undefined ? (partial.enabled ? 1 : 0) : current.enabled ? 1 : 0;
  const secretKey = partial.secretKey?.trim() || current.secretKey;
  const qrCodeUrl = partial.qrCodeUrl?.trim() || current.qrCodeUrl;
  const monthPriceCents = partial.monthPriceCents !== undefined ? Math.max(10, Math.floor(partial.monthPriceCents)) : current.monthPriceCents;
  const lifetimePriceCents = partial.lifetimePriceCents !== undefined ? Math.max(10, Math.floor(partial.lifetimePriceCents)) : current.lifetimePriceCents;
  const expireMinutes = partial.expireMinutes !== undefined ? Math.max(1, Math.min(60, Math.floor(partial.expireMinutes))) : current.expireMinutes;
  const now = Math.floor(Date.now() / 1000);

  await db
    .prepare(
      "UPDATE pay_settings SET enabled = ?, secret_key = ?, qr_code_url = ?, month_price_cents = ?, lifetime_price_cents = ?, expire_minutes = ?, updated_at = ? WHERE id = 'default'",
    )
    .bind(enabled, secretKey, qrCodeUrl, monthPriceCents, lifetimePriceCents, expireMinutes, now)
    .run();

  return {
    id: "default",
    enabled: Boolean(enabled),
    secretKey,
    qrCodeUrl,
    monthPriceCents,
    lifetimePriceCents,
    expireMinutes,
    updatedAt: now,
  };
}

/**
 * Creates or reuses a payment order for the user with floating amount allocation.
 */
export async function createPayOrder(
  user: { id: string; username: string },
  plan: PayPlan,
  customDb?: Database,
): Promise<{
  orderId: string;
  plan: PayPlan;
  basePrice: string;
  payAmount: string;
  qrCodeUrl: string;
  expiresAt: number;
  timeRemainingSeconds: number;
}> {
  const db = customDb || (await getDatabase());
  const settings = await getPaySettings(db);

  if (!settings.enabled) {
    throw new Error("在线支付通道维护中，请稍后再试或联系管理员。");
  }

  const now = Math.floor(Date.now() / 1000);
  const baseCents = plan === "month" ? settings.monthPriceCents : settings.lifetimePriceCents;
  const basePrice = (baseCents / 100).toFixed(2);

  // Check if this user already has an active pending order for this plan with at least 30s remaining
  const existingRow = await db
    .prepare(
      "SELECT * FROM pay_orders WHERE user_id = ? AND plan = ? AND status = 'pending' AND expires_at > ? ORDER BY created_at DESC LIMIT 1",
    )
    .bind(user.id, plan, now + 30)
    .first<DbPayOrderRow>();

  if (existingRow) {
    return {
      orderId: existingRow.id,
      plan: existingRow.plan as PayPlan,
      basePrice,
      payAmount: existingRow.pay_amount,
      qrCodeUrl: existingRow.qr_code_url || settings.qrCodeUrl,
      expiresAt: Number(existingRow.expires_at),
      timeRemainingSeconds: Math.max(0, Number(existingRow.expires_at) - now),
    };
  }

  // Allocate unique floating amount: find pending amounts currently in use
  const activeRows = await db
    .prepare(
      "SELECT pay_amount FROM pay_orders WHERE status = 'pending' AND expires_at > ?",
    )
    .bind(now)
    .all<{ pay_amount: string }>();

  const takenAmounts = new Set((activeRows.results ?? []).map((r) => r.pay_amount));

  // Try offset 0 to 15 cents
  let allocatedAmount = basePrice;
  for (let offset = 0; offset <= 15; offset++) {
    const candidate = ((baseCents + offset) / 100).toFixed(2);
    if (!takenAmounts.has(candidate)) {
      allocatedAmount = candidate;
      break;
    }
  }

  const orderId = generatePayOrderId();
  const expiresAt = now + settings.expireMinutes * 60;

  await db
    .prepare(
      "INSERT INTO pay_orders (id, user_id, username, plan, base_price_cents, pay_amount, status, qr_code_url, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)",
    )
    .bind(
      orderId,
      user.id,
      user.username,
      plan,
      baseCents,
      allocatedAmount,
      settings.qrCodeUrl,
      now,
      expiresAt,
    )
    .run();

  return {
    orderId,
    plan,
    basePrice,
    payAmount: allocatedAmount,
    qrCodeUrl: settings.qrCodeUrl,
    expiresAt,
    timeRemainingSeconds: expiresAt - now,
  };
}

export async function getPayOrder(
  orderId: string,
  userId?: string,
  customDb?: Database,
): Promise<{
  orderId: string;
  userId: string;
  username: string;
  plan: PayPlan;
  basePrice: string;
  payAmount: string;
  status: PayOrderStatus;
  isPaid: boolean;
  qrCodeUrl: string;
  createdAt: number;
  expiresAt: number;
  timeRemainingSeconds: number;
  paidAt?: number | null;
} | null> {
  const db = customDb || (await getDatabase());
  const row = await db
    .prepare("SELECT * FROM pay_orders WHERE id = ?")
    .bind(orderId)
    .first<DbPayOrderRow>();

  if (!row) return null;
  if (userId && row.user_id !== userId) return null;

  const now = Math.floor(Date.now() / 1000);
  let status = row.status as PayOrderStatus;

  if (status === "pending" && Number(row.expires_at) < now) {
    status = "expired";
    await db.prepare("UPDATE pay_orders SET status = 'expired' WHERE id = ? AND status = 'pending'").bind(orderId).run();
  }

  const isPaid = status === "paid" || status === "manual_paid";
  return {
    orderId: row.id,
    userId: row.user_id,
    username: row.username,
    plan: row.plan as PayPlan,
    basePrice: ((Number(row.base_price_cents) || 0) / 100).toFixed(2),
    payAmount: row.pay_amount,
    status,
    isPaid,
    qrCodeUrl: row.qr_code_url,
    createdAt: Number(row.created_at),
    expiresAt: Number(row.expires_at),
    timeRemainingSeconds: Math.max(0, Number(row.expires_at) - now),
    paidAt: row.paid_at ? Number(row.paid_at) : null,
  };
}

/**
 * Handles incoming payment notification from Android listener app (V免签 or Webhook).
 */
export async function processPaymentNotification(
  input: {
    payId?: string;
    type?: string | number;
    price?: string | number;
    param?: string;
    sign?: string;
    key?: string;
    rawPayload?: unknown;
  },
  customDb?: Database,
): Promise<{
  success: boolean;
  matched: boolean;
  orderId?: string;
  userId?: string;
  plan?: string;
  payAmount?: string;
  reason?: string;
}> {
  const db = customDb || (await getDatabase());
  const settings = await getPaySettings(db);

  // 1. Signature Verification
  // Support standard V免签: md5(payId + (param || "") + type + price + key).toLowerCase()
  // Or direct key comparison
  const payId = String(input.payId ?? "");
  const type = String(input.type ?? "1");
  const priceRaw = input.price !== undefined ? String(input.price).trim() : "";
  const param = String(input.param ?? "");
  const providedSign = String(input.sign ?? "").toLowerCase().trim();
  const providedKey = String(input.key ?? "").trim();

  let signValid = false;
  if (providedKey && providedKey === settings.secretKey) {
    signValid = true;
  } else if (providedSign && settings.secretKey) {
    const expectedSign = md5(`${payId}${param}${type}${priceRaw}${settings.secretKey}`).toLowerCase();
    if (providedSign === expectedSign) {
      signValid = true;
    }
  }

  if (!signValid) {
    return {
      success: false,
      matched: false,
      reason: "签名校验失败 (Invalid signature)",
    };
  }

  // Normalize price to 2 decimal places string: e.g. "6.9" -> "6.90"
  const priceNum = parseFloat(priceRaw);
  if (isNaN(priceNum) || priceNum <= 0) {
    return {
      success: false,
      matched: false,
      reason: "无效的金额 (Invalid price)",
    };
  }
  const normalizedPrice = priceNum.toFixed(2);

  // 2. Find matching pending order
  const now = Math.floor(Date.now() / 1000);
  // Allow a 180s (3-minute) grace window in case network was slow
  const graceWindow = 180;
  const orderRow = await db
    .prepare(
      "SELECT * FROM pay_orders WHERE status = 'pending' AND pay_amount = ? AND expires_at >= ? ORDER BY created_at DESC LIMIT 1",
    )
    .bind(normalizedPrice, now - graceWindow)
    .first<DbPayOrderRow>();

  if (!orderRow) {
    return {
      success: true,
      matched: false,
      reason: `未找到金额为 ¥${normalizedPrice} 的有效待支付订单 (No matching pending order)`,
    };
  }

  // 3. Mark order as paid
  const notifyJson = JSON.stringify(input.rawPayload ?? input);
  await db
    .prepare(
      "UPDATE pay_orders SET status = 'paid', paid_at = ?, notify_payload = ? WHERE id = ?",
    )
    .bind(now, notifyJson, orderRow.id)
    .run();

  // 4. Upgrade user's VIP status
  const userRow = await db
    .prepare("SELECT id, vip, vip_expires_at FROM users WHERE id = ?")
    .bind(orderRow.user_id)
    .first<{ id: string; vip: number; vip_expires_at: number | null }>();

  if (userRow) {
    const currentVip = Number(userRow.vip) || 0;
    const currentExpires = Number(userRow.vip_expires_at) || 0;

    if (orderRow.plan === "month") {
      const baseTime = currentVip > 0 && currentExpires > now ? currentExpires : now;
      const newExpiresAt = baseTime + 30 * 86400;
      await db
        .prepare("UPDATE users SET vip = 1, vip_expires_at = ? WHERE id = ?")
        .bind(newExpiresAt, userRow.id)
        .run();

      await db
        .prepare(
          "INSERT INTO vip_orders (id, user_id, order_type, vip_level, duration_days, price_cents, note, created_at) VALUES (?, ?, 'alipay_auto', 1, 30, ?, ?, ?)",
        )
        .bind(
          crypto.randomUUID(),
          userRow.id,
          orderRow.base_price_cents,
          `支付宝自动开通月卡VIP（订单号：${orderRow.id}，实付¥${orderRow.pay_amount}）`,
          now,
        )
        .run();
    } else {
      // Lifetime VIP: vip_level = 2, vip_expires_at = 0
      await db
        .prepare("UPDATE users SET vip = 2, vip_expires_at = 0 WHERE id = ?")
        .bind(userRow.id)
        .run();

      await db
        .prepare(
          "INSERT INTO vip_orders (id, user_id, order_type, vip_level, duration_days, price_cents, note, created_at) VALUES (?, ?, 'alipay_auto', 2, 0, ?, ?, ?)",
        )
        .bind(
          crypto.randomUUID(),
          userRow.id,
          orderRow.base_price_cents,
          `支付宝自动开通永久VIP（订单号：${orderRow.id}，实付¥${orderRow.pay_amount}）`,
          now,
        )
        .run();
    }
  }

  return {
    success: true,
    matched: true,
    orderId: orderRow.id,
    userId: orderRow.user_id,
    plan: orderRow.plan,
    payAmount: orderRow.pay_amount,
  };
}

/**
 * Admin manual completion of a payment order.
 */
export async function manualCompletePayOrder(
  orderId: string,
  adminNote?: string,
  customDb?: Database,
): Promise<{ success: boolean; message: string }> {
  const db = customDb || (await getDatabase());
  const orderRow = await db
    .prepare("SELECT * FROM pay_orders WHERE id = ?")
    .bind(orderId)
    .first<DbPayOrderRow>();

  if (!orderRow) throw new Error("订单不存在。");
  if (orderRow.status === "paid" || orderRow.status === "manual_paid") {
    throw new Error("该订单已完成，无需重复核销。");
  }

  const now = Math.floor(Date.now() / 1000);
  const noteText = adminNote ? adminNote.slice(0, 100) : "管理员后台手动补单核销";

  await db
    .prepare(
      "UPDATE pay_orders SET status = 'manual_paid', paid_at = ?, notify_payload = ? WHERE id = ?",
    )
    .bind(now, JSON.stringify({ manualByAdmin: true, note: noteText, at: now }), orderId)
    .run();

  const userRow = await db
    .prepare("SELECT id, vip, vip_expires_at FROM users WHERE id = ?")
    .bind(orderRow.user_id)
    .first<{ id: string; vip: number; vip_expires_at: number | null }>();

  if (userRow) {
    const currentVip = Number(userRow.vip) || 0;
    const currentExpires = Number(userRow.vip_expires_at) || 0;

    if (orderRow.plan === "month") {
      const baseTime = currentVip > 0 && currentExpires > now ? currentExpires : now;
      const newExpiresAt = baseTime + 30 * 86400;
      await db
        .prepare("UPDATE users SET vip = 1, vip_expires_at = ? WHERE id = ?")
        .bind(newExpiresAt, userRow.id)
        .run();

      await db
        .prepare(
          "INSERT INTO vip_orders (id, user_id, order_type, vip_level, duration_days, price_cents, note, created_at) VALUES (?, ?, 'admin_manual_pay', 1, 30, ?, ?, ?)",
        )
        .bind(crypto.randomUUID(), userRow.id, orderRow.base_price_cents, noteText, now)
        .run();
    } else {
      await db
        .prepare("UPDATE users SET vip = 2, vip_expires_at = 0 WHERE id = ?")
        .bind(userRow.id)
        .run();

      await db
        .prepare(
          "INSERT INTO vip_orders (id, user_id, order_type, vip_level, duration_days, price_cents, note, created_at) VALUES (?, ?, 'admin_manual_pay', 2, 0, ?, ?, ?)",
        )
        .bind(crypto.randomUUID(), userRow.id, orderRow.base_price_cents, noteText, now)
        .run();
    }
  }

  return { success: true, message: `订单 ${orderId} 已成功手动核销并开通 VIP。` };
}

export async function listPayOrders(
  options: { page?: number; limit?: number; status?: string },
  customDb?: Database,
): Promise<{ orders: PayOrder[]; total: number; page: number; totalPages: number }> {
  const db = customDb || (await getDatabase());
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.max(1, Math.min(100, Number(options.limit) || 20));
  const offset = (page - 1) * limit;

  let countSql = "SELECT COUNT(*) AS total FROM pay_orders";
  let dataSql = "SELECT * FROM pay_orders";
  const params: unknown[] = [];

  if (options.status && options.status !== "all") {
    countSql += " WHERE status = ?";
    dataSql += " WHERE status = ?";
    params.push(options.status);
  }

  dataSql += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
  const dataParams = [...params, limit, offset];

  const countRow = await db.prepare(countSql).bind(...params).first<{ total: number }>();
  const total = Number(countRow?.total ?? 0);
  const rows = await db.prepare(dataSql).bind(...dataParams).all<DbPayOrderRow>();

  const orders: PayOrder[] = (rows.results ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    username: row.username,
    plan: row.plan as PayPlan,
    basePriceCents: Number(row.base_price_cents) || 0,
    payAmount: row.pay_amount,
    status: row.status as PayOrderStatus,
    qrCodeUrl: row.qr_code_url,
    notifyPayload: row.notify_payload,
    createdAt: Number(row.created_at),
    expiresAt: Number(row.expires_at),
    paidAt: row.paid_at ? Number(row.paid_at) : null,
  }));

  return {
    orders,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
  };
}
