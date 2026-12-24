export const mcpPath = "/api/mcp";

/** What a client may do: read and write the shared content. */
export const contentScope = "content";

/**
 * The only programs that may ask for access. Each address is a public
 * description of the client, which also lists where it may be sent back to.
 */
export const mcpClients = [
  "https://claude.ai/oauth/claude-code-client-metadata", // Claude Code
  "https://claude.ai/oauth/mcp-oauth-client-metadata", // the Claude apps and scheduled tasks
];
