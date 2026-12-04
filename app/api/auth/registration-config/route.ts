import { getRegistrationSettings } from "../../../../lib/server/registration";

export const runtime = "edge";

export async function GET() {
  const settings = await getRegistrationSettings();
  return Response.json({
    inviteRequired: settings.inviteRequired,
    emailVerificationEnabled: settings.emailVerificationEnabled,
    emailAvailable: settings.resendConfigured,
  }, { headers: { "cache-control": "no-store" } });
}
