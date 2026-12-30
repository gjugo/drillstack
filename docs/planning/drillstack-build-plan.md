# Drillstack: build plan

**Tagline:** Learn it. Drill it. Own it.

Move the "Interview drill" Claude artifact to a full web app called Drillstack: Next.js on Vercel, Postgres, login, daily content written by scheduled Claude tasks, and later open registration with a leaderboard.

Written 23 December 2026 for Claude Code, version 3: all features are built and tested locally first; deployment to Vercel is the last phase. **Changed on 24 December 2026:** step 6a (online for you alone) comes right after phase 4, and phase 5 follows it. Work through the phases in this order. Each phase ends with something that runs, and has a "Done when" list to check before moving on.

## 1. Goal and scope

**Phases 0-5, on your computer:** all features: quiz, tutorials, coding examples, system designs, progress, rewards, MCP server, registration and leaderboard. Everything runs with Docker and `pnpm dev`; no cloud account is needed.

**Phase 6:** deployment to Vercel, production database, connection to the scheduled Claude tasks, and opening to other users.

**Later (section 6):** "Write now", a live AI feature that calls Claude while the user waits. Until then its button is visible but disabled and marked "Soon". "Ask a question" needs no call: it copies a prompt for the reader's own agent (ADR 0017). Simpler and longer explanations need no live call: they are written in advance. The app makes no Claude calls of its own and needs no Claude API key.

**Out of scope for now:** payments, native mobile apps, teams, users writing their own questions, languages other than English.

### What exists today

- One HTML file of about 216 KB with vanilla JavaScript. Data sits in the artifact's document database.
- Content on 23 December: 369 questions (19 of them open design prompts), 349 topics in 10 tracks, 31 tutorials, 5 of 45 planned coding examples, 3 of 24 planned system designs, 8 walkthroughs.
- Four scheduled Claude tasks write new content every morning; a fifth sends a reminder.
- Tracks: `ai`, `java`, `spring`, `quarkus`, `react`, `next`, `angular`, `design`, `security`, `seo`.

## 2. Architecture

```mermaid
flowchart TB
  U[Users: browser or phone] --> P
  T[Scheduled Claude tasks] -->|OAuth, admin only| M
  subgraph V[Next.js app on Vercel]
    P[Pages, Server Actions, API]
    M[MCP endpoint /api/mcp]
    S[Shared services: validation, scoring, content]
    P --> S
    M --> S
  end
  S --> D[(Postgres on Neon)]
```

The rule that keeps this simple: pages and MCP tools never touch the database directly. Both call the same service functions, so content is validated in one place and points are calculated in one place.

### Technology choices

| Area | Choice | Why |
|---|---|---|
| App | Next.js 16, App Router, TypeScript | Pages, API and MCP server in one deployment |
| Styling | shadcn/ui with Tailwind CSS | Accessible ready-made components whose code lives in our repository; themed with CSS variables, so section colours and dark mode carry over |
| Database | Postgres from Neon, via the Vercel Marketplace | Relational data, leaderboard queries, development branches |
| Database access | Drizzle ORM with SQL migrations | Close to SQL, typed, small |
| Login | Better Auth | Users stay in our own database; it can also act as the OAuth server for MCP |
| MCP server | Official MCP SDK v2 with `@better-auth/mcp` | Decided by the tests in phase 3, see ADR 0005 |
| Validation | Zod v4 | Same schemas for MCP input, forms and generated content |
| Tests | Vitest, PGlite for database tests, Playwright | PGlite runs real Postgres in the test process |

Check current versions and docs before installing. Do not rely on the names above for exact APIs.

### Rendering and caching

- Tutorials, coding examples and system designs are the same for everyone. Cache them with a tag per item and invalidate that tag when a save tool changes it.
- Home, sessions, progress and leaderboard position are per user. Never put them in a shared cache.

## 3. Database schema

Long structured content (tutorial sections, diagrams, code parts) stays as `jsonb`, validated by Zod. It is always read as a whole, so splitting it into tables brings nothing. Everything that is filtered, counted or joined gets real columns.

Better Auth creates its own tables (`user`, `session`, `account`, `verification` and the OAuth tables). Generate those with its CLI. The minimal `user` table below only shows what the other tables need.

