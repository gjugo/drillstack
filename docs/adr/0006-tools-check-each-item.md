# 0006: Tools take unchecked items and answer with a reason

- Date: 2026-12-24
- Status: accepted

## Context

Claude writes the content and must be able to correct it. If the MCP layer checked the input, one bad question would refuse the whole call with a technical message, and nothing would be recorded.

## Decision

The tools publish the exact JSON Schema of an item but accept anything in its place. The service parses each item with the schemas in `src/content`, saves the good ones, and answers for every item with `created`, `updated`, `unchanged` or `rejected` and a reason. Each one becomes a row in `content_import`.

Existing content changes only with `replace: true`. The rules for plain text, safe paths and setup commands are part of the schemas, so they hold for the import too.

## Alternatives

- A rejected call as a whole: simpler, but Claude would have to send nineteen good questions again because of one bad one.
- Looser schemas for the tools: two places that decide what is valid.

## Consequences

Claude can correct exactly what was wrong. The commands of a coding example are still written by Claude and pasted into a terminal by people: the schema refuses `sudo`, `eval`, a download that runs unseen, control characters and paths outside the project, but it is no sandbox. A list of allowed commands was rejected, because project generators differ too much. Before other people use the app, new items start as drafts that an admin releases (phase 4).
