import { requireUser } from "@/lib/session";
import { exportAccount } from "@/services/account";
import { countUse } from "@/services/limits";

/** A download of everything stored about the signed-in user. */
export async function GET() {
  const user = await requireUser();
  const { allowed, retryAfter } = await countUse("export", user.id);
  if (!allowed)
    return new Response("You have downloaded your data several times already. Try again in an hour.", {
      status: 429,
      headers: { "Retry-After": String(retryAfter) },
    });
  return new Response(JSON.stringify(await exportAccount(user.id), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="drillstack-data.json"',
      "Cache-Control": "private, no-store",
    },
  });
}