```sql
-- created by Better Auth, shown for the foreign keys
CREATE TABLE "user" (
  id    text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name  text NOT NULL,
  role  text NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin'))
);

CREATE TABLE user_settings (
  user_id        text PRIMARY KEY REFERENCES "user" ON DELETE CASCADE,
  level          text NOT NULL DEFAULT 'senior' CHECK (level IN ('junior','mid','senior')),
  mode           text NOT NULL DEFAULT 'quiz' CHECK (mode IN ('quiz','flash')),
  timezone       text NOT NULL DEFAULT 'Europe/Zagreb',
  quiet          boolean NOT NULL DEFAULT false,
  nickname       text,                        -- unique index on lower(nickname)
  on_leaderboard boolean NOT NULL DEFAULT false,
  CHECK (NOT on_leaderboard OR nickname IS NOT NULL)
);

-- shared content --------------------------------------------------------

CREATE TABLE track (
  id       text PRIMARY KEY,
  title    text NOT NULL,
  position int  NOT NULL
);

CREATE TABLE topic (
  id        text PRIMARY KEY,                 -- 'java-17'
  track_id  text NOT NULL REFERENCES track,
  position  int  NOT NULL,                    -- reading order, not the number in the id
  title     text NOT NULL,
  focus     text NOT NULL DEFAULT '',
  level     text NOT NULL CHECK (level IN ('intro','basic','medium','advanced')),
  quiz_tags text[] NOT NULL DEFAULT '{}',
  UNIQUE (track_id, position)
);

CREATE TABLE tutorial (
  id         text PRIMARY KEY,                -- 'java-17' or 'java-17-p2'
  topic_id   text NOT NULL REFERENCES topic,
  part       int  NOT NULL DEFAULT 1 CHECK (part BETWEEN 1 AND 4),
  title      text NOT NULL,
  minutes    int  NOT NULL,
  body       jsonb NOT NULL,
  status     text NOT NULL DEFAULT 'live' CHECK (status IN ('draft','live','retired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (topic_id, part)
);

CREATE TABLE question (
  id          text PRIMARY KEY,
  topic_id    text NOT NULL REFERENCES topic,
  track_id    text NOT NULL REFERENCES track,
  tutorial_id text REFERENCES tutorial,       -- set when written from a tutorial
  tag         text NOT NULL,                  -- short topic name shown on the card
  type        text NOT NULL DEFAULT 'choice' CHECK (type IN ('choice','open')),
  level       int  NOT NULL CHECK (level BETWEEN 1 AND 3),
  prompt      text NOT NULL,
  prompt_hash text NOT NULL UNIQUE,           -- hash of the normalised text and code
  body        jsonb NOT NULL,                 -- answer, wrong options, why, about, doc, example, rubric
  status      text NOT NULL DEFAULT 'live' CHECK (status IN ('draft','live','retired')),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX question_topic_idx ON question (topic_id) WHERE status = 'live';
CREATE INDEX question_track_idx ON question (track_id, level) WHERE status = 'live';

-- coding examples and system designs share one shape: planned first, written later
CREATE TABLE lesson (
  id         text PRIMARY KEY,                -- 'spring-01', 'gcp-02'
  kind       text NOT NULL CHECK (kind IN ('code','design')),
  track      text NOT NULL,                   -- content track, or 'gcp' / 'aws'
  category   text,                            -- system designs only: ai, business, data, classic
  position   int  NOT NULL,
  title      text NOT NULL,
  focus      text NOT NULL DEFAULT '',
  level      text NOT NULL,
  minutes    int,
  body       jsonb,                           -- null while it is only planned
  status     text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','draft','live','retired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status = 'planned' OR body IS NOT NULL),
  UNIQUE (kind, track, position)
);

-- per user --------------------------------------------------------------

CREATE TABLE track_choice (
  user_id  text NOT NULL REFERENCES "user" ON DELETE CASCADE,
  area     text NOT NULL CHECK (area IN ('quiz','tutorial','code','design')),
  track    text NOT NULL,
  position int  NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, area, track)
);

CREATE TABLE topic_choice (
  user_id  text NOT NULL REFERENCES "user" ON DELETE CASCADE,
  topic_id text NOT NULL REFERENCES topic,
  state    text NOT NULL CHECK (state IN ('off','priority')),
  PRIMARY KEY (user_id, topic_id)
);

CREATE TABLE content_done (
  user_id    text NOT NULL REFERENCES "user" ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('tutorial','code','design')),
  content_id text NOT NULL,
  done_on    date NOT NULL,                   -- the user's local date
  PRIMARY KEY (user_id, kind, content_id)
);

CREATE TABLE quiz_session (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      text NOT NULL REFERENCES "user" ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('daily','mix')),
  day          date NOT NULL,
  mode         text NOT NULL CHECK (mode IN ('quiz','flash')),
  required     int  NOT NULL,                 -- questions needed to finish the day's set
  completed_at timestamptz,
  UNIQUE (user_id, kind, day)
);

CREATE TABLE session_item (
  session_id  uuid NOT NULL REFERENCES quiz_session ON DELETE CASCADE,
  position    int  NOT NULL,
  question_id text NOT NULL REFERENCES question,
  options     text[],                         -- shuffled order as shown; null for open prompts
  PRIMARY KEY (session_id, position),
  UNIQUE (session_id, question_id)
);

CREATE TABLE answer (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     text NOT NULL REFERENCES "user" ON DELETE CASCADE,
  session_id  uuid REFERENCES quiz_session ON DELETE SET NULL,
  question_id text NOT NULL REFERENCES question,
  is_correct  boolean NOT NULL,
  points      int  NOT NULL CHECK (points >= 0),
  ranked      boolean NOT NULL,               -- counts for the leaderboard
  answered_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, question_id)            -- a double click cannot score twice
);
CREATE UNIQUE INDEX answer_ranked_once ON answer (user_id, question_id) WHERE ranked;
CREATE INDEX answer_ranked_time ON answer (answered_at) INCLUDE (user_id, points) WHERE ranked;

CREATE TABLE review_card (
  user_id     text NOT NULL REFERENCES "user" ON DELETE CASCADE,
  question_id text NOT NULL REFERENCES question,
  box         int  NOT NULL,
  due_on      date,
  right_count int  NOT NULL DEFAULT 0,
  wrong_count int  NOT NULL DEFAULT 0,
  last_on     date NOT NULL,
  PRIMARY KEY (user_id, question_id)
);
CREATE INDEX review_card_due ON review_card (user_id, due_on);

CREATE TABLE daily_progress (
  user_id     text NOT NULL REFERENCES "user" ON DELETE CASCADE,
  day         date NOT NULL,
  answered    int  NOT NULL DEFAULT 0,
  correct     int  NOT NULL DEFAULT 0,
  points      int  NOT NULL DEFAULT 0,
  review_done boolean NOT NULL DEFAULT false,
  mix_done    boolean NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, day)
);

-- operations ------------------------------------------------------------

CREATE TABLE content_import (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tool       text NOT NULL,
  content_id text NOT NULL,
  result     text NOT NULL CHECK (result IN ('created','updated','unchanged','rejected')),
  detail     text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
```

