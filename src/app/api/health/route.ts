import { connection } from "next/server";

import { isHealthy } from "@/services/health";

/** For the check from outside (`.github/workflows/uptime.yml`). */
export async function GET() {
  await connection();
  const ok = await isHealthy();
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
