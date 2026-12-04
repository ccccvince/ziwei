import { getDatabase } from "./database";
import {
  isAiAuthMode,
  isAiProtocol,
  type AiAuthMode,
  type AiProviderConfig,
  type AiProtocol,
} from "./ai-provider";

export type { AiAuthMode, AiProtocol } from "./ai-provider";

export const AI_PROFILE_SLOTS = ["primary", "backup", "deep"] as const;
export type AiProfileSlot = typeof AI_PROFILE_SLOTS[number];

export const AI_ROUTING_SLOTS = ["primary", "backup"] as const;
export type AiRoutingSlot = typeof AI_ROUTING_SLOTS[number];

export function isAiProfileSlot(value: unknown): value is AiProfileSlot {
  return typeof value === "string" && AI_PROFILE_SLOTS.includes(value as AiProfileSlot);
}

export function isAiRoutingSlot(value: unknown): value is AiRoutingSlot {
  return typeof value === "string" && AI_ROUTING_SLOTS.includes(value as AiRoutingSlot);
}

const DEFAULT_BASE_URL = "https://api.deepseek.com/anthropic";
const DEFAULT_MODEL = "deepseek-v4-flash";
type StoredConfig = {
  displayName: string | null;
  protocol: AiProtocol;
  authMode: AiAuthMode;
  baseUrl: string;
  model: string;
  encryptedApiKey: string | null;
  updatedAt: number;
};

type StoredRouting = {
  activeSlot: AiRoutingSlot;
  autoFailover: number;
  updatedAt: number;
};

export type AiRuntimeProfile = AiProviderConfig & {
  slot: AiProfileSlot;
  displayName: string;
  configured: boolean;
  source: "database" | "environment" | "default";
  keySource: "database" | "environment" | "none";
  updatedAt: string | null;
};

function defaultProfileName(slot: AiProfileSlot) {
  return slot === "primary" ? "主接口" : slot === "backup" ? "备用接口" : "深度解读";
}

function base64(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function bytesFromBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function encryptionKey() {
  const secret = process.env.AI_CONFIG_SECRET || `${process.env.ADMIN_TOKEN || ""}:${process.env.RATE_LIMIT_SALT || ""}`;
  if (secret.length < 24) throw new Error("AI_CONFIG_SECRET 尚未配置");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function encrypt(value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await encryptionKey(),
    new TextEncoder().encode(value),
  );
  return `v1.${base64(iv)}.${base64(new Uint8Array(encrypted))}`;
}

async function decrypt(value: string) {
  const [version, iv, encrypted] = value.split(".");
  if (version !== "v1" || !iv || !encrypted) throw new Error("AI 密钥格式无效");
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytesFromBase64(iv) },
    await encryptionKey(),
    bytesFromBase64(encrypted),
  );
  return new TextDecoder().decode(decrypted);
}

function validatedBaseUrl(value: string) {
  const normalized = value.trim().replace(/\/$/, "");
  const url = new URL(normalized);
  if (url.protocol !== "https:") throw new Error("AI 接口必须使用 HTTPS");
  if (url.username || url.password) throw new Error("接口地址中不能包含账号或密钥");
  return normalized;
}

function validatedModel(value: string) {
  const model = value.trim();
  if (!/^[a-zA-Z0-9._:/-]{2,120}$/.test(model)) throw new Error("模型名称格式不正确");
  return model;
}

async function storedConfig(slot: AiProfileSlot) {
  try {
    const db = await getDatabase();
    return await db.prepare(
      `SELECT display_name AS displayName, protocol, auth_mode AS authMode, base_url AS baseUrl, model, encrypted_api_key AS encryptedApiKey, updated_at AS updatedAt
       FROM ai_settings WHERE id = ?`,
    ).bind(slot).first<StoredConfig>();
  } catch {
    return null;
  }
}

async function storedRouting() {
  try {
    const db = await getDatabase();
    return await db.prepare(
      `SELECT active_slot AS activeSlot, auto_failover AS autoFailover, updated_at AS updatedAt
       FROM ai_routing WHERE id = 'default'`,
    ).first<StoredRouting>();
  } catch {
    return null;
  }
}

