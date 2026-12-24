# 0001: Only `src/services` uses the database

- Date: 2026-12-23
- Status: accepted

## Context

Pages, Server Actions and later MCP tools need the same data. Scoring and access rules must not differ between them.

## Decision

Only `src/services` and `src/db` import the database client. ESLint enforces it. Rules without data access are pure functions in `src/domain`.

## Alternatives

Queries in Server Components: less code at first, but the MCP server would need its own copy of each rule.

## Consequences

One place to check ownership and scoring, and services can be tested with PGlite. A new screen often needs a service function first.
