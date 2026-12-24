import { env } from "@/config/env";
import { getDb, type Database } from "@/db/client";

import { countUse } from "./limits";
import { mailer, type Mail } from "./mail";

export type Failure = { error: unknown; method: string; /** the pattern, without values */ route: string };

/**
 * Tells the admin about an error, once an hour for the same one. The mail has
 * only the first line of the message: the next ones may hold values from a query.
 */
export async function reportError(
  { error, method, route }: Failure,
  { db = getDb(), send = mailer(), to = env().ADMIN_EMAIL }: { db?: Database; send?: ((mail: Mail) => Promise<void>) | null; to?: string } = {},
) {
  if (!send) return;
  const { name, message } = error instanceof Error ? error : new Error(String(error));
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : "none";
  const place = `${method} ${route}`;
  // In this order: an error that repeats does not use up the mails of the day.
  if (!(await countUse("sameError", `${place} ${name}`, db)).allowed) return;
  if (!(await countUse("errorMail", "all", db)).allowed) return;
  await send({
    to,
    subject: `Error in ${place}`,
    text: [`${name}: ${message.split("\n")[0].slice(0, 300)}`, `Where: ${place}`, `Digest: ${digest}`, `When: ${new Date().toISOString()}`, "", "The log of the server has the details."].join("\n"),
  });
}
