import { getAiRuntimeProfile } from "../../../lib/server/ai-config";

export const runtime = "edge";

export async function GET() {
  const profiles = await Promise.all([
    getAiRuntimeProfile("primary"),
    getAiRuntimeProfile("backup"),
  ]);
  return Response.json(
    {
      profiles: profiles
        .filter((profile) => profile.configured)
        .map(({ slot, displayName, model }) => ({ slot, displayName, model })),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