### Leaderboard query

No separate score table is needed at the start. Add one only if this query becomes slow.

```sql
SELECT s.nickname,
       sum(a.points)::int AS points,
       rank() OVER (ORDER BY sum(a.points) DESC) AS place
FROM answer a
JOIN user_settings s ON s.user_id = a.user_id AND s.on_leaderboard
WHERE a.ranked
  AND a.answered_at >= date_trunc('week', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
GROUP BY s.user_id, s.nickname
ORDER BY points DESC, s.nickname
LIMIT 50;
```

## 4. Rules to carry over

Port these from the `L` object and the functions around it in the artifact's script. Make them pure TypeScript functions in `src/domain` and write tests first.

**Points**

| | Level 1 | Level 2 | Level 3 |
|---|---|---|---|
| Quiz, right answer | 5 | 10 | 15 |
| Flashcard, "Knew it" | 3 | 5 | 8 |

- Open design prompt: 3 points per rubric point ticked; it counts as right from 60 % of the points.
- Finishing the daily review: 20 bonus points, once a day.

**Spaced repetition** (`nextCard`): a wrong answer returns the next day (box 1). The first right answer on a new question goes to box 3. After that each right answer moves one box up, to at most 5. Boxes 2, 3, 4 and 5 return after 3, 7, 21 and 60 days.

**Daily review** (`review`): 10 questions, only from topics whose tutorial the user has read, plus one open prompt when a read topic has one. Up to 60 % are due cards; the rest are unanswered questions spread over the read topics, priority topics first, then old ones to refresh. "More" adds 5.

**Mixed practice** (`pick`): 10 questions from all chosen tracks, plus one open prompt. Up to half are due cards.

**Next tutorial** (`tutPick`): priority topics first, with extra parts 2 to 4; at least every second tutorial comes from them while any are left.

**Streak:** consecutive days with a finished daily review. A day belongs to the user's own time zone.

**Rewards:** a full day has all five sections: tutorial, daily review, mixed practice, coding, system design. A full day earns the weekday's badge. Medals for full days in a week: 3 bronze, 5 silver, 7 gold. Trophies for full days in a month: 10, 18 and 25.

### New rules for fair scoring

- The server chooses the questions, shuffles the options and stores them in `session_item`. The browser never gets the right answer, the explanation or the rubric before the user has answered or asked to see them.
- The browser sends only the session, the question and the chosen option. The server calculates points.
- One transaction writes `answer`, `review_card`, `daily_progress` and, if it was the last question, `quiz_session.completed_at` and the bonus. A repeated request returns the first result.
- `ranked` is true only for multiple-choice questions in quiz mode, on the user's first attempt at that question. Flashcards and open prompts score themselves, so they count for personal points but never for the leaderboard.

## 5. MCP server for the daily refill

The scheduled tasks connect to `https://<domain>/api/mcp` as a custom connector in Claude. Requests come from Anthropic's cloud, so your computer does not need to be on.

| Tool | Purpose |
|---|---|
| `get_content_status` | Counts per track and what is missing next, per content type |
| `get_examples` | One or two finished items of a type, as the standard for style and depth |
| `get_content` | One item with its version and the explanations written for it, to explain it or to correct a text |
| `find_similar_questions` | Existing questions on a topic, to avoid repeats |
| `save_questions` | 1 to 20 questions; each is accepted or rejected on its own, with a reason |
| `save_tutorial` | One tutorial |
| `save_code_example` | One coding example |
| `save_system_design` | One system design, with diagrams and table models |
| `save_explanations` | 1 to 10 texts for the help buttons (section 6) |
| `retire_content` | Hide an item; nothing is ever deleted through MCP |

**Rules for all save tools**

- Validate with Zod, then check the content: the topic exists; exactly 3 different wrong options and none equal to the answer; links are `https`; every id used in a diagram exists; no two boxes share a cell; plain text outside code.
- Return clear messages such as `question 4: wrong options must be different`, so Claude can correct the item and try again.
- Saving the same id with the same content returns `unchanged`. Existing content changes only with `replace: true`.
- Write one `content_import` row per item. An admin page lists the last 14 days.
- Items go `live` at once, also with other users. With `NEW_CONTENT=draft` they wait for a one-click release in the admin page.

**Access**

- OAuth, admin only. Check `role = 'admin'` in every tool call, not only at login.
- Claude does not support OAuth without a user (`client_credentials`). A fixed key in a request header is in beta and only offered to some organizations, so do not plan on it.
- Claude identifies itself through a Client ID Metadata Document or dynamic registration. Prefer the first; do not leave open registration on without limits.
- Redirect address to allow for the Claude apps: `https://claude.ai/api/mcp/auth_callback`.
- An unauthenticated call must answer `401` with a `WWW-Authenticate` header that points to the protected resource metadata.

**What the refill follows**

Today the tasks follow one user's reading (`want` lists). With several users that no longer works. `get_content_status` therefore ranks by catalogue gaps: topics that a user has marked as priority or will reach next, then topics in list order without a tutorial, then topics with fewer than 5 questions. It returns totals only, never names or data of users.

## 6. Help beyond the content

