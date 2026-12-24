import { requireMcpAuth } from "@better-auth/mcp";

import { contentScope } from "@/config/mcp";
import { env } from "@/config/env";
import { handleMcp } from "@/mcp/server";
import { getAuth, mcpResource } from "@/services/auth";
import { countUse } from "@/services/limits";

async function handleCounted(request: Request, { sub }: { sub?: string }) {
  const { allowed, retryAfter } = await countUse("mcp", String(sub));
  if (!allowed) return new Response("Too many requests", { status: 429, headers: { "Retry-After": String(retryAfter) } });
  return handleMcp(request, sub);
}

/** The MCP server for the daily refill. Each request stands alone, so there is only POST. */
export const POST = (request: Request) =>
  requireMcpAuth(getAuth(), handleCounted, {
    resource: mcpResource(env().BETTER_AUTH_URL),
    requiredScopes: [contentScope],
    challengeScopes: [contentScope, "offline_access"],
  })(request);
