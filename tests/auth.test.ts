import { beforeEach, describe, expect, test, vi } from "vitest";

import type { Database } from "@/db/client";
import { rateLimit, user, verification } from "@/db/schema";
import { countUse } from "@/services/limits";
import { createAuth } from "@/services/auth";
import { ensureAdmin } from "@/services/users";

import { createTestDb } from "./db";
import { cookieOf } from "./oauth";

const baseURL = "http://localhost:3000";
let db: Database;
let auth: ReturnType<typeof createAuth>;
let sent: { email: string; url: string }[];

beforeEach(async () => {
  db = await createTestDb();
  sent = [];
  auth = makeAuth((link) => void sent.push(link));
});

const makeAuth = (sendLink: (link: { email: string; url: string }) => void | Promise<void>, isOpen = false) =>
  createAuth(db, {
    isOpen,
    baseURL,
    secret: "a-secret-that-is-only-used-in-tests",
    adminEmail: "Admin@example.com",
    sendLink,
  });

const requestLink = (email: string, ip?: string) =>
  auth.handler(
    new Request(`${baseURL}/api/auth/sign-in/magic-link`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseURL, ...(ip && { "x-forwarded-for": ip }) },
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
  beforeEach(() => void (auth = makeAuth((link) => void sent.push(link), true)));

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

  test("a registered user can still sign in after it was closed again", async () => {
    await signIn("eve@example.com");
    auth = makeAuth((link) => void sent.push(link));
    expect((await signIn("Eve@example.com"))?.user.email).toBe("eve@example.com");
    await requestLink("mallory@example.com");
    expect(sent.map((link) => link.email)).not.toContain("mallory@example.com");
  });

  test("nobody becomes the admin without proof of the address, or by asking for the role", async () => {
    const { internalAdapter } = await auth.$context;
    const created = await internalAdapter.createUser({ email: "admin@example.com", name: "", emailVerified: false }, { method: "magic-link" });
    expect(created).toMatchObject({ role: "user" });

    await requestLink("eve@example.com");
    const cookie = cookieOf(await open(sent.at(-1)!.url));
    await auth.handler(
      new Request(`${baseURL}/api/auth/update-user`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: baseURL, cookie },
        body: JSON.stringify({ role: "admin" }),
      }),
    );
    expect((await db.select().from(user)).map((u) => u.role)).toEqual(["user", "user"]);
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
});