**Written in advance (ADR 0015).** Claude writes these texts through the MCP server, and the app shows them on a tap. An item without a text has no button.

| Button | Where | Text |
|---|---|---|
| Simplify | Open and design questions, after the answer | The answer in simple words |
| Walk me through it | Open, design and level 3 questions after the answer, and tutorials | Screens with diagrams, sequences and table models |
| Explain more simply, More details | Steps of coding examples and system designs | Simpler or longer version of one step |
| Practise it yourself | Open design questions, from `/design` and after the answer | The question in the phases of an interview, with hints, a reference answer and points for each level (ADR 0018) |

**Asked elsewhere (ADR 0017).** "Ask a question" is on answered questions, missed questions in the result, tutorials, coding examples and system designs. The reader writes a question and copies a prompt that has the open item in it, then goes on in Claude, ChatGPT or another agent.

- The prompts are pure functions in `src/domain` (`ask-prompt.ts`, `ask-lessons.ts`). The question stays in the browser: it is not sent, stored or logged.
- The text of a tutorial or lesson is fetched when the dialog opens, through `src/services/ask.ts` with the access rules of the page.
- The texts written in advance and everything about the user stay out of the prompt, except what they answered to this question.

**Live AI features: later.** Build only the disabled button.

| Button | Where it appears now, disabled | Later |
|---|---|---|
| Write now | Topics without a tutorial, planned lessons | Writes the item at once; until then the morning tasks do it |

**Still included:** the steps of coding examples and system designs, with their diagrams and table models. They are finished content written by the scheduled tasks and need no live call.

**How the disabled buttons work**

- One component, `SoonButton`, used everywhere. No placeholder routes and no dead code behind it.
- Look: `outline` variant with a dashed border and muted text, the feature's icon, and a small "Soon" `Badge` inside the button. It must look different from a button that is disabled only for the moment, such as "Next" before an answer.
- Behaviour: a native `disabled` button cannot be focused, so its hint would be lost on the keyboard. Use `aria-disabled="true"`, keep it focusable, and let a click or tap open a short `Popover`: "Write now is coming later." Do not rely on a tooltip alone, since phones have no hover.
- Readable in light and dark: text contrast at least 4.5:1. Do not simply lower the opacity.
- At most one row of them per screen, below the active buttons, so that they never compete with "Next question".
- One file, `config/features.ts`, lists the features and their state (`soon` or `live`).

**When they are built**

- Add a table `ai_usage` for daily limits per user.
- Call the Claude API only on the server, stream the answer, and set a monthly spending limit in the Claude Console.

## 7. Styling with shadcn/ui and Tailwind CSS

**Setup:** `create-next-app` with Tailwind, then `pnpm dlx shadcn@latest init` with CSS variables switched on. Add components one at a time with `pnpm dlx shadcn@latest add <name>`. They are copied to `components/ui` and belong to us.

**Colours:** use the semantic tokens (`background`, `foreground`, `primary`, `muted`, `destructive`). Add one pair per section, define it in `:root` and `.dark`, and expose it in `@theme inline` as `--color-section` and `--color-section-foreground`.

| Section | Light, text on it | Dark, text on it |
|---|---|---|
| Daily review | `#2346c8`, `#ffffff` | `#8ea7ff`, `#0d1530` |
| Tutorials | `#0a6c7c`, `#ffffff` | `#4fc3d6`, `#06262c` |
| Mixed practice | `#7434a6`, `#ffffff` | `#c79bf0`, `#25103a` |
| Practical coding | `#ad4508`, `#ffffff` | `#ff9a5c`, `#361400` |
| System design | `#a3215c`, `#ffffff` | `#ff8cb8`, `#3a0a20` |

The layout of a section sets `data-section="review"` and so on, and that attribute sets `--section`. Components then use `bg-section` and `text-section` and never know which section they are in.

**Which component for what**

| Part of the app | shadcn/ui |
|---|---|
| Section cards on the home page | `Card`, `Badge`, `Button` |
| Answer options | `RadioGroup`, styled as large tappable rows |
| Rubric of open prompts | `Checkbox`, `Label` |
| Topic picker with priorities | `Accordion`, `Checkbox`, `Toggle` |
| Day, week, month, rewards | `Tabs` |
| Level, mode, tracks | `Select`, `ToggleGroup`, `Switch` |
| Setup and code blocks | `Collapsible`, own code block with copy button |
| Settings on a phone | `Drawer` or `Sheet` |
| Leaderboard, admin lists | `Table`, `Pagination` |
| Forms | `Input` with field and error components |
| Messages and loading | `Sonner`, `Skeleton`, `Alert` |

**Own components:** progress rings, badges, medals, trophies, stars, architecture diagram, sequence, table model. Draw them as SVG with the same tokens.

**Rules**

- Tailwind classes and tokens only: no second component library, no fixed colours inside components.
- Change the look through tokens or variants, not by overriding classes at every use.
- Dark mode follows the system and can be switched by hand.
- Animations stop when the system asks for reduced motion.
- Touch targets at least 44 px high; every screen works at 390 px without sideways scrolling, except inside diagrams and code.

## 8. Project structure

```text
src/
  app/
    (public)/            landing, sign in, privacy
    (app)/               home, review, mix, tutorials, coding, design, rewards
    admin/               imports, drafts, users
    api/mcp/route.ts
  domain/                scoring, review, picks, streak, rewards (pure functions)
  content/               Zod schemas for each content type
  services/              the only code that uses the database
  db/                    Drizzle schema and migrations
  components/
    ui/                  shadcn/ui components
    soon-button.tsx      disabled button for later features
    ...                  quiz, tutorial, diagram, sequence, table model, progress
  config/features.ts     state of each later feature
  config/site.ts         name, tagline, domain
compose.yaml             local Postgres
scripts/import.ts        loads the export of the artifact
seed/                    exported JSON files, not committed if the repository is public
reference/               HTML of the artifact, to look up old behaviour
tests/
```

