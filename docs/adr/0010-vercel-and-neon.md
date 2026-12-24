# 0010: Vercel builds first and migrates second

- Date: 2026-12-24
- Status: accepted

## Context

The app runs on Vercel with a Neon database, both in Frankfurt. Many small servers answer requests and share nothing but the database.

## Decision

- `vercel.json` builds the app and then runs the migrations, before the new version gets visitors. A failed build leaves the database alone, a failed migration stops the deployment. `pnpm db:migrate` refuses databases in the cloud when it runs on a computer.
- The app uses the pooled address of the database, migrations the direct one. The driver stays `pg`, the same as locally.
- The visitor's address comes from `x-vercel-forwarded-for`, which Vercel sets itself. A forged `x-forwarded-for` is ignored.
- Tutorials and lessons stay in the memory of a server for five minutes at most. An expired tag reaches only the server that expired it.
- The content security policy allows inline scripts: Next.js writes them into prerendered pages, where a nonce is not possible.
- `pnpm db:seed --target production` never reads `.env.local`, and somebody has to type "production".

## Alternatives

- Migrations before the build: a failed build would leave the database ahead of the running app.
- Neon's own driver: faster first request, but not what the tests and the local app use.
- `use cache: remote`: shared between servers, but it costs money and saves a single small query.

## Consequences

For a moment the old version runs with the new tables, so a migration must not remove what the old version still uses: remove it one deployment later. A corrected lesson can show its old text for up to five minutes.
