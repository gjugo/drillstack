import { createHash } from "node:crypto";

import { mcpClients, mcpPath } from "@/config/mcp";

/** Claude Code as an OAuth client. For Vitest and Playwright. */
export const [claudeCode] = mcpClients;
export const redirectUri = "http://localhost:51234/callback";

/** What the client says about itself at its address. */
export const clientMetadata = (url: string) =>
  Response.json({
    client_id: url,
    client_name: "Claude Code",
    redirect_uris: ["http://localhost/callback", "http://127.0.0.1/callback"],
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    application_type: "native",
    token_endpoint_auth_method: "none",
  });

export const challengeOf = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

export const authorizeQuery = (baseURL: string, change: Record<string, string>) =>
  new URLSearchParams({
    response_type: "code",
    client_id: claudeCode,
    redirect_uri: redirectUri,
    scope: "content offline_access",
    prompt: "consent",
    state: "some-state",
    resource: baseURL + mcpPath,
    code_challenge_method: "S256",
    ...change,
  });

export const cookieOf = (response: Response) =>
  response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
