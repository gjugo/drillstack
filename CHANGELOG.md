# Changelog

One dated entry of 2–3 lines per implementation, newest first.

## 2027-01-01: Motion and polish

Today shows the week as cells, with points and streak as figures, and gold runs across DRILL once when the day becomes full. A quiz result has one cell for each question, a new badge is put together from five cells, and the start page moves as it loads and scrolls.
"Quiet" switches the gold off, and with reduced motion nothing moves. No migration and no new settings.

## 2026-12-30: Guided design practice

Open system design questions with a `guided` text can be practised at `/design/practice/[id]`: up to five phases with saved notes, hints, a reference answer and points to tick, then a report by phase and level (ADR 0018).
No points and no part of the day. Migration `0010` adds the table `practice`. Until the first text is written, readers see no change.

## 2026-12-29: Ask a question, in your own agent

"Ask a question" works on answered and missed questions, tutorials, coding examples and system designs: it copies a prompt with the question and the whole item, to paste into Claude, ChatGPT or another agent.
The app makes no LLM call and neither sends nor stores the question (ADR 0017). "Write now" stays "Soon".

## 2026-12-29: No more previews

Pull requests get no Vercel preview any more: nobody used them, and their database branches had filled Neon's free limit of 10, so every new one failed.
The nine old branches are deleted, and `docs/deployment.md` says what to check before turning previews on again.

## 2026-12-29: Design answers in four parts, for readers

"Show model answer" on an open system design question brings the four parts and "Simplify", before the score; they stay after it and are in "Worth another look".
Questions without a `breakdown` look and behave as before, and nothing of it leaves the server before the reader asks for the answer (ADR 0016).

## 2026-12-29: Design answers in four parts, as a component

`Breakdown` shows a model answer as tabs: architecture, deployment, flow and explanation, with "Simplify" as a toggle on the last one. The tabs (`ui/tabs.tsx`) are new and work with the arrow keys.
It is on `/styleguide` only, with made-up content. The quiz follows.

## 2026-12-29: Design answers in four parts, as content

Open system design questions can get a `breakdown`: architecture, deployment, flow and explanation, written through `save_explanations` and listed in the queue (ADR 0016).
Drafts can be read on `/admin`. Readers see no change yet; the page follows. Migration `0009` allows the new variant.

## 2026-12-28: Written explanations can be read again

`get_content` also returns the explanations saved for the present version of an item, with their status (live, draft or hidden).
Until now nobody could correct one sentence through the MCP server without writing the whole text again.

## 2026-12-28: Explanations that fit a phone

The prompt for the explanations limits code lines in walkthroughs to 37 characters and keeps the texts in sequence diagrams short, so that new ones need no sideways scrolling.
The fifth daily task, "Drillstack explanations" at 07:15, is set up with this prompt.
The tests close their databases now and need less than half the memory; the CI job had stalled in them.

## 2026-12-27: Explained once more, without an API

"Simplify", "Walk me through it", "Explain more simply" and "More details" work where a text was written. Claude writes the texts in advance through two new MCP tools, `get_content` and `save_explanations`; the app still makes no Claude call (ADR 0015).
New table `explanation`; a corrected item loses its old text and returns to the queue. `pnpm db:seed` imports the 8 walkthroughs of the old app, and `docs/tasks/explanations.md` is the prompt for a fifth daily task.

## 2026-12-26: The answer teaches, and nothing is finished by accident

After an answer the reason comes first and into view; the result lists what was missed. "Mark as read" waits for the end of the text and can be undone, a self-score of nothing has to be meant, and the keyboard keeps its place.
A first tutorial has questions, a full day is everything there was to do (ADR 0014, new column `daily_progress.is_full`), and a lesson reopens at its step.

## 2026-12-26: Registration is open

Anybody can create an account in production, by link or with Google, which is switched on there now. Both are settings in Vercel; the code is unchanged.
The plan and `docs/deployment.md` say so. Invitations stay for the time when registration is closed again.

## 2026-12-26: Screenshots in the README

The README shows the landing page and Today. The pictures are in `docs/images` and were taken with made-up content.

## 2026-12-26: The app answers every tap

The chosen answer is marked while the server checks it, and buttons, fields and tabs show that they are pressed, also on a phone.
On Today a letter of DRILL rises when its part has progressed. Transitions share one curve; `DESIGN.md` has the rules.

## 2026-12-26: Motion that explains or confirms

On the start page the days of the calendar light up in order after an answer. An area of the Library shows that it is being opened, and explanations, folds and "Read" fade in.
Stars now come from the answer itself, for hard questions, comebacks, series and finished parts only; every reward gets its own.

## 2026-12-26: Terms, as a first draft

`/terms` says what guests and people with an account can expect and what is not allowed. The start as a guest, the sign-in page, the settings and the start page link to it.
Nobody qualified has checked the text yet.

## 2026-12-26: Invitations while registration is closed

The admin enters an address at `/admin/users`, and its owner can register within 30 days. The app sends them nothing. Reasons: `docs/adr/0013-invitations-by-address.md`.
Visitors of `drillstack-app.vercel.app` are sent on to the same page at the new address.