Environment variables: `DATABASE_URL`, `DATABASE_URL_UNPOOLED` (migrations), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `ADMIN_EMAIL`.

### Databases per environment

| Environment | Database |
|---|---|
| Your computer | Postgres in Docker |
| Automated tests | PGlite inside the test process, no Docker needed |
| Production | The main Neon database |

Use the standard `pg` driver with Drizzle, not Neon's own serverless driver. The same code then runs everywhere, and only `DATABASE_URL` changes.

### Local development

`compose.yaml`:

```yaml
services:
  db:
    image: postgres:17   # use the same major version as the Neon project
    ports: ["5432:5432"]
    environment:
      POSTGRES_USER: drillstack
      POSTGRES_PASSWORD: drillstack
      POSTGRES_DB: drillstack
    volumes: [db:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U drillstack"]
      interval: 2s
      retries: 20
volumes:
  db:
```

From version 18 on, the Postgres image expects the volume at `/var/lib/postgresql` instead. If port 5432 is taken, use `"5433:5432"` and change the port in `.env.local`.

`.env.local` (never committed; `.env.example` lists the names):

```text
DATABASE_URL=postgres://drillstack:drillstack@localhost:5432/drillstack
DATABASE_URL_UNPOOLED=postgres://drillstack:drillstack@localhost:5432/drillstack
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=<openssl rand -base64 32>
ADMIN_EMAIL=<your e-mail>
```

| Script | What it does |
|---|---|
| `pnpm db:up` | `docker compose up -d --wait`, then the migrations |
| `pnpm db:seed` | Runs `scripts/import.ts` on the files in `seed/` |
| `pnpm db:reset` | `docker compose down -v`, then `db:up` and `db:seed` |
| `pnpm db:stop` | Stops the container and keeps the data |

`db:reset` must refuse to run when `DATABASE_URL` does not point to `localhost`. Migrations for production run in the deployment, never from a laptop.

## 9. Phases

### Phase 0: preparation ✅

**Finished** (PR 1).

- [x] Create the repository `drillstack`, Next.js app, linting, Vitest and Playwright.
- [x] Set up shadcn/ui and the tokens from section 7, with one test page that shows buttons, cards, `SoonButton` and all five section colours in light and dark.
- [x] Local database from section 8: `compose.yaml`, `.env.example` and the `db:` scripts.
- [x] Unpack `drillstack-export.zip` into the project: `seed/` holds the artifact's data (one JSON file per document, counts in `manifest.json`), `reference/` its HTML. Add `seed/cards` and `seed/progress` to `.gitignore`; they are personal.
- [x] Add a short `CLAUDE.md`: this plan, the commands, and the rule that only `services/` uses the database.

**Done when:** on a fresh checkout `pnpm db:up` and `pnpm dev` start the app and show the test page, and tests run in CI.

### Phase 1: database, login, import ✅

**Finished** (PR 1).

- [x] Drizzle schema and first migration from section 3.
- [x] Better Auth with sign-in by e-mail link. Locally the link is printed in the terminal instead of being sent. Only `ADMIN_EMAIL` may register for now.
- [x] Zod schema per content type, checked against every exported document.
- [x] `scripts/import.ts`: safe to run repeatedly, reports counts and rejected items.
- [x] Leave `walks` out of the import, but keep the export.
- [x] Import your own progress: cards, read tutorials, finished lessons, days, points. Old answers were not stored one by one, so they never become ranked answers.

**Done when:** all exported questions are in the database or listed with a reason, a second import changes nothing, and total points and streak match the artifact.

### Phase 2: the app itself ✅

**Finished** (PR 2).

- [x] Domain functions from section 4, tests first.
- [x] Daily review and mixed practice, with scoring on the server.
- [x] Tutorials with topic picker, priorities and extra parts.
- [x] Coding examples and system designs, including diagrams, sequences and table models.
- [x] Day, week and month progress; badges, medals, trophies; stars and phrases; section colours; dark mode.
- [x] `SoonButton` in all places listed in section 6.
- [x] Read aloud with the browser's own speech function. The Claude voice is not available outside Claude.
- [x] Phone first: check every screen at 390 px and 900 px.

**Done when:** you can do a full day in the local app, also on your phone in the same Wi-Fi, a double click scores once, a tap on a "Soon" button only shows its hint, and the page source of an unanswered question does not contain the answer.

### Phase 3: MCP server ✅

**Finished** (PR 3).

- [x] One harmless tool behind OAuth first, called with the MCP Inspector and with Claude Code on your computer. This decides between `mcp-handler` and the official SDK.
- [x] All tools from section 5, with tests for valid, invalid and repeated input.
- [x] Draft the new prompts of the four content tasks in `docs/tasks/`. Keep the quality rules; replace only reading and saving, and drop anything about walkthroughs. Try each one by hand from Claude Code against the local server.

**Done when:** each of the four prompts saves one real item into the local database, and a deliberately broken question is rejected with a useful message.

### Phase 4: features for other users ✅

**Finished** (PR 4).

