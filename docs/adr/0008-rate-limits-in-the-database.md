# 0008: Rate limits are counted in Postgres

- Date: 2026-12-24
- Status: accepted; the limits for sign-in links count per day since step 6a

## Context

Sign-in, page actions, the MCP server and the data download need limits. Counters in memory do not work when several servers or serverless functions answer.

## Decision

One table, `rate_limit`, with one upsert per request. Better Auth uses it for its limits per network address. The limits per person are in `src/config/limits.ts`. Sign-in links are also limited per network and per e-mail address, both for a day, so nobody can flood a mailbox from many networks. The limit per address is three times the one per network: a single network cannot use up the links of somebody else. Resend sends 100 e-mails a day on the free plan; 60 links, 10 error reports and 20 messages about new accounts to the admin stay below that, which limits per hour did not. The day starts with the first request, so somebody with several networks can still pass 100 by asking just before and just after it ends. Keys are stored as hashes, and expired rows are deleted along the way.

## Alternatives

- Redis: one more service to run, for a few requests per minute.
- The firewall of the host only: it does not know users or addresses, and does not exist locally.

## Consequences

Each counted request writes one row. Somebody with several networks can still use up the links of another person's address, who then has to wait up to a day; an existing session is not affected. Google sign-in gives a second way in. With open registration many addresses together can still use up the e-mails of a day; step 6d has to deal with that. Behind a proxy the client address must arrive in `x-forwarded-for`, which phase 6 has to check.
