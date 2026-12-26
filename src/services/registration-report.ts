import { env } from "@/config/env";
import { limits } from "@/config/limits";
import { site } from "@/config/site";
import { getDb, type Database } from "@/db/client";

import { countUse } from "./limits";
import { mailer, type Mail } from "./mail";

type Options = { db?: Database; send?: ((mail: Mail) => Promise<void>) | null; to?: string; baseURL?: string };

/**
 * Tells the admin who has registered. Only the address, because it is checked:
 * a name is free text from a stranger.
 */
export async function reportRegistration(
  email: string,
  { db = getDb(), send = mailer(), to = env().ADMIN_EMAIL, baseURL = env().BETTER_AUTH_URL }: Options = {},
) {
  if (!send) return;
  if (!(await countUse("registrationMail", "all", db)).allowed) return;
  await send({
    to,
    subject: `New user in ${site.name}`,
    text: [
      `${email} has registered.`,
      "",
      `All users: ${new URL("/admin/users", baseURL).href}`,
      "",
      `You get at most ${limits.registrationMail.max} of these e-mails a day. The list is always complete.`,
    ].join("\n"),
  });
}
