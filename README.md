# Drillstack

**Learn it. Drill it. Own it.**

![The landing page: the word DRILL in large blue letters above the five parts of a day](docs/images/landing.png)

A web app for practising technical interviews: quiz questions, tutorials, coding examples and system designs across ten tracks such as Java, Spring, React, security and system design. Your answers earn points, and daily reviews build a streak.

**Status:** a full day of practice works: daily review, tutorials, mixed practice, coding examples, system designs and rewards. Several users can work side by side, each with their own progress. Claude can add new content through an MCP server. Buttons marked "Soon" have no function yet. It runs on your own computer and can be [deployed to Vercel](docs/deployment.md). The full plan is in [docs/planning/drillstack-build-plan.md](docs/planning/drillstack-build-plan.md).

![The Today page: two of five parts are done, and mixed practice is next](docs/images/today.png)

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

Set `ADMIN_EMAIL` in `.env.local` to your e-mail address. That account becomes the admin. Nobody else can register unless you invite them or change `REGISTRATION`, see [Settings](#settings). Then:

```bash
pnpm db:seed    # optional: imports the content, see below
pnpm dev        # http://localhost:3000
```

To sign in, enter your address on the sign-in page and open the link printed in the `pnpm dev` terminal. No e-mail is sent unless you set `RESEND_API_KEY`.

**On your phone:** run `pnpm dev:phone` instead of `pnpm dev`. It opens the app to your Wi-Fi and also prints the sign-in link as a QR code. Use it only in a network you trust: the connection is not encrypted.

**Content:** the questions and tutorials are not in this repository. If you have `drillstack-export.zip`, unpack it into the project folder before `pnpm db:seed`. Without it the app still runs, but the database is empty.

`pnpm db:stop` stops the database. `pnpm db:reset` deletes it and builds it again from `seed/`.

## Settings

Locally these are in `.env.local`; restart the app after a change. In production they are in Vercel, and a change needs a new deployment: see [docs/deployment.md](docs/deployment.md).

**Switches** change how the app behaves:

| Setting | Default | Other value |
|---|---|---|
| `REGISTRATION` | `closed`: only the admin, existing accounts and people invited at `/admin/users` can sign in | `open`: anyone can create an account |
| `GUESTS` | `closed`: the app needs an account | `open`: visitors can use it without one, with one of everything a day. A public address then also needs the Turnstile keys and `PRIVACY_CONTACT` |
| `NEW_CONTENT` | `live`: what Claude saves is visible at once, without approval | `draft`: new and corrected items wait at `/admin` until the admin releases them |

**Keys and texts** switch something on when they are set. All are empty by default:

| Setting | What it does |
|---|---|
| `RESEND_API_KEY` | Sends sign-in links by e-mail instead of printing them in the terminal, and tells the admin about new accounts. Needed at a public address |
| `EMAIL_FROM` | The sender of these e-mails. Without it Resend's test sender is used, which reaches only the owner of the Resend account |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Both together add "Continue with Google" |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Both together let Cloudflare check that a person starts as a guest or asks for a link |
| `PRIVACY_CONTACT` | Who runs the app, as shown on the privacy page and in the terms |

**Always needed:** `ADMIN_EMAIL` (this account becomes the admin), `BETTER_AUTH_URL` (the address of the app), `BETTER_AUTH_SECRET` and `DATABASE_URL`. `pnpm db:up` fills in all but the first.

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