## 2026-12-26: The app in the look of the landing page

Every screen is redesigned, for phones first: Today shows the one thing to do next, the main button stays at the lower edge, and a finished part leads to the next one. Tutorials, coding and design are together in the Library, one area at a time.
The progress rings are gone. A review is only offered when something is due. `DESIGN.md` has the rules.

## 2026-12-26: A landing page

The start page explains Drillstack on one construction grid: DRILL in letters built from cells, a sample question with a calendar of its returns, the five parts of a day, the tracks and a way to start as a guest.
`PRODUCT.md` and `DESIGN.md` describe the product and the look. The images were made with OpenAI; each has its prompt in a `.json` file next to it.

## 2026-12-26: The admin gets an e-mail when somebody registers

It names the address and links to `/admin/users`, at most 20 a day. Guests are not reported until they register. The privacy page says so.

## 2026-12-26: Overview of users for the admin

`/admin/users` lists registered users and guests with the start and the last activity. The activity comes from sessions, answers and finished items, so nothing new is stored; the privacy page says who sees it.

## 2026-12-26: The app moved to drillstack.eonideas.hr, and guests are switched on

Sign-in, e-mail, Claude's connection, the daily tasks and the uptime check use the new address. `docs/deployment.md` has the steps for such a move. Visitors can now use the live app without an account.

## 2026-12-26: Using the app as a guest

Visitors start without an account, under a name such as "Sleepy Semaphore 42", and get one of everything a day. Registering in the same browser keeps their progress. Cloudflare Turnstile checks that they are people, and there is a privacy page.
`GUESTS`, the Turnstile keys and `PRIVACY_CONTACT` switch it on: `docs/deployment.md`. Reasons: `docs/adr/0012-guests-are-real-accounts.md`.

## 2026-12-25: How to restore the database and roll back a deployment

`docs/deployment.md` has the steps for a restore in Neon and a rollback in Vercel. They were not rehearsed, by the owner's decision.

## 2026-12-25: Step 6b, the daily tasks write to Drillstack

Claude is connected to the live app, and four cloud tasks save new content every morning. The old tasks run beside them until the last import.
`docs/tasks/README.md` describes the tasks, their environment and the connector.

## 2026-12-25: First security alerts

`drizzle-kit` brought an old `esbuild` with a known problem; an override in `package.json` replaces it. It can go once `drizzle-kit` no longer needs `@esbuild-kit`.
The CI workflow says that it only reads the repository.

## 2026-12-25: Settings for a public repository

`SECURITY.md` says how to report a security problem privately.
On GitHub, `main` changes only through a pull request with a green `check`, merged as a squash. Dependabot and code scanning are on, and workflows of outsiders need approval.

## 2026-12-25: Phase 5, leaderboard

A board for this week, this month and all time, with your own place always shown. Nobody is on it without choosing a nickname in the settings. Only first answers to multiple-choice questions count, and none that come in under a second or after 100 in 24 hours.
`pnpm db:test-users` fills the local board, `--remove` empties it. Reasons: `docs/adr/0011-fair-leaderboard.md`.

## 2026-12-25: A test for the error e-mails

The Content page has a button for the admin that causes an error on the server, to check that error e-mails arrive.
An error e-mail that could not be sent no longer uses up its hour, so the next test after a repair sends one.

## 2026-12-24: Daily limit for sign-in links

20 links a day from one network and 60 to one mailbox, instead of per hour, so that a stranger cannot use up the 100 e-mails a day of Resend's free plan.

## 2026-12-24: Step 6a, ready to go online

Sign-in links by e-mail through Resend, Google sign-in, error reports by e-mail, a health check, security headers, and settings for Vercel and Neon. Locally nothing changes: links are still printed.
How to deploy is in `docs/deployment.md`. `pnpm db:seed --target production` imports into the real database after a confirmation.

## 2026-12-24: Phase 4, features for other users

Registration (closed by default), first steps, data download, account deletion, reports on questions, drafts that the admin releases, and limits on sign-in and API.
`pnpm db:seed` now keeps what was corrected through the MCP tools. Run `pnpm db:up` once: there is a new migration.

## 2026-12-24: Phase 3, MCP server

Claude can read what is missing and save questions, tutorials, coding examples and system designs at `/api/mcp`, after the admin allowed it. `/admin` lists what came in.
The prompts of the four content tasks are in `docs/tasks`. Run `pnpm db:up` once: there is a new migration.

## 2026-12-24: Phase 2, the app itself

Daily review, mixed practice, tutorials with topic picker, coding examples and system designs with diagrams, scored on the server.
Week and month progress, badges, medals and trophies, read aloud, and `pnpm dev:phone` for a phone in the same Wi-Fi.
Run `pnpm db:up` once: there is a new migration.

## 2026-12-23: Phases 0 and 1

App scaffold with the design system, Postgres schema, sign-in by e-mail link for the admin only, and a repeatable import of the old app's content and progress.
The home page shows points and streak. Everything runs locally.
