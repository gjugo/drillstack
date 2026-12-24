import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getIP, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { jwt, magicLink } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { renderUnicodeCompact } from "uqr";

import { env } from "@/config/env";
import { contentScope, mcpClients, mcpPath } from "@/config/mcp";
import { site } from "@/config/site";
import { getDb, type Database } from "@/db/client";
import * as schema from "@/db/schema";
import { isPrivateHost } from "@/lib/private-host";

import { consume, countUse } from "./limits";

type AuthOptions = {
  baseURL: string;
  secret: string;
  /** The account with this address becomes the admin. */
  adminEmail: string;
  /** Whether other people may register. */
  isOpen?: boolean;
  sendLink: (link: { email: string; url: string }) => void | Promise<void>;
  /** Loads the public description of an MCP client. Tests replace it. */
  fetchClientMetadata?: typeof fetchClientMetadataResource;
};

/**
 * The address that access tokens for the MCP server are made for. OAuth wants
 * https or this computer; `pnpm dev:phone` has neither, so MCP is off there.
 */
export function mcpResource(baseURL: string) {
  const url = new URL(mcpPath, baseURL);
  if (url.protocol === "http:") url.hostname = "localhost";
  return url.href;
}

export function createAuth(db: Database, options: AuthOptions) {
  const adminEmail = options.adminEmail.toLowerCase();
  const isAdmin = (email: string) => email.toLowerCase() === adminEmail;
  /** The admin, everyone who has an account, and with open registration all others. */
  const mayEnter = async (email: string) => {
    const known = await db.$count(schema.user, eq(schema.user.email, email.toLowerCase()));
    return known > 0 || isAdmin(email) || Boolean(options.isOpen);
  };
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
    disabledPaths: ["/token"], // would hand out tokens signed with the key of the MCP tokens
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
            // Whoever has not proved to own the address does not become the admin.
            if (isAdmin(user.email) && user.emailVerified) return { data: { ...user, role: "admin" } };
            if (!options.isOpen)
              throw new APIError("FORBIDDEN", {
                code: "REGISTRATION_CLOSED",
                message: "Registration is closed.",
              });
            return { data: { ...user, role: "user" } };
          },
        },
      },
    },
    // On in development too, and counted in the database: several servers share the numbers.
    rateLimit: {
      enabled: true,
      customStorage: { consume: (key, rule) => consume(db, `auth:${key}`, rule) },
    },
    hooks: {
      // The page asks only admins, but anyone could send its request.
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/oauth2/consent") return;
        const session = await getSessionFromCtx(ctx);
        if (session && session.user.role !== "admin")
          throw new APIError("FORBIDDEN", { message: "Only an admin can allow this." });
      }),
    },
    plugins: [
      magicLink({
        storeToken: "hashed",
        sendMagicLink: async ({ email, url }, ctx) => {
          // Same answer, equally fast, for every address, so nobody can probe
          // for accounts. That is why all are counted and looked up, and why
          // nothing waits for the delivery or its errors.
          // Phase 6: wrap it in after(), or a serverless function may stop early.
          const source = ctx?.request ?? ctx?.headers;
          const network = (source && ctx && getIP(source, ctx.context.options)) ?? "unknown";
          // In this order: a refused network does not use up the mailbox.
          const allowed = (await countUse("network", network, db)).allowed && (await countUse("link", email, db)).allowed;
          if (!allowed) throw new APIError("TOO_MANY_REQUESTS", { message: "Too many links." });
          if (await mayEnter(email)) void deliver({ email, url });
        },
      }),
      jwt({ disableSettingJwtHeader: true }),
      mcp({
        loginPage: "/sign-in",
        consentPage: "/consent",
        resource: mcpResource(options.baseURL),
        scopes: [contentScope, "offline_access"], // nothing about the person
        grantTypes: ["authorization_code", "refresh_token"],
        // Clients come from the list in the configuration, never from users.
        clientPrivileges: () => false,
        resourcePrivileges: () => false,
      }),
      cimd({
        fetchClientMetadataResource: options.fetchClientMetadata ?? fetchClientMetadataResource,
        metadataProfile: "mcp-2026-07-28",
        isMetadataDocumentUrlAllowed: (url) => mcpClients.includes(url),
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
  const { BETTER_AUTH_URL, BETTER_AUTH_SECRET, ADMIN_EMAIL, REGISTRATION } = env();
  // An e-mail service comes with phase 6. Links must never end up in real logs.
  if (!isPrivateHost(new URL(BETTER_AUTH_URL).hostname))
    throw new Error("Sign-in links are printed, so BETTER_AUTH_URL must be on localhost or in a private network.");
  return (auth = createAuth(getDb(), {
    baseURL: BETTER_AUTH_URL,
    secret: BETTER_AUTH_SECRET,
    adminEmail: ADMIN_EMAIL,
    isOpen: REGISTRATION === "open",
    sendLink: printLink,
  }));
}

/** Who asks for access and where the answer goes. Null if the request was changed or is too old. */
export async function readConsentRequest(params: URLSearchParams, auth = getAuth(), db = getDb()) {
  // Only the signed values count; anyone could have added others.
  const signed = new Set(["sig", "ba_param", ...params.getAll("ba_param")]);
  const query = new URLSearchParams([...params].filter(([name]) => signed.has(name)));
  const { secret } = await auth.$context;
  if (!(await verifyOAuthQueryParams(query.toString(), secret))) return null;

  const clientId = query.get("client_id") ?? "";
  const [client] = await db
    .select({ name: schema.oauthClient.name })
    .from(schema.oauthClient)
    .where(eq(schema.oauthClient.clientId, clientId));
  if (!client || !mcpClients.includes(clientId)) return null;
  return {
    query: query.toString(),
    clientName: client.name ?? "this program",
    clientHost: new URL(clientId).host,
    returnHost: new URL(query.get("redirect_uri") ?? "").host,
  };
}
