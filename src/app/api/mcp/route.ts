import { requireMcpAuth } from "@better-auth/mcp";

import { contentScope } from "@/config/mcp";
import { env } from "@/config/env";
import { handleMcp } from "@/mcp/server";
import { getAuth, mcpResource } from "@/services/auth";

/** The MCP server for the daily refill. Each request stands alone, so there is only POST. */
export const POST = (request: Request) =>
  requireMcpAuth(getAuth(), (request, { sub }) => handleMcp(request, sub), {
    resource: mcpResource(env().BETTER_AUTH_URL),
    requiredScopes: [contentScope],
    challengeScopes: [contentScope, "offline_access"],
  })(request);
