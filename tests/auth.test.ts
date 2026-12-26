import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { Database } from "@/db/client";
import { account, invitation, rateLimit, user, verification } from "@/db/schema";
import { countUse } from "@/services/limits";
import { createAuth } from "@/services/auth";
import { invite, isInvited, removeInvitation } from "@/services/invitations";
import { ensureAdmin } from "@/services/users";

import { createTestDb } from "./db";
import { cookieOf } from "./oauth";

type Options = Parameters<typeof createAuth>[1];

const baseURL = "http://localhost:3000";
let db: Database;
let auth: ReturnType<typeof createAuth>;
let sent: { email: string; url: string }[];

beforeEach(async () => {
  db = await createTestDb();
  sent = [];
  auth = makeAuth((link) => void sent.push(link));
});

const makeAuth = (sendLink: Options["sendLink"], more: Partial<Options> = {}) =>
  createAuth(db, { baseURL, secret: "a-secret-that-is-only-used-in-tests", adminEmail: "Admin@example.com", sendLink, ...more });

const requestLink = (email: string, ip?: string, more: Record<string, string> = {}) =>
  auth.handler(
    new Request(`${baseURL}/api/auth/sign-in/magic-link`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseURL, ...(ip && { "x-forwarded-for": ip }), ...more },
      body: JSON.stringify({ email, callbackURL: "/home" }),
    }),
  );

const open = (url: string) => auth.handler(new Request(url));

test("the admin signs in with a link that works once", async () => {
  expect((await requestLink("admin@example.com")).status).toBe(200);
  expect(sent).toHaveLength(1);

  const response = await open(sent[0].url);
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toBe(`${baseURL}/home`);
  const session = await auth.api.getSession({ headers: new Headers({ cookie: cookieOf(response) }) });
  expect(session?.user).toMatchObject({ email: "admin@example.com", role: "admin", emailVerified: true });

  const again = await open(sent[0].url);
  expect(again.headers.get("location")).toContain("error=INVALID_TOKEN");
  expect(cookieOf(again)).toBe("");
});

test("an account made by the import is the one that signs in", async () => {
  const admin = await ensureAdmin(db, "Admin@example.com");
  await requestLink("admin@example.com");
  const response = await open(sent[0].url);
  const session = await auth.api.getSession({ headers: new Headers({ cookie: cookieOf(response) }) });
  expect(session?.user.id).toBe(admin.id);
  expect(await db.select().from(user)).toHaveLength(1);
});

test("nobody else gets a link, and the answer does not say so", async () => {
  const [admin, stranger] = [await requestLink("admin@example.com"), await requestLink("eve@example.com")];
  expect(stranger.status).toBe(admin.status);
  expect(await stranger.json()).toEqual(await admin.json());
  expect(sent.map((link) => link.email)).toEqual(["admin@example.com"]);
});

test("a failed or slow delivery does not reveal the admin either", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  auth = makeAuth(({ url }) => Promise.reject(new Error(`no mail for ${url}`)));
  const [admin, stranger] = [await requestLink("admin@example.com"), await requestLink("eve@example.com")];
  expect(admin.status).toBe(stranger.status);
  expect(await admin.json()).toEqual(await stranger.json());
  await vi.waitFor(() => expect(log).toHaveBeenCalledOnce());
  expect(log.mock.calls.flat().map(String).join()).not.toContain("token=");
  log.mockRestore();

  auth = makeAuth(() => new Promise(() => {})); // never finishes
  expect((await requestLink("admin@example.com")).status).toBe(200);
}, 5_000);

test("even a valid link cannot create another account", async () => {
  const context = await auth.$context;
  await expect(
    context.internalAdapter.createUser({ email: "eve@example.com", name: "Eve", emailVerified: true }, { method: "magic-link" }),
  ).rejects.toThrow("Registration is closed.");
  expect(await db.select().from(user)).toEqual([]);
});

test("the token is not stored in readable form", async () => {
  await requestLink("admin@example.com");
  const token = new URL(sent[0].url).searchParams.get("token")!;
  expect(JSON.stringify(await db.select().from(verification))).not.toContain(token);
});