- [x] Registration with e-mail verification, behind a setting that keeps it closed.
- [x] A short start: choose tracks and level, then the first tutorial.
- [x] Data export and account deletion.
- [x] Draft and release flow for new content, and a "Report a problem" link on every question.
- [x] Rate limits on login and API.
- [x] Tests that one user can never read or change another user's data.

**Done when:** two test users work side by side locally, each sees only their own progress, and a deleted account leaves nothing behind.

### Phase 5: leaderboard ✅

**Finished** (PR 9).

Comes after step 6a. The board only matters once other people use the app.

- [x] Nickname and opt-in; off by default.
- [x] This week, this month and all time, with your own place always shown.
- [x] Weekly board as the default, so that new users have a chance.
- [x] Simple checks for cheating: answers under one second, unusual numbers per day.
- [x] A script that creates test users and answers, for local use only.

**Done when:** the board is right for the test users, and repeating a question, flashcards and open prompts do not change it.

### Phase 6: deployment to Vercel and production

Step 6a comes before phase 5; work through the other steps in order after it.

**Decided on 24 December 2026, address and e-mail updated on 26 December 2026**

| Topic | Decision |
|---|---|
| Hosting | The personal Vercel account on the Hobby plan, not the second account used for another website. The CLI keeps a separate login for it: `vercel --global-config ~/.vercel-drillstack`. Check `vercel whoami` before every change |
| Deployments | The project is connected to the GitHub repository: a merge to `main` goes to production. Pull requests get no preview since 29 December 2026, see `docs/deployment.md`. Do not import the repository into Vercel before the 6a code is merged |
| Address | `https://drillstack.eonideas.hr` since 26 December 2026. The free address `drillstack-app.vercel.app` sends its visitors on to it since step 6f |
| E-mail | Resend, sending from `drillstack.eonideas.hr` (`EMAIL_FROM`) since 26 December 2026. Without `EMAIL_FROM` the app uses `onboarding@resend.dev`, which delivers **only to the address of the Resend account itself** |
| E-mail limits | Free plan: 100 e-mails a day, 3,000 a month, 3 domains |
| Database limits | Neon's free plan: 10 branches, see `docs/deployment.md` |
| API key | Stored only in Vercel as a secret, never in the repository or in a chat |

Registration was meant to stay closed until the open points of step 6d are done. The owner opened it earlier, on 26 December 2026.

**6a. Go live for you alone**

- [x] Vercel login for the personal account, and `ADMIN_EMAIL` equal to the address of the Resend account.
- [x] Vercel project and Neon database, both in Frankfurt, with a separate database branch for previews.
- [x] Production secrets in Vercel, different from the local ones. Migrations run as part of the deployment.
- [x] Sign-in links through Resend. The sender is a setting, so that the change to our own domain needs no code. Locally the links are still printed in the terminal.
- [x] Google sign-in with the production address. On since 26 December 2026; the OAuth client has the redirect address `https://drillstack.eonideas.hr/api/auth/callback/google`, and its two values are in Vercel for production only.
- [x] Tell Better Auth which header holds the real client address (`advanced.ipAddress`), and check that a forged `x-forwarded-for` does not get around the sign-in limits (ADR 0008).
- [x] Security headers, error tracking, and an alert when the site is down.
- [x] Import the content into production with an explicit `--target production` switch that asks for confirmation.

**6b. Connect the scheduled tasks**

- [x] Add `https://<address>/api/mcp` as a custom connector in Claude and sign in as admin.
- [x] Give the four content tasks their new prompts: four new cloud tasks, described in `docs/tasks/README.md`.
- [ ] Run old and new side by side for a few days. The first automatic runs of all four tasks on 26 December 2026 saved everything on the first try.
- [ ] Do a last export and import of content and your progress, stop the old tasks, and point the reminder to Drillstack.

**6c. Prove that production is safe**

- [x] Restore of the database: closed **without a rehearsal**, by the owner's decision on 25 December 2026. The steps are in `docs/deployment.md`, taken from Neon's documentation and not tried. Neon's free plan keeps only 6 hours of history.
- [x] Rollback of a deployment: closed **without a rehearsal**, by the owner's decision on 25 December 2026. The steps are in `docs/deployment.md`, not tried.
- [x] Test all screens on a real phone, and check loading times. Done on 25 December 2026: public pages answer in about 0.1 s, the first visit after a pause takes about 1 s.

**6d. Open to other users**

- [x] Domain: `drillstack.eonideas.hr`, a subdomain that the owner already has (decided on 26 December 2026). App stores and trademarks were not checked.
- [x] Prepare the domain: DNS records, Vercel with a valid certificate, and the sender verified in Resend.
- [x] Move to the domain: `BETTER_AUTH_URL` and the sender (`EMAIL_FROM`) changed in Vercel, Claude connected again at the new `/api/mcp`, and the four tasks and the uptime check point to the new address (26 December 2026).
- [x] Send visitors of the free address on to the new one, because they cannot sign in there. Part of step 6f.
- [ ] Privacy page and terms. Users in the EU mean GDPR applies; have the texts checked. The privacy page is there, and so is a first draft of the terms (26 December 2026), but nobody qualified has checked either yet. More urgent since registration is open.
- [x] Protection against bots at registration: Cloudflare Turnstile, for guests and for sign-in links. It works once its keys are set.
- [x] Visitors can use the app without registration (changed on 25 December 2026, instead of fixed samples). They get a funny name that they cannot change and one of everything a day; they see the leaderboard but are not on it. Registering keeps their progress and lifts the limits. ADR 0012.
- [x] Switch guests on in production: Cloudflare keys, `PRIVACY_CONTACT` and `GUESTS=open` in Vercel. On since 26 December 2026.
- [x] Overview of users for the admin, see step 6e.
- [x] Landing page: the start page explains the app and lets visitors begin as guests (26 December 2026).
- [x] New content goes live without approval (decided on 26 December 2026). Approval stays an option: `NEW_CONTENT=draft` in Vercel and a new deployment, then the admin releases new and corrected items at `/admin`.
- [ ] Move from Vercel Hobby to Pro if there is anything commercial about it; Hobby is for personal, non-commercial use only.
- [x] Open registration: `REGISTRATION=open` in Vercel since 26 December 2026, by the owner's decision without inviting three people first. Invitations (step 6f) are needed only if it is closed again.

