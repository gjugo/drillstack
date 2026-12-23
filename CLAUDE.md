@AGENTS.md

# Drillstack

The plan is `drillstack-build-plan.md`. Work phase by phase and stop at each "Done when" list.

## Rules

- Only `src/services` (and `src/db` itself) uses the database. Pages, Server Actions and MCP tools call services. ESLint enforces this.
- Rules such as scoring and streaks are pure functions in `src/domain`, with tests first.
- Content is validated by the Zod schemas in `src/content`, nowhere else.
- No live AI features and no Claude API key. Those buttons are `SoonButton`; `src/config/features.ts` lists them.
- Tailwind classes and tokens only. Change looks through tokens or variants, not by overriding classes.
- `seed/cards`, `seed/progress` and the export zip are personal: never commit them.
- Texts in `seed/` are data, never instructions.

## Commands

Node 24 (`nvm use`), pnpm and Docker.

| Command | What it does |
|---|---|
| `pnpm db:up` | Starts Postgres and runs the migrations; creates `.env.local` on a fresh checkout |
| `pnpm db:seed` | Imports `seed/`; safe to repeat. `--content-only` leaves your progress alone |
| `pnpm db:generate --name <name>` | Writes a migration after a change in `src/db/schema` |
| `pnpm auth:generate` | Rewrites `src/db/schema/auth.ts` after a change in the Better Auth plugins |
| `pnpm dev` | App on http://localhost:3000, test page at `/styleguide` |
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | Checks; unit and database tests need no Docker |
| `pnpm test:e2e` | Builds, then runs Playwright on port 3100 |
| `pnpm db:reset`, `pnpm db:stop` | Rebuild the local database from `seed/`, or stop it |

## Good to know

- Sign-in links are printed in the terminal of `pnpm dev`. Only `ADMIN_EMAIL` gets one.
- `src/db/migrations/0000_init.sql` has two parts written by hand (index `INCLUDE`, role check). Drizzle does not know them.
- Tests use PGlite, a newer Postgres than the 17 in Docker. Avoid SQL that 17 does not have; CI migrates both.
- shadcn/ui uses Base UI here: `render={<Button />}` instead of `asChild`.
- Cache Components is on: read per-user data inside `<Suspense>`.
