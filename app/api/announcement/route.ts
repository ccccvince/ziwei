import { getAnnouncement } from "../../../lib/server/announcement";

export const runtime = "edge";

export async function GET() {
  return Response.json(
    { announcement: await getAnnouncement() },
    { headers: { "cache-control": "no-store" } },
  );
}
