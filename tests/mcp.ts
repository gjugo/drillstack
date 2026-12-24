import { createHash, randomBytes } from "node:crypto";

import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { vi } from "vitest";

import { mcpClients } from "@/config/mcp";

export const baseURL = "http://localhost:3000";
export const resource = `${baseURL}/api/mcp`;
export const [claudeCode] = mcpClients;
export const redirectUri = "http://localhost:51234/callback";

/** The routes of the app, without a server. */
export async function send(url: string, init?: RequestInit) {
  const request = new Request(url, init);
  const { pathname } = new URL(url);
  if (pathname.startsWith("/.well-known/")) return (await import("@/app/.well-known/[...path]/route")).GET(request);
  if (pathname === "/api/mcp") return (await import("@/app/api/mcp/route")).POST(request);
  const { GET, POST } = await import("@/app/api/auth/[...all]/route");
  return request.method === "POST" ? POST(request) : GET(request);
}

export const cookieOf = (response: Response) =>
  response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");

export const postJson = (path: string, body: object, cookie = "") =>
  send(`${baseURL}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: baseURL, cookie },
    body: JSON.stringify(body),
  });

/** Follows the printed link and returns the session cookie and where the link leads. */
export async function signIn(email: string, callbackURL = "/home") {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  await postJson("/api/auth/sign-in/magic-link", { email, callbackURL });
  await vi.waitFor(() => { if (!log.mock.calls.length) throw new Error("no link yet"); });
  const url = String(log.mock.calls.flat().join("\n")).match(/^http\S+$/m)![0];
  log.mockRestore();
  const response = await send(url);
  return { cookie: cookieOf(response), location: response.headers.get("location")! };
}

export function authorizeRequest(change: Record<string, string> = {}) {
  const verifier = randomBytes(32).toString("base64url");
  const query = new URLSearchParams({
    response_type: "code",
    client_id: claudeCode,
    redirect_uri: redirectUri,
    scope: "content offline_access",
    prompt: "consent",
    state: "some-state",
    resource,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    ...change,
  });
  return { verifier, url: `${baseURL}/api/auth/oauth2/authorize?${query}` };
}

export const askToken = (form: Record<string, string>) =>
  send(`${baseURL}/api/auth/oauth2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: claudeCode, resource, ...form }),
  });

/** The whole way of a signed-in user from the request to the tokens. */
export async function getTokens(cookie: string) {
  const { url, verifier } = authorizeRequest();
  const asked = await send(url, { headers: { cookie } });
  const consent = new URL(asked.headers.get("location")!, baseURL);
  const answer = await postJson("/api/auth/oauth2/consent", { accept: true, oauth_query: consent.search.slice(1) }, cookie);
  const back = new URL((await answer.json()).url);
  const code = back.searchParams.get("code")!;
  const response = await askToken({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirectUri });
  return (await response.json()) as { access_token: string; refresh_token: string };
}

export async function connect(token: string) {
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(resource), {
      requestInit: { headers: { authorization: `Bearer ${token}` } },
      fetch: (url, init) => send(String(url), init),
    }),
  );
  const call = async (name: string, input: Record<string, unknown> = {}) => {
    const { content, isError } = await client.callTool({ name, arguments: input });
    const text = (content as { text: string }[])[0].text;
    return { isError, text, data: isError && !text.startsWith("{") ? undefined : JSON.parse(text) };
  };
  return { client, call };
}