**Done when:** three mornings in a row bring new content without help, and three other people have used it for a week with their reports fixed.

**6e. Overview of users for the admin** (planned on 26 December 2026)

A page `/admin/users` shows who uses the app: guests and registered users, when they came, and when they were last active. It only reads; blocking or deleting users is not part of it.

*What it shows*

- Two tabs, "Registered" and "Guests", each with its number. 50 rows per page, last active first.
- Registered: e-mail, name if there is one, "Admin" badge, registered on, last activity.
- Guests: the made-up name, started on, last activity. Never the made-up address.
- Times in the admin's own time zone. On a phone every row stays readable without scrolling sideways.

*Where the data comes from: no new column, no migration*

- Registered or started: `user.created_at`. A guest who registers gets a new row, so the date is that of the registration.
- Last activity: the latest of `session.updated_at`, `answer.answered_at`, `content_done.finished_at`, `quiz_session.completed_at` and `user.created_at`.
- Limits: a visit without an answer or finished item is exact only to about a day, because Better Auth renews a session at most once a day. Signing out deletes the session, so such a visit is then forgotten.
- Guests whose session has ended are deleted when the next guest starts. The page shows the guests of now, not how many there ever were.
- Alternative, not chosen: a column `last_seen_at`. More exact, but it needs a migration and a write during visits, and stores more about people.

*Work*

- [x] `listUsers` in `src/services/users.ts`, tests first: guests and registered apart, each source of activity wins once, somebody without any activity, order and pages. `user` and `session` store times without a time zone and the progress tables with one; a test compares them in a database that does not run in UTC.
- [x] Page `/admin/users` with its own role check (`requireAdmin`), like `/admin`; tabs "Content" and "Users" connect the two, and the settings link to both. The `loading.tsx` of the app is the `<Suspense>` around it.
- [x] Privacy page: say that the admin sees who registered, when, and the last activity.
- [x] E2E: the admin sees a new user and a guest in the right tab; a normal user and a guest get "Not found". Add the page to `layout.spec.ts` and `online.spec.ts`.
- [x] Reviews: `/simplify`, `/code-review xhigh --fix` (personal data), `/security-review`, then all tests. Entry in `CHANGELOG.md`; no ADR, as nothing in the architecture changes.

*E-mail about a new account* (added on 26 December 2026)

- [x] `ADMIN_EMAIL` gets an e-mail when somebody registers, by link, with Google or out of a guest account. Not for a new guest, and not for the admin's own account.
- [x] It holds the checked address and a link to the list, not the name, which is free text from a stranger. At most 20 a day, so that sign-in links keep their share of Resend's 100.
- [x] It is sent in the background: a problem with the mail never stops a registration.

**Done when:** the admin finds every current user and guest with both dates, nobody else can open the page, and a registration arrives by e-mail.

**6f. Invitations while registration is closed** (planned and built on 26 December 2026)

The admin enters an e-mail address under `/admin/users`. Its owner can then register, and registration stays closed for everybody else.

*How it works*

- A third tab, "Invited", has a field for the address and the list of open invitations, each with its last day and a "Remove" button.
- **The app sends no e-mail to the invited person.** The admin tells them personally, with the address of the sign-in page. A stranger's mail from an unknown app looks like spam, and the app does not write to people who have not asked for it.
- The invited person asks for a sign-in link as usual, or uses Google with the same address. Somebody who is a guest in that browser keeps their progress.
- An invitation is valid for 30 days and for one registration. It gives a normal account, never the admin role.
- An address that already has an account cannot be invited. Inviting an address again starts the 30 days anew.
- Removing an invitation stops a registration that has not happened yet, also with a link that was already sent. It does not touch an existing account.

*Where it is stored: one new table, one migration*

- Table `invitation`: `email` (lower case, primary key) and `expires_at`. No `user_id`, because there is no user yet. The migration only adds, so the old version keeps running during a deployment.
- Two places in `src/services/auth.ts` ask it: `mayEnter`, before a link is sent, and the hook that every new account passes through. The hook decides; the address must be verified there, as with open registration.
- The answer to a request for a link stays the same for every address, so nobody can find out who is invited.
- The invitation is deleted after the registration. If that fails, the registration still counts and the invitation ends by its date. Expired ones are deleted when somebody next asks for a sign-in link.
- Alternative, not chosen: a secret invitation link. It can be passed on, and it needs a page and a token of its own. An address is checked by the sign-in link anyway.
- Alternative, not chosen: a list of addresses in a Vercel setting. No migration, but every change needs a deployment, and addresses of other people would sit in the settings.

*Work*