describe("with open registration", () => {
  beforeEach(() => void (auth = makeAuth((link) => void sent.push(link), { isOpen: true })));

  const signIn = async (email: string) => {
    await requestLink(email);
    const response = await open(sent.at(-1)!.url);
    return auth.api.getSession({ headers: new Headers({ cookie: cookieOf(response) }) });
  };

  test("anyone may register and becomes a normal user, only the admin's address an admin", async () => {
    expect((await signIn("eve@example.com"))?.user).toMatchObject({ role: "user", emailVerified: true });
    expect((await signIn("admin@example.com"))?.user.role).toBe("admin");
    expect(await db.select().from(user)).toHaveLength(2);
  });

  test("a registration is reported once, and that of the admin not at all", async () => {
    const registered: string[] = [];
    auth = makeAuth((link) => void sent.push(link), { isOpen: true, onRegistered: async (email) => void registered.push(email) });
    await signIn("eve@example.com");
    await signIn("eve@example.com");
    await signIn("admin@example.com");
    expect(registered).toEqual(["eve@example.com"]);
  });

  test("a report that fails or never ends does not disturb the registration", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    auth = makeAuth((link) => void sent.push(link), { isOpen: true, onRegistered: (email) => Promise.reject(new Error(`no mail about ${email}`)) });
    expect((await signIn("eve@example.com"))?.user.email).toBe("eve@example.com");
    await vi.waitFor(() => expect(log).toHaveBeenCalledOnce());
    expect(log.mock.calls.flat().map(String).join()).not.toContain("eve@example.com");
    log.mockRestore();

    auth = makeAuth((link) => void sent.push(link), { isOpen: true, onRegistered: () => new Promise(() => {}) });
    expect((await signIn("bob@example.com"))?.user.email).toBe("bob@example.com");
  }, 5_000);

  test("a registration goes through where nothing can run in the background", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const registered: string[] = [];
    auth = makeAuth((link) => void sent.push(link), {
      isOpen: true,
      onRegistered: async (email) => void registered.push(email),
      runInBackground: () => {
        throw new Error("outside a request"); // as `after` of Next.js does
      },
    });
    expect((await signIn("eve@example.com"))?.user.email).toBe("eve@example.com");
    expect(registered).toEqual(["eve@example.com"]);
    log.mockRestore();
  });

  test("a registered user can still sign in after it was closed again", async () => {
    await signIn("eve@example.com");
    auth = makeAuth((link) => void sent.push(link));
    expect((await signIn("Eve@example.com"))?.user.email).toBe("eve@example.com");
    await requestLink("mallory@example.com");
    expect(sent.map((link) => link.email)).not.toContain("mallory@example.com");
  });

  test("nobody becomes the admin without proof of the address, or by asking for the role", async () => {
    const { internalAdapter } = await auth.$context;
    await expect(
      internalAdapter.createUser({ email: "admin@example.com", name: "", emailVerified: false }, { method: "magic-link" }),
    ).rejects.toThrow("not verified");

    await requestLink("eve@example.com");
    const cookie = cookieOf(await open(sent.at(-1)!.url));
    await auth.handler(
      new Request(`${baseURL}/api/auth/update-user`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: baseURL, cookie },
        body: JSON.stringify({ role: "admin" }),
      }),
    );
    expect((await db.select().from(user)).map((u) => u.role)).toEqual(["user"]);
  });
});

