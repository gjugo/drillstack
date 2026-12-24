import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { renderUnicodeCompact } from "uqr";

import { env } from "@/config/env";
import { site } from "@/config/site";
import { getDb, type Database } from "@/db/client";
import * as schema from "@/db/schema";
import { isPrivateHost } from "@/lib/private-host";

type AuthOptions = {
  baseURL: string;
  secret: string;
  /** The only address that may register for now. */
  adminEmail: string;
  sendLink: (link: { email: string; url: string }) => void | Promise<void>;
};

export function createAuth(db: Database, options: AuthOptions) {
  const adminEmail = options.adminEmail.toLowerCase();
  const isAdmin = (email: string) => email.toLowerCase() === adminEmail;
  const deliver = async (link: { email: string; url: string }) => {
    try {
      await options.sendLink(link);
    } catch {
      // The error itself may contain the link.
      console.error("A sign-in link could not be sent.");
    }
  };

  return betterAuth({
    appName: site.name,
    baseURL: options.baseURL,
    secret: options.secret,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    user: {
      additionalFields: {
        role: {
          type: ["user", "admin"],
          required: true,
          defaultValue: "user",
          input: false,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          // Every way to create an account passes here, not only the link.
          before: async (user) => {
            if (!isAdmin(user.email))
              throw new APIError("FORBIDDEN", {
                code: "REGISTRATION_CLOSED",
                message: "Registration is closed.",
              });
            return { data: { ...user, role: "admin" } };
          },
        },
      },
    },
    plugins: [
      magicLink({
        storeToken: "hashed",
        sendMagicLink: async ({ email, url }) => {
          // Same answer, equally fast, for every address, so nobody can probe
          // for accounts. That is why this neither waits nor fails.
          // Phase 6: wrap it in after(), or a serverless function may stop early.
          if (isAdmin(email)) void deliver({ email, url });
        },
      }),
      nextCookies(), // must stay last
    ],
  });
}

function printLink({ email, url }: { email: string; url: string }) {
  console.log(`\nSign-in link for ${email} (valid for 5 minutes):\n${url}\n`);
  // Nobody wants to type this on a phone (`pnpm dev:phone`).
  if (new URL(url).hostname !== "localhost") console.log(renderUnicodeCompact(url));
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  if (auth) return auth;
  const { BETTER_AUTH_URL, BETTER_AUTH_SECRET, ADMIN_EMAIL } = env();
  // An e-mail service comes with phase 6. Links must never end up in real logs.
  if (!isPrivateHost(new URL(BETTER_AUTH_URL).hostname))
    throw new Error("Sign-in links are printed, so BETTER_AUTH_URL must be on localhost or in a private network.");
  return (auth = createAuth(getDb(), {
    baseURL: BETTER_AUTH_URL,
    secret: BETTER_AUTH_SECRET,
    adminEmail: ADMIN_EMAIL,
    sendLink: printLink,
  }));
}