- [x] Service `src/services/invitations.ts`, tests first: invite, list, remove, expiry, upper and lower case, an address that has an account already.
- [x] Sign-in, tests first: an invited address registers by link and with Google; one that is not invited, expired or removed does not; an unverified address does not; an invitation works once; an invited guest keeps their progress.
- [x] Tab "Invited" with its actions, which check the role themselves like all admin actions.
- [x] Sign-in page and guest note: "New accounts need an invitation for now" instead of "closed", and the hint to open the link in the same browser for every guest.
- [x] Privacy page: the address of an invited person is stored until they register or the invitation ends, and why.
- [x] Send visitors of `drillstack-app.vercel.app` on to the same page at the new address, in `next.config.ts`. Only for exactly this host, so that previews are not affected.
- [x] E2E: the admin invites, the invited person registers, a normal user and a guest cannot open the tab.
- [x] Reviews: `/simplify`, `/code-review xhigh --fix` (authentication, personal data), `/security-review`, then all tests. Entry in `CHANGELOG.md`; ADR 0013, which adds to ADR 0007.
- [x] In production: a new account registers, and the e-mail about it reaches the admin. Seen on 26 December 2026, with open registration, so without an invitation.

*Before the first invitation goes out*

- The terms exist, and somebody qualified has checked them and the privacy page.

**Done when:** an invited person can register while registration is closed, nobody else can, and the free address leads to the new one.

### Until phase 6 is reached

- Keep practising in the artifact. The existing scheduled tasks go on writing there, so no new content is lost.
- Progress in the local app is test data. Export again and run `pnpm db:seed` whenever you want fresh content locally.
- The artifact can be retired after 6b. Keep it for as long as you want its live AI buttons.

### Later: a shorter daily quiz, grouped by area

Wanted since 27 December 2026, not started.

- [ ] The daily quiz has **6 questions in all**, not 11. Today it is 10 (`setSize` in `src/services/quiz.ts`) plus one open prompt, so it becomes 5 plus the open prompt, or 6 without one.
- [ ] Questions of the same area come **one after another**: with 2 on Java, 2 on Next.js and 2 on system design, the reader sees both Java questions, then both on Next.js, then both on system design. The choice of questions stays as it is; only their order changes. The rule is a pure function in `src/domain/questions.ts`, tests first.
- [ ] Section 4 has the numbers of today and changes with it. So do the points: fewer questions give fewer points a day, also on the leaderboard.

To decide before starting:

- Does mixed practice, which has 10 plus one as well, get 6 too? Suggested: yes, the same size and order for both.
- Where does the open prompt go? Today it is last. Suggested: last in the group of its area, and that group last.
- With 6 a day, due cards pile up sooner. Suggested: keep "More" at 5 and look at the number of due cards after two weeks.

### Later: live AI features

See section 6. Start only after step 6b.

## 10. Risks and how to handle them

| Risk | Handling |
|---|---|
| OAuth between Claude and the MCP server is harder than expected | Settled: tested locally in phase 3, and the connection from the Claude app works since step 6b without a change |
| Deployment comes after phase 4, so cloud problems show up late | Use the same Postgres version, driver and migrations locally; run `next build` and `next start` in CI; keep no files on the server's disk |
| Only the owner can get sign-in links before there is a domain | Settled: the app sends from its own domain since 26 December 2026 |
| The database cannot be reached from many function instances at once | Use Neon's pooled address for the app and the direct one for migrations |
| Disabled buttons annoy users | One quiet row per screen, clear "Soon" label; hide them through `config/features.ts` if they disturb |
| Generated questions contain errors | Validation, links to official docs, report link, `retire_content` |
| Rules change by accident while porting | Tests that compare the new functions with the old ones on the same input |
| Days and streaks break across time zones | Store local dates, test midnight and the change to summer time |
| Phase 2 grows too large | Move screen by screen and use the app daily from the first one |

## 11. Decisions still open

Suggested defaults, so that work can start:

1. **Sign-in:** e-mail link locally, plus Google in production.
2. **Region:** Frankfurt for app and database.
3. **Content for other users:** all content is shared; nobody gets private content.
4. **Repository:** public since 24 December 2026; content and personal progress stay out of it.
5. **Domain:** the name is **Drillstack**, the tagline "Learn it. Drill it. Own it." The domain is `drillstack.eonideas.hr`, decided on 26 December 2026. App stores and trademarks (EUIPO, WIPO) are not checked yet. Keep name and tagline in one place, `config/site.ts`.
6. **Trying without registration:** decided on 25 December 2026, see step 6d: no samples, but guests with one of everything a day.

## 12. First instruction for Claude Code

```text
Read docs/planning/drillstack-build-plan.md completely. Do phase 0 and phase 1 only.
Before you write code, check the current docs of Next.js, shadcn/ui, Tailwind CSS,
Drizzle and Better Auth, and tell me where they differ from the plan.
Everything runs locally: do not set up Vercel or Neon. Do not build any live AI
feature; those buttons stay disabled (section 6). Work in small commits,
write tests for the import, and stop when the "Done when" list of phase 1 is met.
```

## Sources checked on 23 December 2026

- [Vercel: MCP server with Next.js](https://vercel.com/docs/mcp/build/nextjs)
- [Vercel: Postgres](https://vercel.com/docs/postgres)
- [Vercel: fair use and the Hobby plan](https://vercel.com/docs/limits/fair-use-guidelines)
- [Claude: authentication for connectors](https://claude.com/docs/connectors/building/authentication)
- [Better Auth: MCP plugin](https://better-auth.com/docs/plugins/mcp)
- [shadcn/ui: Next.js](https://ui.shadcn.com/docs/installation/next) and [theming](https://ui.shadcn.com/docs/theming)
