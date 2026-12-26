import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getIP, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { anonymous, captcha, jwt, magicLink } from "better-auth/plugins";
import { and, eq, sql } from "drizzle-orm";
import { after } from "next/server.js"; // with the ending, because Playwright loads this file without Next.js
import { renderUnicodeCompact } from "uqr";

import { env } from "@/config/env";
import { contentScope, mcpClients, mcpPath } from "@/config/mcp";
import { site } from "@/config/site";
import { getDb, type Database } from "@/db/client";
import * as schema from "@/db/schema";
import { guestName } from "@/domain/guest-name";

import { deleteLostGuests, keepProgress } from "./guests";
import { deleteExpiredInvitations, isInvited, removeInvitation } from "./invitations";
import { consume, countUse } from "./limits";
import { linkMail, MailError, mailer } from "./mail";
import { reportRegistration } from "./registration-report";

type AuthOptions = {
  baseURL: string;
  secret: string;
  /** The account with this address becomes the admin. */
  adminEmail: string;
  /** Whether other people may register without an invitation. */
  isOpen?: boolean;
  /** Whether visitors may use the app without registering. */
  hasGuests?: boolean;
  /** Asks Cloudflare whether a real person sent the request. */
  turnstileSecret?: string;
  sendLink: (link: { email: string; url: string }) => void | Promise<void>;
  /** Hears about every new account, except guests and the admin. */
  onRegistered?: (email: string) => Promise<void>;
  google?: { clientId: string; clientSecret: string };
  /** The header in which the host puts the real address of the visitor. */
  addressHeader?: string;
  /** Keeps the server alive until the work is done. */
  runInBackground?: (work: Promise<unknown>) => void;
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

type Context = { request?: Request; headers?: Headers; context: { options: Parameters<typeof getIP>[1] } };

const networkOf = ({ request, headers, context }: Context) => {
  const source = request ?? headers;
  return (source && getIP(source, context.options)) ?? "unknown";
};

export function createAuth(db: Database, options: AuthOptions) {
  const adminEmail = options.adminEmail.toLowerCase();
  const isAdmin = (email: string) => email.toLowerCase() === adminEmail;
  const mayRegister = async (email: string) => Boolean(options.isOpen) || isInvited(email, db);
  /** The admin, everyone who has an account, and all who may register. The address of a guest is made up. */
  const mayEnter = async (email: string) => {
    // Both are always asked, so that the time tells nothing.
    const [known, isWelcome] = await Promise.all([
      db.$count(schema.user, and(eq(schema.user.email, email.toLowerCase()), sql`${schema.user.isAnonymous} is not true`)),
      mayRegister(email),
    ]);
    return known > 0 || isWelcome || isAdmin(email);
  };
  const runInBackground = options.runInBackground ?? (() => {});
  /** Nobody waits for the work or its errors. */
  const inBackground = (start: () => void | Promise<void>, failed: string) => {
    const work = async () => {
      try {
        await start();
      } catch (error) {
        // Only errors of our own are known not to contain the link or an address.
        console.error(failed, error instanceof MailError ? error.message : "");
      }
    };
    const running = work();
    try {
      runInBackground(running);
    } catch (error) {
      // It is running all the same. Thrown on, this would end a registration between the account and its session.
      console.error("Work goes on without the server waiting for it.", error instanceof Error ? error.name : "");
    }
  };

  return betterAuth({
    appName: site.name,
    baseURL: options.baseURL,
    secret: options.secret,
    disabledPaths: [
      "/token", // would hand out tokens signed with the key of the MCP tokens
      "/update-user", // the app has no use for it, and guests must not change their name
    ],
    database: drizzleAdapter(db, { provider: "pg", schema }),
    advanced: {
      ...(options.addressHeader && { ipAddress: { ipAddressHeaders: [options.addressHeader] } }),
      ...(options.runInBackground && { backgroundTasks: { handler: options.runInBackground } }),
    },
    socialProviders: options.google && { google: { ...options.google, prompt: "select_account" } },
    account: { updateAccountOnSignIn: false },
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
            // Only the guest plugin can set this, a request cannot.
            if (user.isAnonymous) {
              if (options.hasGuests) return { data: { ...user, role: "user" } };
              throw new APIError("FORBIDDEN", { code: "GUESTS_CLOSED", message: "Guests are not allowed." });
            }
            // Whoever has not proved to own the address does not become the admin.
            if (isAdmin(user.email) && user.emailVerified) return { data: { ...user, role: "admin" } };
            // Google may not have checked it. Such an account would also keep the real owner from becoming the admin.
            // Before the invitation, or the answer would tell a stranger who has one.
            if (!user.emailVerified)
              throw new APIError("FORBIDDEN", {
                code: "EMAIL_NOT_VERIFIED",
                message: "The address is not verified.",
              });
            if (!(await mayRegister(user.email)))
              throw new APIError("FORBIDDEN", {
                code: "REGISTRATION_CLOSED",
                message: "Registration is closed.",
              });
            return { data: { ...user, role: "user" } };
          },
          after: async (user) => {
            if (user.isAnonymous || user.role === "admin") return;
            // The account exists already, so a problem here must not stop it. The error itself would contain the address.
            await removeInvitation(user.email, db).catch(() => console.error("A used invitation could not be deleted. It ends by its date."));
            inBackground(() => options.onRegistered?.(user.email), "The admin could not be told about a new account.");
          },
        },
      },
      account: {
        create: {
          // Google is only asked who somebody is, so its tokens are of no use later.
          before: async (account) => ({ data: { ...account, accessToken: null, refreshToken: null, idToken: null } }),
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
        if (ctx.path === "/sign-in/anonymous" && options.hasGuests) {
          // It would replace the session of somebody with an account.
          if (await getSessionFromCtx(ctx)) throw new APIError("CONFLICT", { message: "Signed in already." });
          if (!(await countUse("guest", networkOf(ctx), db)).allowed)
            throw new APIError("TOO_MANY_REQUESTS", { message: "Too many guests." });
          runInBackground(deleteLostGuests(db).catch((error) => console.error("Old guests could not be deleted.", error)));
        }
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
          const network = ctx ? networkOf(ctx) : "unknown";
          // In this order: a refused network does not use up the mailbox.
          const allowed = (await countUse("network", network, db)).allowed && (await countUse("link", email, db)).allowed;
          if (!allowed) throw new APIError("TOO_MANY_REQUESTS", { message: "Too many links." });
          inBackground(() => deleteExpiredInvitations(db), "Old invitations could not be deleted.");
          if (await mayEnter(email)) inBackground(() => options.sendLink({ email, url }), "A sign-in link could not be sent.");
        },
      }),
      anonymous({
        generateName: () => guestName(),
        onLinkAccount: ({ anonymousUser, newUser }) => keepProgress(anonymousUser.user.id, newUser.user.id, db),
      }),
      ...(options.turnstileSecret
        ? [
            captcha({
              provider: "cloudflare-turnstile",
              secretKey: options.turnstileSecret,
              endpoints: ["/sign-in/anonymous", "/sign-in/magic-link"],
            }),
          ]
        : []),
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
  const { BETTER_AUTH_URL, BETTER_AUTH_SECRET, ADMIN_EMAIL, REGISTRATION, GUESTS, google, turnstile } = env();
  const send = mailer();
  return (auth = createAuth(getDb(), {
    baseURL: BETTER_AUTH_URL,
    secret: BETTER_AUTH_SECRET,
    adminEmail: ADMIN_EMAIL,
    isOpen: REGISTRATION === "open",
    hasGuests: GUESTS === "open",
    turnstileSecret: turnstile?.secretKey,
    // A public address always has an e-mail service, see config/env.ts.
    sendLink: send ? (link) => send(linkMail(link)) : printLink,
    onRegistered: reportRegistration,
    google,
    // Vercel replaces what a visitor sends in this header.
    addressHeader: process.env.VERCEL ? "x-vercel-forwarded-for" : undefined,
    runInBackground: after,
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
