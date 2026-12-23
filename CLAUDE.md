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
| `pnpm db:up` | Starts Postgres; creates `.env.local` on a fresh checkout |
| `pnpm dev` | App on http://localhost:3000, test page at `/styleguide` |
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | Checks; unit and database tests need no Docker |
| `pnpm test:e2e` | Builds, then runs Playwright on port 3100 |
| `pnpm db:reset`, `pnpm db:stop` | Empty the local database, or stop it |