describe("with an invitation", () => {
  const signIn = async (email: string) => {
    const before = sent.length;
    await requestLink(email);
    if (sent.length === before) return "no link";
    const response = await open(sent.at(-1)!.url);
    const session = await auth.api.getSession({ headers: new Headers({ cookie: cookieOf(response) }) });
    return session?.user ?? response.headers.get("location");
  };
  const long = new Date("2026-01-01");

  test("its owner registers as a normal user, is reported, and everybody else stays out", async () => {
    const registered: string[] = [];
    auth = makeAuth((link) => void sent.push(link), { onRegistered: async (email) => void registered.push(email) });
    await invite("Eve@example.com", db);
    expect(await signIn("eve@Example.com")).toMatchObject({ email: "eve@example.com", role: "user", emailVerified: true });
    expect(registered).toEqual(["eve@example.com"]);
    expect(await signIn("bob@example.com")).toBe("no link");
  });

  test("it is good for one account, which can sign in again", async () => {
    await invite("eve@example.com", db);
    await signIn("eve@example.com");
    expect(await isInvited("eve@example.com", db)).toBe(false);
    expect(await signIn("eve@example.com")).toMatchObject({ email: "eve@example.com" });
    await db.delete(user);
    expect(await signIn("eve@example.com")).toBe("no link");
  });

  test("it does not count after its end or without it, even with a link from before", async () => {
    await invite("eve@example.com", db, long);
    expect(await signIn("eve@example.com")).toBe("no link");

    await invite("eve@example.com", db);
    await requestLink("eve@example.com");
    await removeInvitation("eve@example.com", db);
    expect((await open(sent.at(-1)!.url)).headers.get("location")).toContain("error=REGISTRATION_CLOSED");
    expect(await db.select().from(user)).toEqual([]);
  });

  test("the answer does not say who is invited", async () => {
    await invite("eve@example.com", db);
    const [invited, stranger] = [await requestLink("eve@example.com"), await requestLink("bob@example.com")];
    expect(invited.status).toBe(stranger.status);
    expect(await invited.json()).toEqual(await stranger.json());
  });

  test("a request for a link deletes the ones that have ended", async () => {
    await invite("eve@example.com", db, long);
    await requestLink("bob@example.com");
    await vi.waitFor(async () => expect(await db.select().from(invitation)).toEqual([]));
  });

  test("a registration goes through when the invitation cannot be deleted", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await invite("eve@example.com", db);
    await db.execute(sql`create function no() returns trigger language plpgsql as $$ begin raise 'no'; end $$`);
    await db.execute(sql`create trigger no before delete on invitation for each row execute function no()`);
    expect(await signIn("eve@example.com")).toMatchObject({ email: "eve@example.com" });
    expect(log).toHaveBeenCalled();
    expect(log.mock.calls.flat().map(String).join()).not.toContain("eve@example.com");
    log.mockRestore();
  });
});

describe("limits", () => {
  test("one network address gets five links a minute", async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await requestLink(`u${i}@example.com`, "203.0.113.1")).status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
    expect((await requestLink("u@example.com", "203.0.113.2")).status).toBe(200);
  });

  test("a mailbox cannot be flooded from many addresses, and strangers see the same", async () => {
    for (const email of ["admin@example.com", "eve@example.com"]) {
      const statuses = [];
      for (let i = 0; i < 61; i++) statuses.push((await requestLink(email, `203.0.113.${i}`)).status);
      expect(statuses).toEqual([...Array(60).fill(200), 429]);
      await db.delete(rateLimit);
    }
    expect(sent).toHaveLength(60);
  });

  test("a single network cannot use up the links of a mailbox", async () => {
    for (let i = 0; i < 20; i++) await countUse("network", "203.0.113.1", db);
    expect((await requestLink("admin@example.com", "203.0.113.1")).status).toBe(429);
    expect((await requestLink("admin@example.com", "203.0.113.2")).status).toBe(200);
  });

  test("used up links come back after a day, not after an hour, or the e-mails of the day would run out", async () => {
    const hoursPass = (hours: number) =>
      db.update(rateLimit).set({ resetsAt: sql`${rateLimit.resetsAt} - make_interval(hours => ${hours})` });
    for (let i = 0; i < 20; i++) await countUse("network", "203.0.113.1", db);
    for (let i = 0; i < 60; i++) await countUse("link", "eve@example.com", db);
    const statuses = async () => [
      (await requestLink("admin@example.com", "203.0.113.1")).status,
      (await requestLink("eve@example.com", "203.0.113.2")).status,
    ];
    await hoursPass(23);
    expect(await statuses()).toEqual([429, 429]);
    await hoursPass(1);
    expect(await statuses()).toEqual([200, 200]);
  });

  test("behind a proxy, a forged address does not get around the limit", async () => {
    auth = makeAuth(() => {}, { addressHeader: "x-vercel-forwarded-for" });
    const statuses = [];
    for (let i = 0; i < 6; i++)
      statuses.push((await requestLink(`u${i}@example.com`, `203.0.113.${i}`, { "x-vercel-forwarded-for": "198.51.100.1" })).status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });
});

test("the server is kept alive until the link is sent", async () => {
  const work: Promise<unknown>[] = [];
  let finish = () => {};
  auth = makeAuth(() => new Promise<void>((resolve) => (finish = resolve)), { runInBackground: (promise) => void work.push(promise) });
  expect((await requestLink("admin@example.com")).status).toBe(200);
  let isDone = false;
  const all = Promise.all(work).then(() => (isDone = true));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(isDone).toBe(false);
  finish();
  await all;
});

