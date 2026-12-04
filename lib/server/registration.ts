import { getDatabase } from "./database";

const SETTINGS_ID = "default";

export type RegistrationSettings = {
  inviteRequired: boolean;
  emailVerificationEnabled: boolean;
  resendConfigured: boolean;
  fromAddress: string;
};

export function resendFromAddress() {
  return process.env.RESEND_FROM?.trim() || "知微 <verify@mail.chanderaskhar.xyz>";
}

export function resendIsConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export async function getRegistrationSettings(): Promise<RegistrationSettings> {
  const db = await getDatabase();
  const row = await db.prepare(
    "SELECT invite_required AS inviteRequired, email_verification_enabled AS emailVerificationEnabled FROM registration_settings WHERE id = ?",
  ).bind(SETTINGS_ID).first<{ inviteRequired: number; emailVerificationEnabled: number }>();
  return {
    inviteRequired: row ? Boolean(row.inviteRequired) : false,
    emailVerificationEnabled: row ? Boolean(row.emailVerificationEnabled) : resendIsConfigured(),
    resendConfigured: resendIsConfigured(),
    fromAddress: resendFromAddress(),
  };
}

export async function saveRegistrationSettings(inviteRequired: boolean, emailVerificationEnabled: boolean) {
  if (emailVerificationEnabled && !resendIsConfigured()) {
    throw new Error("请先配置 Resend API Key，再开启邮箱验证。");
  }
  const now = Math.floor(Date.now() / 1000);
  const db = await getDatabase();
  await db.prepare(
    `INSERT INTO registration_settings (id, invite_required, email_verification_enabled, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET invite_required = excluded.invite_required,
       email_verification_enabled = excluded.email_verification_enabled,
       updated_at = excluded.updated_at`,
  ).bind(SETTINGS_ID, inviteRequired ? 1 : 0, emailVerificationEnabled ? 1 : 0, now).run();
  return getRegistrationSettings();
}