function environmentConfig(slot: AiProfileSlot) {
  if (slot === "deep") {
    return {
      apiKey: process.env.AI_DEEP_API_KEY || "",
      protocol: isAiProtocol(process.env.AI_DEEP_PROTOCOL) ? process.env.AI_DEEP_PROTOCOL : "openai-responses" as AiProtocol,
      authMode: isAiAuthMode(process.env.AI_DEEP_AUTH_MODE) ? process.env.AI_DEEP_AUTH_MODE : "auto" as AiAuthMode,
      baseUrl: (process.env.AI_DEEP_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
      model: process.env.AI_DEEP_MODEL || "gpt-5.6-terra",
      hasEnvironmentOverride: Boolean(process.env.AI_DEEP_API_KEY || process.env.AI_DEEP_BASE_URL || process.env.AI_DEEP_MODEL),
    };
  }

  if (slot === "backup") {
    return {
      apiKey: process.env.AI_BACKUP_API_KEY || "",
      protocol: isAiProtocol(process.env.AI_BACKUP_PROTOCOL) ? process.env.AI_BACKUP_PROTOCOL : "openai" as AiProtocol,
      authMode: isAiAuthMode(process.env.AI_BACKUP_AUTH_MODE) ? process.env.AI_BACKUP_AUTH_MODE : "auto" as AiAuthMode,
      baseUrl: (process.env.AI_BACKUP_BASE_URL || "https://api.deepseek.com/v1").replace(/\/$/, ""),
      model: process.env.AI_BACKUP_MODEL || "deepseek-chat",
      hasEnvironmentOverride: Boolean(process.env.AI_BACKUP_API_KEY || process.env.AI_BACKUP_BASE_URL || process.env.AI_BACKUP_MODEL),
    };
  }

  return {
    apiKey: process.env.AI_API_KEY || process.env.DEEPSEEK_API_KEY || "",
    protocol: isAiProtocol(process.env.AI_PROTOCOL) ? process.env.AI_PROTOCOL : "anthropic" as AiProtocol,
    authMode: isAiAuthMode(process.env.AI_AUTH_MODE) ? process.env.AI_AUTH_MODE : "auto" as AiAuthMode,
    baseUrl: (process.env.AI_BASE_URL || process.env.DEEPSEEK_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, ""),
    model: process.env.AI_MODEL || process.env.DEEPSEEK_MODEL || DEFAULT_MODEL,
    hasEnvironmentOverride: true,
  };
}

export async function getAiRuntimeProfile(slot: AiProfileSlot): Promise<AiRuntimeProfile> {
  const stored = await storedConfig(slot);
  const environment = environmentConfig(slot);
  let apiKey = environment.apiKey;
  let keySource: AiRuntimeProfile["keySource"] = apiKey ? "environment" : "none";
  if (stored?.encryptedApiKey) {
    try {
      apiKey = await decrypt(stored.encryptedApiKey);
      keySource = "database";
    } catch {
      // Fall back to the deployment secret if the stored key cannot be decrypted.
    }
  }
  const protocol = isAiProtocol(stored?.protocol) ? stored.protocol : environment.protocol;
  const authMode = isAiAuthMode(stored?.authMode) ? stored.authMode : environment.authMode;
  return {
    slot,
    displayName: stored?.displayName?.trim() || defaultProfileName(slot),
    apiKey,
    protocol,
    authMode,
    baseUrl: (stored?.baseUrl || environment.baseUrl).replace(/\/$/, ""),
    model: stored?.model || environment.model,
    configured: Boolean(apiKey || authMode === "none"),
    source: stored ? "database" : environment.hasEnvironmentOverride ? "environment" : "default",
    keySource,
    updatedAt: stored?.updatedAt ? new Date(Number(stored.updatedAt) * 1000).toISOString() : null,
  };
}

export async function getAiRouting() {
  const stored = await storedRouting();
  const environmentSlot = isAiRoutingSlot(process.env.AI_ACTIVE_SLOT) ? process.env.AI_ACTIVE_SLOT : "primary";
  const environmentFailover = process.env.AI_AUTO_FAILOVER !== "false" && process.env.AI_AUTO_FAILOVER !== "0";
  return {
    activeSlot: isAiRoutingSlot(stored?.activeSlot) ? stored.activeSlot : environmentSlot,
    autoFailover: stored ? Boolean(stored.autoFailover) : environmentFailover,
    updatedAt: stored?.updatedAt ? new Date(Number(stored.updatedAt) * 1000).toISOString() : null,
  };
}

export async function getAiRuntimeConfig(slot?: AiProfileSlot) {
  const selectedSlot = slot ?? (await getAiRouting()).activeSlot;
  return getAiRuntimeProfile(selectedSlot);
}

export async function getAiRuntimeCandidates() {
  const routing = await getAiRouting();
  const fallbackSlot: AiProfileSlot = routing.activeSlot === "primary" ? "backup" : "primary";
  const active = await getAiRuntimeProfile(routing.activeSlot);
  if (!routing.autoFailover) return { routing, profiles: [active] };
  const fallback = await getAiRuntimeProfile(fallbackSlot);
  return { routing, profiles: fallback.configured ? [active, fallback] : [active] };
}

export async function getDeepAiRuntimeCandidates() {
  const standard = await getAiRuntimeCandidates();
  const deep = await getAiRuntimeProfile("deep");
  if (!deep.configured) return { ...standard, dedicatedDeepModel: false };
  return {
    ...standard,
    profiles: [deep, ...standard.profiles],
    dedicatedDeepModel: true,
  };
}

export async function saveAiRuntimeConfig(input: { slot?: AiProfileSlot; displayName?: string; protocol?: AiProtocol; authMode?: AiAuthMode; baseUrl: string; model: string; apiKey?: string }) {
  const db = await getDatabase();
  const slot = isAiProfileSlot(input.slot) ? input.slot : "primary";
  const current = await storedConfig(slot);
  const baseUrl = validatedBaseUrl(input.baseUrl);
  const model = validatedModel(input.model);
  const displayName = input.displayName?.trim() || current?.displayName?.trim() || defaultProfileName(slot);
  if (Array.from(displayName).length > 32) throw new Error("AI 显示名称不能超过 32 个字。");
  const protocol: AiProtocol = isAiProtocol(input.protocol) ? input.protocol : "anthropic";
  const authMode: AiAuthMode = isAiAuthMode(input.authMode) ? input.authMode : "auto";
  const nextApiKey = input.apiKey?.trim();
  if (nextApiKey && nextApiKey.length < 8) throw new Error("API Key 长度不正确");
  const encryptedApiKey = nextApiKey ? await encrypt(nextApiKey) : current?.encryptedApiKey ?? null;
  const now = Math.floor(Date.now() / 1000);

  await db.prepare(
    `INSERT INTO ai_settings (id, display_name, protocol, auth_mode, base_url, model, encrypted_api_key, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       display_name = excluded.display_name,
       protocol = excluded.protocol,
       auth_mode = excluded.auth_mode,
       base_url = excluded.base_url,
       model = excluded.model,
       encrypted_api_key = excluded.encrypted_api_key,
       updated_at = excluded.updated_at`,
  ).bind(slot, displayName, protocol, authMode, baseUrl, model, encryptedApiKey, now).run();

  const environment = environmentConfig(slot);

  return {
    slot,
    displayName,
    baseUrl,
    model,
    protocol,
    authMode,
    configured: Boolean(encryptedApiKey || environment.apiKey || authMode === "none"),
    keySource: encryptedApiKey ? "database" : environment.apiKey ? "environment" : "none",
    updatedAt: new Date(now * 1000).toISOString(),
  };
}

export async function saveAiRouting(input: { activeSlot?: AiRoutingSlot; autoFailover?: boolean }) {
  const db = await getDatabase();
  const current = await getAiRouting();
  const activeSlot = isAiRoutingSlot(input.activeSlot) ? input.activeSlot : current.activeSlot;
  const autoFailover = typeof input.autoFailover === "boolean" ? input.autoFailover : current.autoFailover;
  const activeProfile = await getAiRuntimeProfile(activeSlot);
  if (!activeProfile.configured) throw new Error(`${activeSlot === "primary" ? "主接口" : "备用接口"}尚未配置 API Key。`);
  const now = Math.floor(Date.now() / 1000);
  await db.prepare(
    `INSERT INTO ai_routing (id, active_slot, auto_failover, updated_at)
     VALUES ('default', ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       active_slot = excluded.active_slot,
       auto_failover = excluded.auto_failover,
       updated_at = excluded.updated_at`,
  ).bind(activeSlot, autoFailover ? 1 : 0, now).run();
  return { activeSlot, autoFailover, updatedAt: new Date(now * 1000).toISOString() };
}

function profileSummary(config: AiRuntimeProfile) {
  return {
    slot: config.slot,
    displayName: config.displayName,
    configured: config.configured,
    protocol: config.protocol,
    authMode: config.authMode,
    model: config.model,
    baseUrl: config.baseUrl,
    endpoint: config.protocol === "openai"
      ? "OpenAI Chat Completions"
      : config.protocol === "openai-responses"
        ? "OpenAI Responses"
        : "Anthropic Messages",
    source: config.source,
    keySource: config.keySource,
    updatedAt: config.updatedAt,
  };
}

export async function getAiConfigSummary() {
  const [routing, primary, backup, deep] = await Promise.all([
    getAiRouting(),
    getAiRuntimeProfile("primary"),
    getAiRuntimeProfile("backup"),
    getAiRuntimeProfile("deep"),
  ]);
  const profiles = { primary: profileSummary(primary), backup: profileSummary(backup), deep: profileSummary(deep) };
  const config = profiles[routing.activeSlot];
  return {
    ...config,
    activeSlot: routing.activeSlot,
    autoFailover: routing.autoFailover,
    routingUpdatedAt: routing.updatedAt,
    profiles,
  };
}
