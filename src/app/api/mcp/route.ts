import { requireMcpAuth } from "@better-auth/mcp";

import { contentScope } from "@/config/mcp";
import { env } from "@/config/env";
import { handleMcp } from "@/mcp/server";
import { getAuth, mcpResource } from "@/services/auth";
import { countUse } from "@/services/limits";

/** The MCP server for the daily refill. Each request stands alone, so there is only POST. */
export const POST = (request: Request) =>
  requireMcpAuth(getAuth(), async (request, { sub }) => {
    const { allowed, retryAfter } = await countUse("mcp", String(sub));
    if (!allowed) return new Response("Too many requests", { status: 429, headers: { "retry-after": String(retryAfter) } });
    return handleMcp(request, sub);
  }, {
    resource: mcpResource(env().BETTER_AUTH_URL),
    requiredScopes: [contentScope],
    challengeScopes: [contentScope, "offline_access"],
  })(request);