describe("Google", () => {
  afterEach(() => vi.unstubAllGlobals());

  const segment = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

  /** The way to Google and back; Google itself is replaced. */
  async function signIn(profile: { email: string; email_verified: boolean }, more: Partial<Options> = {}) {
    auth = makeAuth((link) => void sent.push(link), { google: { clientId: "client", clientSecret: "secret" }, ...more });
    const start = await auth.handler(
      new Request(`${baseURL}/api/auth/sign-in/social`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: baseURL },
        body: JSON.stringify({ provider: "google", callbackURL: "/home", errorCallbackURL: "/sign-in" }),
      }),
    );
    const { url } = (await start.json()) as { url: string };
    const asked = new URL(url).searchParams;
    expect(asked.get("redirect_uri")).toBe(`${baseURL}/api/auth/callback/google`);

    const nonce = asked.get("nonce");
    const claims = { sub: `google-${profile.email}`, name: "Ann", iss: "https://accounts.google.com", aud: "client", ...(nonce && { nonce }), ...profile };
    const idToken = `${segment({ alg: "none" })}.${segment(claims)}.x`;
    vi.stubGlobal("fetch", async () => Response.json({ access_token: "a-token", refresh_token: "r-token", id_token: idToken, token_type: "Bearer", expires_in: 3600 }));
    return auth.handler(
      new Request(`${baseURL}/api/auth/callback/google?code=c&state=${asked.get("state")}`, { headers: { cookie: cookieOf(start) } }),
    );
  }

  const errorOf = (response: Response) => new URL(response.headers.get("location")!, baseURL).searchParams.get("error");

  test("the admin signs in, and no token of Google is kept", async () => {
    const response = await signIn({ email: "admin@example.com", email_verified: true });
    expect(response.headers.get("location")).toBe("/home");
    const session = await auth.api.getSession({ headers: new Headers({ cookie: cookieOf(response) }) });
    expect(session?.user).toMatchObject({ email: "admin@example.com", role: "admin" });
    expect(await db.select().from(account)).toMatchObject([{ providerId: "google", accessToken: null, refreshToken: null, idToken: null }]);

    await signIn({ email: "admin@example.com", email_verified: true });
    expect(await db.select().from(account)).toMatchObject([{ accessToken: null, refreshToken: null, idToken: null }]);
  });

  test("it opens the account that the link has created", async () => {
    await requestLink("admin@example.com");
    await open(sent[0].url);
    expect((await signIn({ email: "admin@example.com", email_verified: true })).headers.get("location")).toBe("/home");
    expect(await db.select().from(user)).toHaveLength(1);
  });

  test("strangers stay out, and an address that Google has not checked opens nothing", async () => {
    expect(errorOf(await signIn({ email: "eve@example.com", email_verified: true }))).toBe("REGISTRATION_CLOSED");
    expect(await db.select().from(user)).toEqual([]);
    await requestLink("admin@example.com");
    await open(sent[0].url);
    expect(errorOf(await signIn({ email: "admin@example.com", email_verified: false }))).toBe("account_not_linked");
  });

  test("an invited address registers, but only if Google has checked it", async () => {
    await invite("eve@example.com", db);
    // The same answer as for a stranger, so that it does not tell who is invited.
    for (const email of ["eve@example.com", "bob@example.com"])
      expect(errorOf(await signIn({ email, email_verified: false }))).toBe("EMAIL_NOT_VERIFIED");
    expect(await db.select().from(user)).toEqual([]);
    expect((await signIn({ email: "eve@example.com", email_verified: true })).headers.get("location")).toBe("/home");
    expect(await db.select().from(user)).toMatchObject([{ email: "eve@example.com", role: "user" }]);
  });

  test("with open registration, an unchecked address creates no account that would keep the admin out", async () => {
    const response = await signIn({ email: "admin@example.com", email_verified: false }, { isOpen: true });
    expect(errorOf(response)).toBe("EMAIL_NOT_VERIFIED");
    expect(await db.select().from(user)).toEqual([]);
    await requestLink("admin@example.com");
    await open(sent[0].url);
    expect(await db.select().from(user)).toMatchObject([{ role: "admin" }]);
  });

  test("an account of the import needs a link by e-mail first", async () => {
    await ensureAdmin(db, "admin@example.com");
    expect(errorOf(await signIn({ email: "admin@example.com", email_verified: true }))).toBe("account_not_linked");
  });
});
