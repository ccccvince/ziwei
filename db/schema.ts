import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const aiRateLimits = sqliteTable("ai_rate_limits", {
  bucket: text("bucket").primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: integer("reset_at").notNull(),
});

export const aiResponseCache = sqliteTable("ai_response_cache", {
  cacheKey: text("cache_key").primaryKey(),
  mode: text("mode").notNull(),
  responseText: text("response_text").notNull(),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  hitCount: integer("hit_count").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  lastHitAt: integer("last_hit_at"),
}, (table) => [
  index("ai_response_cache_expires_idx").on(table.expiresAt),
  index("ai_response_cache_created_idx").on(table.createdAt),
]);

export const announcements = sqliteTable("announcements", {
  id: text("id").primaryKey(),
  title: text("title").notNull().default("网站公告"),
  content: text("content").notNull().default(""),
  enabled: integer("enabled").notNull().default(0),
  updatedAt: integer("updated_at").notNull(),
});

export const feedbackThreads = sqliteTable("feedback_threads", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  subject: text("subject").notNull(),
  status: text("status").notNull().default("open"),
  userReadAt: integer("user_read_at").notNull().default(0),
  adminReadAt: integer("admin_read_at").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("feedback_threads_user_updated_idx").on(table.userId, table.updatedAt),
  index("feedback_threads_status_updated_idx").on(table.status, table.updatedAt),
]);

export const feedbackMessages = sqliteTable("feedback_messages", {
  id: text("id").primaryKey(),
  threadId: text("thread_id").notNull(),
  sender: text("sender").notNull(),
  content: text("content").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("feedback_messages_thread_created_idx").on(table.threadId, table.createdAt),
]);

export const anonymousUsers = sqliteTable("anonymous_users", {
  id: text("id").primaryKey(),
  accountId: text("account_id"),
  firstSeenAt: integer("first_seen_at").notNull(),
  lastSeenAt: integer("last_seen_at").notNull(),
  visitCount: integer("visit_count").notNull().default(0),
  aiQuestionCount: integer("ai_question_count").notNull().default(0),
}, (table) => [index("anonymous_users_last_seen_idx").on(table.lastSeenAt)]);

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull(),
  usernameNormalized: text("username_normalized").notNull(),
  email: text("email"),
  emailNormalized: text("email_normalized"),
  emailVerifiedAt: integer("email_verified_at"),
  passwordHash: text("password_hash").notNull(),
  passwordSalt: text("password_salt").notNull(),
  passwordIterations: integer("password_iterations").notNull(),
  status: text("status").notNull().default("active"),
  vip: integer("vip").notNull().default(0),
  vipExpiresAt: integer("vip_expires_at"),
  createdAt: integer("created_at").notNull(),
  lastLoginAt: integer("last_login_at"),
  lastSeenAt: integer("last_seen_at").notNull(),
  loginCount: integer("login_count").notNull().default(0),
}, (table) => [
  uniqueIndex("users_username_normalized_uidx").on(table.usernameNormalized),
  uniqueIndex("users_email_normalized_uidx").on(table.emailNormalized),
  index("users_last_seen_idx").on(table.lastSeenAt),
]);

export const emailVerificationCodes = sqliteTable("email_verification_codes", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  codeHash: text("code_hash").notNull(),
  purpose: text("purpose").notNull().default("register"),
  expiresAt: integer("expires_at").notNull(),
  attempts: integer("attempts").notNull().default(0),
  usedAt: integer("used_at"),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("email_verification_codes_email_created_idx").on(table.email, table.createdAt),
  index("email_verification_codes_expires_idx").on(table.expiresAt),
]);

export const registrationSettings = sqliteTable("registration_settings", {
  id: text("id").primaryKey(),
  inviteRequired: integer("invite_required").notNull().default(1),
  emailVerificationEnabled: integer("email_verification_enabled").notNull().default(1),
  updatedAt: integer("updated_at").notNull(),
});

export const userSessions = sqliteTable("user_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: text("user_id").notNull(),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  lastSeenAt: integer("last_seen_at").notNull(),
}, (table) => [
  index("user_sessions_user_idx").on(table.userId),
  index("user_sessions_expires_idx").on(table.expiresAt),
]);

export const inviteCodes = sqliteTable("invite_codes", {
  id: text("id").primaryKey(),
  codeHash: text("code_hash").notNull(),
  codeHint: text("code_hint").notNull(),
  label: text("label").notNull(),
  maxUses: integer("max_uses").notNull().default(1),
  useCount: integer("use_count").notNull().default(0),
  expiresAt: integer("expires_at"),
  disabled: integer("disabled").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  lastUsedAt: integer("last_used_at"),
}, (table) => [
  uniqueIndex("invite_codes_hash_uidx").on(table.codeHash),
  index("invite_codes_created_idx").on(table.createdAt),
]);

