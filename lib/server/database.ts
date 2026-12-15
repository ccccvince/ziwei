import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

type PreparedStatement = {
  bind(...values: unknown[]): PreparedStatement;
  run(): Promise<unknown>;
  all<T>(): Promise<{ results?: T[] }>;
  first<T>(): Promise<T | null>;
};

export type Database = {
  prepare(query: string): PreparedStatement;
  batch(statements: PreparedStatement[]): Promise<unknown>;
};

class SqliteStatement implements PreparedStatement {
  constructor(
    private readonly database: DatabaseSync,
    private readonly query: string,
    private readonly values: unknown[] = [],
  ) {}

  bind(...values: unknown[]) {
    return new SqliteStatement(this.database, this.query, values);
  }

  async run() {
    this.database.prepare(this.query).run(...this.values);
    return { success: true };
  }

  async all<T>() {
    return { results: this.database.prepare(this.query).all(...this.values) as T[] };
  }

  async first<T>() {
    return (this.database.prepare(this.query).get(...this.values) as T | undefined) ?? null;
  }
}

class SqliteDatabase implements Database {
  constructor(private readonly database: DatabaseSync) {}

  prepare(query: string) {
    return new SqliteStatement(this.database, query);
  }

  async batch(statements: PreparedStatement[]) {
    this.database.exec("BEGIN");
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      this.database.exec("COMMIT");
      return results;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }
}

let initialization: Promise<unknown> | null = null;
let localDatabase: Database | null = null;

function getLocalDatabase() {
  if (localDatabase) return localDatabase;

  const databasePath = process.env.SQLITE_PATH || "/data/ziwei.db";
  mkdirSync(dirname(databasePath), { recursive: true });
  const database = new DatabaseSync(databasePath);
  database.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  localDatabase = new SqliteDatabase(database);
  return localDatabase;
}

