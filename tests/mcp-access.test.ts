import { eq } from "drizzle-orm";
import { beforeEach, expect, test, vi } from "vitest";

import type { Database } from "@/db/client";
import { oauthClient, oauthConsent, rateLimit, user } from "@/db/schema";

import { createFilledDb } from "./db";
import { askToken, authorizeRequest, baseURL, connect, getTokens, postJson, resource, send, signIn } from "./mcp";
import { claudeCode, cookieOf, redirectUri } from "./oauth";

const admin = "admin@example.com";
const state = vi.hoisted(() => ({ db: undefined as unknown, fetched: [] as string[] }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/db/client", () => ({ getDb: () => state.db }));
vi.mock("@better-auth/cimd/node", () => ({
  fetchClientMetadataResource: async (url: string | URL) => {
    state.fetched.push(String(url));
    return (await import("./oauth")).clientMetadata(String(url));
  },
}));

let db: Database;
beforeEach(async () => {
  vi.resetModules(); // the app keeps one auth object per process
  vi.stubEnv("BETTER_AUTH_URL", baseURL);
  vi.stubEnv("BETTER_AUTH_SECRET", "a-secret-that-is-only-used-in-tests");
  vi.stubEnv("ADMIN_EMAIL", admin);
  vi.stubEnv("DATABASE_URL", "postgres://unused");
  state.db = db = await createFilledDb();
  state.fetched = [];
});

const locationOf = (response: Response) => new URL(response.headers.get("location")!, baseURL);
const initialize = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "old", version: "1" } },
};
const rawCall = (token?: string) =>
  send(resource, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(initialize),
  });

test("without a token, the answer says where to sign in", async () => {
  const response = await rawCall();
  expect(response.status).toBe(401);
  const metadata = `${baseURL}/.well-known/oauth-protected-resource/api/mcp`;
  expect(response.headers.get("www-authenticate")).toContain(`resource_metadata="${metadata}"`);
  const { authorization_servers } = await (await send(metadata)).json();
  expect(authorization_servers).toEqual([`${baseURL}/api/auth`]);
  const server = await (await send(`${baseURL}/.well-known/oauth-authorization-server/api/auth`)).json();
  expect(server).toMatchObject({ client_id_metadata_document_supported: true, scopes_supported: ["content", "offline_access"] });
  expect(server).not.toHaveProperty("registration_endpoint");
});

test("the admin allows Claude Code and gets a token that works, also for the older protocol", async () => {
  const { url } = authorizeRequest();
  const signInPage = locationOf(await send(url));
  expect(signInPage.pathname).toBe("/sign-in");

  const { cookie } = await signIn(admin);
  const consentPage = locationOf(await send(url, { headers: { cookie } }));
  expect(consentPage.pathname).toBe("/consent");
  const { readConsentRequest } = await import("@/services/auth");
  expect(await readConsentRequest(consentPage.searchParams)).toMatchObject({
    clientName: "Claude Code",
    clientHost: "claude.ai",
    returnHost: "localhost:51234",
  });
  const changed = new URLSearchParams(consentPage.searchParams);
  changed.set("redirect_uri", "https://evil.example/callback");
  expect(await readConsentRequest(changed)).toBeNull();

  const tokens = await getTokens(cookie);
  const { client } = await connect(tokens.access_token);
  expect((await client.listTools()).tools).toHaveLength(10);
  expect((await rawCall(tokens.access_token)).status).toBe(200);

  const renewed = await (await askToken({ grant_type: "refresh_token", refresh_token: tokens.refresh_token })).json();
  expect((await rawCall(renewed.access_token)).status).toBe(200);
});

test("saying no gives no code", async () => {
  const { cookie } = await signIn(admin);
  const { search } = locationOf(await send(authorizeRequest().url, { headers: { cookie } }));
  const answer = await postJson("/api/auth/oauth2/consent", { accept: false, oauth_query: search.slice(1) }, cookie);
  const back = new URL((await answer.json()).url);
  expect(back.origin + back.pathname).toBe(redirectUri);
  expect(back.searchParams.get("error")).toBe("access_denied");
  expect(back.searchParams.has("code")).toBe(false);
});

test("only the listed programs may ask, and only be sent back to their own address", async () => {
  const { cookie } = await signIn(admin);
  const ask = async (change: Record<string, string>) =>
    locationOf(await send(authorizeRequest(change).url, { headers: { cookie } }));

  const stranger = await ask({ client_id: "https://evil.example/client.json" });
  expect(stranger.pathname).not.toBe("/consent");
  expect(state.fetched).toEqual([]); // nobody can make the server load an address

  const elsewhere = await ask({ redirect_uri: "https://evil.example/callback" });
  expect(elsewhere.origin).toBe(baseURL);
  expect(elsewhere.pathname).not.toBe("/consent");
  expect(state.fetched).toEqual([claudeCode]);

  const own = { redirect_uris: ["https://evil.example/callback"], token_endpoint_auth_method: "none" };
  expect((await postJson("/api/auth/oauth2/register", own, cookie)).status).toBe(403);
  expect((await postJson("/api/auth/oauth2/create-client", own, cookie)).status).toBe(401);
  expect(await db.$count(oauthClient)).toBe(1);
});

test("the role is checked on every call, not only at sign-in", async () => {
  const { cookie } = await signIn(admin);
  const { access_token } = await getTokens(cookie);
  const { client, call } = await connect(access_token);
  expect((await call("get_content_status", { type: "code" })).isError).toBeFalsy();

  await db.update(user).set({ role: "user" }).where(eq(user.email, admin));
  const { tools } = await client.listTools();
  const input = { type: "question", id: "java-001", reason: "x", topicId: "java-01", questions: [{}], tutorial: {}, example: {}, design: {}, explanations: [{}] };
  for (const { name } of tools)
    expect(await call(name, input), name).toMatchObject({ isError: true, text: expect.stringContaining("Only an admin") });
});

test("a user who is no admin cannot allow a program, not even without the page", async () => {
  vi.stubEnv("REGISTRATION", "open");
  const { cookie } = await signIn("eve@example.com");
  const { search } = locationOf(await send(authorizeRequest().url, { headers: { cookie } }));
  const answer = await postJson("/api/auth/oauth2/consent", { accept: true, oauth_query: search.slice(1) }, cookie);
  expect(answer.status).toBe(403);
  expect(await db.$count(oauthConsent)).toBe(0);
});

test("too many requests are refused, with the time to wait", async () => {
  const { cookie } = await signIn(admin);
  const { access_token } = await getTokens(cookie);
  expect((await rawCall(access_token)).status).toBe(200);
  await db.update(rateLimit).set({ count: 10_000 });
  const refused = await rawCall(access_token);
  expect(refused.status).toBe(429);
  expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
});

test("a session, or a token for something else, opens nothing", async () => {
  const { cookie } = await signIn(admin);
  const response = await send(resource, { method: "POST", headers: { "content-type": "application/json", cookie }, body: "{}" });
  expect(response.status).toBe(401);
  expect((await rawCall("not-a-token")).status).toBe(401);
  // The JWT plugin could sign tokens for a session with the same key.
  const jwt = await send(`${baseURL}/api/auth/token`, { headers: { cookie } });
  expect(jwt.status).toBe(404);
  expect(cookieOf(jwt)).toBe("");
});