export const inviteRedemptions = sqliteTable("invite_redemptions", {
  id: text("id").primaryKey(),
  inviteId: text("invite_id").notNull(),
  userId: text("user_id").notNull(),
  redeemedAt: integer("redeemed_at").notNull(),
}, (table) => [
  uniqueIndex("invite_redemptions_user_uidx").on(table.userId),
  index("invite_redemptions_invite_idx").on(table.inviteId),
]);

export const savedCharts = sqliteTable("saved_charts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  label: text("label").notNull(),
  gender: text("gender").notNull(),
  calendar: text("calendar").notNull(),
  payload: text("payload").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [index("saved_charts_user_updated_idx").on(table.userId, table.updatedAt)]);

export const usageEvents = sqliteTable("usage_events", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  eventType: text("event_type").notNull(),
  category: text("category"),
  success: integer("success"),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  tokenEstimated: integer("token_estimated").notNull().default(0),
  aiModel: text("ai_model"),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("usage_events_created_idx").on(table.createdAt),
  index("usage_events_type_created_idx").on(table.eventType, table.createdAt),
  index("usage_events_user_idx").on(table.userId),
]);

export const aiSettings = sqliteTable("ai_settings", {
  id: text("id").primaryKey(),
  displayName: text("display_name"),
  protocol: text("protocol").notNull().default("anthropic"),
  authMode: text("auth_mode").notNull().default("auto"),
  baseUrl: text("base_url").notNull(),
  model: text("model").notNull(),
  encryptedApiKey: text("encrypted_api_key"),
  updatedAt: integer("updated_at").notNull(),
});

export const aiRouting = sqliteTable("ai_routing", {
  id: text("id").primaryKey(),
  activeSlot: text("active_slot").notNull().default("primary"),
  autoFailover: integer("auto_failover").notNull().default(1),
  updatedAt: integer("updated_at").notNull(),
});

export const vipOrders = sqliteTable("vip_orders", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  orderType: text("order_type").notNull(),
  vipLevel: integer("vip_level").notNull().default(1),
  durationDays: integer("duration_days").notNull(),
  priceCents: integer("price_cents").notNull().default(0),
  note: text("note"),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("vip_orders_user_created_idx").on(table.userId, table.createdAt),
]);

export const paySettings = sqliteTable("pay_settings", {
  id: text("id").primaryKey(),
  enabled: integer("enabled").notNull().default(1),
  secretKey: text("secret_key").notNull(),
  qrCodeUrl: text("qr_code_url").notNull().default("/alipay-qr.png"),
  monthPriceCents: integer("month_price_cents").notNull().default(690),
  lifetimePriceCents: integer("lifetime_price_cents").notNull().default(6600),
  expireMinutes: integer("expire_minutes").notNull().default(5),
  updatedAt: integer("updated_at").notNull(),
});

export const payOrders = sqliteTable("pay_orders", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  username: text("username").notNull(),
  plan: text("plan").notNull(),
  basePriceCents: integer("base_price_cents").notNull(),
  payAmount: text("pay_amount").notNull(),
  status: text("status").notNull().default("pending"),
  qrCodeUrl: text("qr_code_url").notNull(),
  notifyPayload: text("notify_payload"),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  paidAt: integer("paid_at"),
}, (table) => [
  index("pay_orders_status_amount_idx").on(table.status, table.payAmount, table.expiresAt),
  index("pay_orders_user_idx").on(table.userId, table.createdAt),
  index("pay_orders_created_idx").on(table.createdAt),
]);

export const cardSettings = sqliteTable("card_settings", {
  id: text("id").primaryKey(),
  monthBuyUrl: text("month_buy_url").notNull().default(""),
  lifetimeBuyUrl: text("lifetime_buy_url").notNull().default(""),
  customNote: text("custom_note").notNull().default(""),
  updatedAt: integer("updated_at").notNull(),
});

export const vipCards = sqliteTable("vip_cards", {
  id: text("id").primaryKey(),
  cardCode: text("card_code").notNull(),
  cardType: text("card_type").notNull(),
  durationDays: integer("duration_days").notNull(),
  vipLevel: integer("vip_level").notNull().default(1),
  status: text("status").notNull().default("unused"),
  usedByUserId: text("used_by_user_id"),
  usedByUsername: text("used_by_username"),
  usedAt: integer("used_at"),
  batchNo: text("batch_no"),
  note: text("note"),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at"),
}, (table) => [
  uniqueIndex("vip_cards_code_uidx").on(table.cardCode),
  index("vip_cards_status_type_idx").on(table.status, table.cardType),
  index("vip_cards_batch_idx").on(table.batchNo),
  index("vip_cards_created_idx").on(table.createdAt),
]);



