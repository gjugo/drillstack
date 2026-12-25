# 0005: MCP server with the official SDK, Better Auth as the OAuth server

- Date: 2026-12-24
- Status: accepted

## Context

Scheduled Claude tasks write new content through `/api/mcp`. Claude signs in with OAuth for a person, and only an admin may get in. The plan left open whether to use `mcp-handler` or the official SDK.

## Decision

`createMcpHandler` of the official SDK v2 serves the tools, and `requireMcpAuth` of `@better-auth/mcp` checks the access token. A server is made for every request and keeps nothing.

- Only the two public client descriptions in `src/config/mcp.ts` (Claude Code and the Claude apps) may ask for access. Registration of other clients is off.
- Tokens have the scope `content` and say nothing about the person. Every tool call reads the role from the database again.
- The older MCP protocol is accepted too, since the server is stateless for both. Better Auth's guide rejects it.

## Alternatives

- `mcp-handler`: a layer over the same SDK. Its own token check would have to be connected to Better Auth by hand, and `requireMcpAuth` does that already.
- Open client registration: every program could show its name on our consent page. The Claude clients do not need it.

## Consequences

Tested with MCP Inspector 2.20, Claude Code 2.1 and, since step 6b, the connector of the Claude app with its cloud tasks. A new client needs a line in the configuration. OAuth needs https or localhost, so MCP is off in `pnpm dev:phone`.

Signing out does not end the access of Claude: the daily tasks have to run without a session. Its refresh token lasts 30 days, and every renewal starts them again. Losing the role ends the access at once. There is no button for it yet; delete the rows in `oauth_refresh_token` and `oauth_consent`, and the last access token expires within an hour.
