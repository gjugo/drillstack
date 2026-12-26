# Drillstack

**Learn it. Drill it. Own it.**

A web app for practising technical interviews: quiz questions, tutorials, coding examples and system designs across ten tracks such as Java, Spring, React, security and system design. Your answers earn points, and daily reviews build a streak.

**Status:** a full day of practice works: daily review, tutorials, mixed practice, coding examples, system designs and rewards. Several users can work side by side, each with their own progress. Claude can add new content through an MCP server. Buttons marked "Soon" have no function yet. It runs on your own computer and can be [deployed to Vercel](docs/deployment.md). The full plan is in [docs/planning/drillstack-build-plan.md](docs/planning/drillstack-build-plan.md).

## Tech stack

- **App:** Next.js 16 (App Router), React 19, TypeScript
- **UI:** Tailwind CSS 4, shadcn/ui on Base UI
- **Data:** Postgres 17 in Docker, Drizzle ORM, Zod
- **Sign-in:** Better Auth with magic links (sent by Resend) and Google
- **Hosting:** Vercel, with Postgres from Neon
- **MCP server:** official TypeScript SDK, with Better Auth as the OAuth server
- **Tests:** Vitest with PGlite, Playwright

## Run it locally

You need Node 24, pnpm and Docker (running).

```bash
nvm use
pnpm install
pnpm db:up      # starts Postgres, runs the migrations, creates .env.local
```

Set `ADMIN_EMAIL` in `.env.local` to your e-mail address. That account becomes the admin. Nobody else can register unless you change `REGISTRATION`, see below. Then:

```bash
pnpm db:seed    # optional: imports the content, see below
pnpm dev        # http://localhost:3000
```

To sign in, enter your address on the sign-in page and open the link printed in the `pnpm dev` terminal. No e-mail is sent unless you set `RESEND_API_KEY`.

**On your phone:** run `pnpm dev:phone` instead of `pnpm dev`. It opens the app to your Wi-Fi and also prints the sign-in link as a QR code. Use it only in a network you trust: the connection is not encrypted.

**Content:** the questions and tutorials are not in this repository. If you have `drillstack-export.zip`, unpack it into the project folder before `pnpm db:seed`. Without it the app still runs, but the database is empty.

`pnpm db:stop` stops the database. `pnpm db:reset` deletes it and builds it again from `seed/`.

## Settings

These are in `.env.local`. Restart the app after a change.

| Setting | Values |
|---|---|
| `REGISTRATION` | `closed` (default): only the admin and existing accounts can sign in. `open`: anyone can create an account |
| `GUESTS` | `closed` (default). `open`: visitors can use the app without an account, with one of everything a day |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Both together let Cloudflare check that a person starts as a guest or asks for a link. Empty by default |
| `PRIVACY_CONTACT` | Who is responsible for the data, as shown on the privacy page. Empty by default |
| `NEW_CONTENT` | `live` (default): what Claude saves is visible at once. `draft`: it waits at `/admin` until the admin releases it |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sends sign-in links by e-mail instead of printing them. Empty by default |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Both together add "Continue with Google". Empty by default |

## New content from Claude

The app has an MCP server at `/api/mcp`, for the admin only. How to connect Claude Code and run the four content prompts is in [docs/tasks](docs/tasks/README.md). It does not work with `pnpm dev:phone`.

## Tests

```bash
pnpm lint
pnpm typecheck
pnpm test       # unit and database tests, no Docker needed
pnpm test:e2e   # browser tests against a production build, in a database of their own; run pnpm db:up first
```

Before the first browser test run, install the browser with `pnpm exec playwright install chromium`. Tests that need the private content are skipped when it is missing.

## Project structure

| Folder | Contents |
|---|---|
| `src/app`, `src/components` | Pages and UI |
| `src/services` | Application logic; the only code that uses the database |
| `src/domain` | Pure rules, such as scoring, reviews and rewards |
| `src/mcp` | The tools Claude can use |
| `src/content` | Zod schemas for questions, tutorials and lessons |
| `src/db` | Database schema and migrations |
| `scripts` | Database and import commands |
| `tests` | Database and browser tests; unit tests sit next to the code |

Working rules for contributors and coding agents are in [CLAUDE.md](CLAUDE.md).
