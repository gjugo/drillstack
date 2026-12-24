# 0008: Rate limits are counted in Postgres

- Date: 2026-12-24
- Status: accepted

## Context

Sign-in, page actions, the MCP server and the data download need limits. Counters in memory do not work when several servers or serverless functions answer.

## Decision

One table, `rate_limit`, with one upsert per request. Better Auth uses it for its limits per network address. The limits per person are in `src/config/limits.ts`. Sign-in links are also limited per e-mail address, so nobody can flood a mailbox from many networks. Keys are stored as hashes, and expired rows are deleted along the way.

## Alternatives

- Redis: one more service to run, for a few requests per minute.
- The firewall of the host only: it does not know users or addresses, and does not exist locally.

## Consequences

Each counted request writes one row. Somebody can use up the ten links per hour of another person's address, who then has to wait; an existing session is not affected. Behind a proxy the client address must arrive in `x-forwarded-for`, which phase 6 has to check.
