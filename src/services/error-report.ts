import { env } from "@/config/env";
import { getDb, type Database } from "@/db/client";

import { countUse, forgetUse } from "./limits";
import { mailer, type Mail } from "./mail";

export type Failure = { error: unknown; method: string; /** the pattern, without values */ route: string };

/**
 * Tells the admin about an error, once an hour for the same one. The message
 * stays in the log of the server: it may hold values from a query.
 */
export async function reportError(
  { error, method, route }: Failure,
  { db = getDb(), send = mailer(), to = env().ADMIN_EMAIL }: { db?: Database; send?: ((mail: Mail) => Promise<void>) | null; to?: string } = {},
) {
  if (!send) return;
  const name = error instanceof Error ? error.name : "Unknown error";
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : "none";
  const place = `${method} ${route}`;
  const sameError = `${place} ${name}`;
  // In this order: an error that repeats does not use up the mails of the day.
  if (!(await countUse("sameError", sameError, db)).allowed) return;
  if (!(await countUse("errorMail", "all", db)).allowed) return;
  const mail = {
    to,
    subject: `Error in ${place}`,
    text: [`What: ${name}`, `Where: ${place}`, `Digest: ${digest}`, `When: ${new Date().toISOString()}`, "", "The log of the server has the details."].join("\n"),
  };
  try {
    await send(mail);
  } catch (failure) {
    // The admin has heard nothing yet, so the next one may try again. The limit of the day still holds.
    await forgetUse("sameError", sameError, db);
    throw failure;
  }
}
