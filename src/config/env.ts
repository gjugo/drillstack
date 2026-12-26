import { z } from "zod";

import { isPrivateHost } from "@/lib/private-host";

/** An empty line in .env.local means "not set". */
const optional = z.string().optional().transform((value) => value?.trim() || undefined);

const schema = z
  .object({
    DATABASE_URL: z.url(),
    BETTER_AUTH_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    ADMIN_EMAIL: z.email("set ADMIN_EMAIL in .env.local"),
    /** Whether anyone may create an account. People who have one can always sign in. */
    REGISTRATION: z.enum(["closed", "open"]).default("closed"),
    /** Whether visitors may use the app without an account, with one of everything a day. */
    GUESTS: z.enum(["closed", "open"]).default("closed"),
    /** Both together check that a person asks for a guest account or a sign-in link. */
    TURNSTILE_SITE_KEY: optional,
    TURNSTILE_SECRET_KEY: optional,
    /** Who runs the app, as shown on the privacy page and in the terms: a name and an address to write to. */
    PRIVACY_CONTACT: optional,
    /** Whether readers see new content at once, or after the admin has released it. */
    NEW_CONTENT: z.enum(["live", "draft"]).default("live"),
    /** Without it, sign-in links are printed in the terminal. */
    RESEND_API_KEY: optional,
    EMAIL_FROM: optional.transform((value) => value ?? "Drillstack <onboarding@resend.dev>"),
    /** Both together switch on "Continue with Google". */
    GOOGLE_CLIENT_ID: optional,
    GOOGLE_CLIENT_SECRET: optional,
  })
  .superRefine((values, ctx) => {
    const url = new URL(values.BETTER_AUTH_URL);
    const fail = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (!isPrivateHost(url.hostname)) {
      if (url.protocol !== "https:") fail("BETTER_AUTH_URL", "a public address needs https");
      // Printed links would end up in real logs.
      if (!values.RESEND_API_KEY) fail("RESEND_API_KEY", "needed to send sign-in links from a public address");
      if (values.GUESTS === "open") {
        if (!values.TURNSTILE_SECRET_KEY) fail("TURNSTILE_SECRET_KEY", "needed before guests may use a public address");
        if (!values.PRIVACY_CONTACT) fail("PRIVACY_CONTACT", "needed before guests may use a public address");
      }
    }
    if (!values.GOOGLE_CLIENT_ID !== !values.GOOGLE_CLIENT_SECRET)
      fail("GOOGLE_CLIENT_ID", "set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET together");
    if (!values.TURNSTILE_SITE_KEY !== !values.TURNSTILE_SECRET_KEY)
      fail("TURNSTILE_SITE_KEY", "set TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY together");
  })
  .transform(({ RESEND_API_KEY: apiKey, EMAIL_FROM: from, GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret, TURNSTILE_SITE_KEY: siteKey, TURNSTILE_SECRET_KEY: secretKey, ...values }) => ({
    ...values,
    turnstile: siteKey && secretKey ? { siteKey, secretKey } : undefined,
    mail: apiKey ? { apiKey, from } : undefined,
    google: clientId && clientSecret ? { clientId, clientSecret } : undefined,
  }));

export function readEnv(source: Record<string, string | undefined>) {
  // Every branch has its own preview address, which only Vercel knows.
  const preview = source.VERCEL_ENV === "preview" && source.VERCEL_BRANCH_URL;
  const result = schema.safeParse(preview ? { ...source, BETTER_AUTH_URL: `https://${preview}` } : source);
  if (!result.success) throw new Error(`Environment: ${z.prettifyError(result.error)}`);
  return result.data;
}

let cached: ReturnType<typeof readEnv> | undefined;

/** Read on first use, not on import, so that `next build` needs no secrets. */
export const env = () => (cached ??= readEnv(process.env));
