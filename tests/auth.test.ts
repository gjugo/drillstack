import { beforeEach, expect, test, vi } from "vitest";

import type { Database } from "@/db/client";
import { user, verification } from "@/db/schema";
import { createAuth } from "@/services/auth";
import { ensureAdmin } from "@/services/users";

import { createTestDb } from "./db";

const baseURL = "http://localhost:3000";
let db: Database;
let auth: ReturnType<typeof createAuth>;
let sent: { email: string; url: string }[];

beforeEach(async () => {
  db = await createTestDb();
  sent = [];
  auth = makeAuth((link) => void sent.push(link));
});

const makeAuth = (sendLink: (link: { email: string; url: string }) => void | Promise<void>) =>
  createAuth(db, {
    baseURL,
    secret: "a-secret-that-is-only-used-in-tests",
    adminEmail: "Admin@example.com",
    sendLink,
  });

const requestLink = (email: string) =>
  auth.handler(
    new Request(`${baseURL}/api/auth/sign-in/magic-link`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseURL },
      body: JSON.stringify({ email, callbackURL: "/home" }),
    }),
  );

const open = (url: string) => auth.handler(new Request(url));

const cookieOf = (response: Response) =>
  response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");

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