export async function getDatabase() {
  let db: Database;
  try {
    const { env } = await import("cloudflare:workers");
    db = env.DB as unknown as Database;
  } catch {
    db = getLocalDatabase();
  }
  if (!db) db = getLocalDatabase();

  if (!initialization) {
    initialization = db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY NOT NULL, username TEXT NOT NULL, username_normalized TEXT NOT NULL, email TEXT, email_normalized TEXT, email_verified_at INTEGER, password_hash TEXT NOT NULL, password_salt TEXT NOT NULL, password_iterations INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'active', vip INTEGER NOT NULL DEFAULT 0, vip_expires_at INTEGER, created_at INTEGER NOT NULL, last_login_at INTEGER, last_seen_at INTEGER NOT NULL, login_count INTEGER NOT NULL DEFAULT 0)"),
      db.prepare("CREATE TABLE IF NOT EXISTS user_sessions (token_hash TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, last_seen_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS email_verification_codes (id TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL, code_hash TEXT NOT NULL, purpose TEXT NOT NULL DEFAULT 'register', expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, used_at INTEGER, created_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS registration_settings (id TEXT PRIMARY KEY NOT NULL, invite_required INTEGER NOT NULL DEFAULT 1, email_verification_enabled INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS invite_codes (id TEXT PRIMARY KEY NOT NULL, code_hash TEXT NOT NULL, code_hint TEXT NOT NULL, label TEXT NOT NULL, max_uses INTEGER NOT NULL DEFAULT 1, use_count INTEGER NOT NULL DEFAULT 0, expires_at INTEGER, disabled INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, last_used_at INTEGER)"),
      db.prepare("CREATE TABLE IF NOT EXISTS invite_redemptions (id TEXT PRIMARY KEY NOT NULL, invite_id TEXT NOT NULL, user_id TEXT NOT NULL, redeemed_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS anonymous_users (id TEXT PRIMARY KEY NOT NULL, account_id TEXT, masked_ip TEXT, device_label TEXT, first_seen_at INTEGER NOT NULL, last_seen_at INTEGER NOT NULL, visit_count INTEGER NOT NULL DEFAULT 0, ai_question_count INTEGER NOT NULL DEFAULT 0)"),
      db.prepare("CREATE TABLE IF NOT EXISTS saved_charts (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, label TEXT NOT NULL, gender TEXT NOT NULL, calendar TEXT NOT NULL, payload TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS usage_events (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, event_type TEXT NOT NULL, category TEXT, success INTEGER, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0, token_estimated INTEGER NOT NULL DEFAULT 0, cache_hit INTEGER NOT NULL DEFAULT 0, ai_model TEXT, created_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS ai_settings (id TEXT PRIMARY KEY NOT NULL, display_name TEXT, protocol TEXT NOT NULL DEFAULT 'anthropic', auth_mode TEXT NOT NULL DEFAULT 'auto', base_url TEXT NOT NULL, model TEXT NOT NULL, encrypted_api_key TEXT, updated_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS ai_model_pricing (model TEXT PRIMARY KEY NOT NULL, input_usd_per_1m REAL NOT NULL, output_usd_per_1m REAL NOT NULL, updated_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS ai_routing (id TEXT PRIMARY KEY NOT NULL, active_slot TEXT NOT NULL DEFAULT 'primary', auto_failover INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS ai_rate_limits (bucket TEXT PRIMARY KEY NOT NULL, count INTEGER NOT NULL DEFAULT 0, reset_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS ai_response_cache (cache_key TEXT PRIMARY KEY NOT NULL, mode TEXT NOT NULL, response_text TEXT NOT NULL, model TEXT NOT NULL, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0, hit_count INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, last_hit_at INTEGER)"),
      db.prepare("CREATE TABLE IF NOT EXISTS announcements (id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL DEFAULT '网站公告', content TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS feedback_threads (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, subject TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', user_read_at INTEGER NOT NULL DEFAULT 0, admin_read_at INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS feedback_messages (id TEXT PRIMARY KEY NOT NULL, thread_id TEXT NOT NULL, sender TEXT NOT NULL, content TEXT NOT NULL, created_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS chat_threads (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, chart_type TEXT NOT NULL, title TEXT NOT NULL, message_count INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS chat_messages (id TEXT PRIMARY KEY NOT NULL, thread_id TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL, mode TEXT, cache_hit INTEGER NOT NULL DEFAULT 0, sequence INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS chart_shares (token TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, chart_type TEXT NOT NULL, label TEXT NOT NULL, payload TEXT NOT NULL, view_count INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS vip_orders (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, order_type TEXT NOT NULL, vip_level INTEGER NOT NULL DEFAULT 1, duration_days INTEGER NOT NULL, price_cents INTEGER NOT NULL DEFAULT 0, note TEXT, created_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS user_referrals (id TEXT PRIMARY KEY NOT NULL, referrer_id TEXT NOT NULL, referee_id TEXT NOT NULL, reward_days INTEGER NOT NULL DEFAULT 3, created_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS pay_settings (id TEXT PRIMARY KEY NOT NULL, enabled INTEGER NOT NULL DEFAULT 1, secret_key TEXT NOT NULL, qr_code_url TEXT NOT NULL DEFAULT '/alipay-qr.png', month_price_cents INTEGER NOT NULL DEFAULT 690, lifetime_price_cents INTEGER NOT NULL DEFAULT 6600, expire_minutes INTEGER NOT NULL DEFAULT 5, updated_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS pay_orders (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, username TEXT NOT NULL, plan TEXT NOT NULL, base_price_cents INTEGER NOT NULL, pay_amount TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', qr_code_url TEXT NOT NULL, notify_payload TEXT, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, paid_at INTEGER)"),
      db.prepare("CREATE TABLE IF NOT EXISTS card_settings (id TEXT PRIMARY KEY NOT NULL, month_buy_url TEXT NOT NULL DEFAULT '', lifetime_buy_url TEXT NOT NULL DEFAULT '', custom_note TEXT NOT NULL DEFAULT '', updated_at INTEGER NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS vip_cards (id TEXT PRIMARY KEY NOT NULL, card_code TEXT NOT NULL, card_type TEXT NOT NULL, duration_days INTEGER NOT NULL, vip_level INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'unused', used_by_user_id TEXT, used_by_username TEXT, used_at INTEGER, batch_no TEXT, note TEXT, created_at INTEGER NOT NULL, expires_at INTEGER)"),
      db.prepare("CREATE TABLE IF NOT EXISTS timeline_notes (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, event_date TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'life', chart_id TEXT, chart_label TEXT, source_message_id TEXT, title TEXT NOT NULL, prediction TEXT NOT NULL DEFAULT '', reality TEXT NOT NULL DEFAULT '', verdict TEXT NOT NULL DEFAULT 'watching', mood TEXT NOT NULL DEFAULT 'calm', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)"),
      db.prepare("CREATE INDEX IF NOT EXISTS anonymous_users_last_seen_idx ON anonymous_users (last_seen_at)"),
      db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS users_username_normalized_uidx ON users (username_normalized)"),
      db.prepare("CREATE INDEX IF NOT EXISTS users_last_seen_idx ON users (last_seen_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS user_sessions_user_idx ON user_sessions (user_id)"),
      db.prepare("CREATE INDEX IF NOT EXISTS user_sessions_expires_idx ON user_sessions (expires_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS email_verification_codes_email_created_idx ON email_verification_codes (email, created_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS email_verification_codes_expires_idx ON email_verification_codes (expires_at)"),
      db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS invite_codes_hash_uidx ON invite_codes (code_hash)"),
      db.prepare("CREATE INDEX IF NOT EXISTS invite_codes_created_idx ON invite_codes (created_at)"),
      db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS invite_redemptions_user_uidx ON invite_redemptions (user_id)"),
      db.prepare("CREATE INDEX IF NOT EXISTS invite_redemptions_invite_idx ON invite_redemptions (invite_id)"),
      db.prepare("CREATE INDEX IF NOT EXISTS saved_charts_user_updated_idx ON saved_charts (user_id, updated_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS usage_events_created_idx ON usage_events (created_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS usage_events_type_created_idx ON usage_events (event_type, created_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS usage_events_user_idx ON usage_events (user_id)"),
      db.prepare("CREATE INDEX IF NOT EXISTS ai_response_cache_expires_idx ON ai_response_cache (expires_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS ai_response_cache_created_idx ON ai_response_cache (created_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS feedback_threads_user_updated_idx ON feedback_threads (user_id, updated_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS feedback_threads_status_updated_idx ON feedback_threads (status, updated_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS feedback_messages_thread_created_idx ON feedback_messages (thread_id, created_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS chat_threads_user_updated_idx ON chat_threads (user_id, updated_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS chat_threads_user_type_updated_idx ON chat_threads (user_id, chart_type, updated_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS chat_messages_thread_created_idx ON chat_messages (thread_id, created_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS chart_shares_user_created_idx ON chart_shares (user_id, created_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS chart_shares_expires_idx ON chart_shares (expires_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS vip_orders_user_created_idx ON vip_orders (user_id, created_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS user_referrals_referrer_idx ON user_referrals (referrer_id)"),
      db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS user_referrals_referee_uidx ON user_referrals (referee_id)"),
      db.prepare("CREATE INDEX IF NOT EXISTS pay_orders_status_amount_idx ON pay_orders (status, pay_amount, expires_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS pay_orders_user_idx ON pay_orders (user_id, created_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS pay_orders_created_idx ON pay_orders (created_at)"),
      db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS vip_cards_code_uidx ON vip_cards (card_code)"),
      db.prepare("CREATE INDEX IF NOT EXISTS vip_cards_status_type_idx ON vip_cards (status, card_type)"),
      db.prepare("CREATE INDEX IF NOT EXISTS vip_cards_batch_idx ON vip_cards (batch_no)"),
      db.prepare("CREATE INDEX IF NOT EXISTS vip_cards_created_idx ON vip_cards (created_at)"),
      db.prepare("CREATE INDEX IF NOT EXISTS timeline_notes_user_date_idx ON timeline_notes (user_id, event_date DESC, created_at DESC)"),
    ]).then(async () => {
      for (const query of [
        "ALTER TABLE users ADD COLUMN email TEXT",
        "ALTER TABLE users ADD COLUMN email_normalized TEXT",
        "ALTER TABLE users ADD COLUMN email_verified_at INTEGER",
        "ALTER TABLE users ADD COLUMN vip INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE users ADD COLUMN vip_expires_at INTEGER",
        "ALTER TABLE users ADD COLUMN referral_code TEXT",
      ]) {
        try {
          await db.prepare(query).run();
        } catch {
          // The column already exists.
        }
      }
      try {
        await db.prepare("ALTER TABLE chat_messages ADD COLUMN sequence INTEGER NOT NULL DEFAULT 0").run();
      } catch {
        // The column already exists.
      }
      try {
        await db.prepare("ALTER TABLE timeline_notes ADD COLUMN source_message_id TEXT").run();
      } catch {
        // The column already exists.
      }
      await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS users_email_normalized_uidx ON users (email_normalized)").run();
      await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS users_referral_code_uidx ON users (referral_code)").run();
      await db.prepare(
        "INSERT INTO registration_settings (id, invite_required, email_verification_enabled, updated_at) VALUES ('default', 0, 1, 0) ON CONFLICT(id) DO NOTHING",
      ).run();
      await db.prepare(
        "INSERT INTO announcements (id, title, content, enabled, updated_at) VALUES ('default', '网站公告', '', 0, 0) ON CONFLICT(id) DO NOTHING",
      ).run();
      try {
        await db.prepare("ALTER TABLE anonymous_users ADD COLUMN account_id TEXT").run();
      } catch {
        // The column already exists.
      }
      for (const query of [
        "ALTER TABLE anonymous_users ADD COLUMN masked_ip TEXT",
        "ALTER TABLE anonymous_users ADD COLUMN device_label TEXT",
      ]) {
        try {
          await db.prepare(query).run();
        } catch {
          // The column already exists.
        }
      }
      // Existing deployments created before protocol switching need a safe, idempotent upgrade.
      try {
        await db.prepare("ALTER TABLE ai_settings ADD COLUMN protocol TEXT NOT NULL DEFAULT 'anthropic'").run();
      } catch {
        // The column already exists.
      }
      try {
        await db.prepare("ALTER TABLE ai_settings ADD COLUMN auth_mode TEXT NOT NULL DEFAULT 'auto'").run();
      } catch {
        // The column already exists.
      }
      try {
        await db.prepare("ALTER TABLE ai_settings ADD COLUMN display_name TEXT").run();
      } catch {
        // The column already exists.
      }
      for (const query of [
        "ALTER TABLE usage_events ADD COLUMN input_tokens INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE usage_events ADD COLUMN output_tokens INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE usage_events ADD COLUMN token_estimated INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE usage_events ADD COLUMN cache_hit INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE usage_events ADD COLUMN ai_model TEXT",
      ]) {
        try {
          await db.prepare(query).run();
        } catch {
          // The column already exists.
        }
      }
    }).catch((error) => {
      initialization = null;
      throw error;
    });
  }

  await initialization;
  return db;
}
