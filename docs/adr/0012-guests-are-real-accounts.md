# 0012: Guests are accounts without an address

- Date: 2026-12-26
- Status: accepted

## Context

Visitors should be able to use the app without registering: with a name they cannot change, one of everything a day, and the way to an account that keeps their progress. Bots must not fill the database. Everything about progress hangs on a row in `user`.

## Decision

A guest is a row in `user` with `is_anonymous`, made by the `anonymous` plugin of Better Auth. All services work for guests as they are; the limits are in the services, not only on the pages:

- one tutorial, coding example and system design a day, and only the next one can be opened
- one review and one mixed practice a day, without more questions
- no place on the leaderboard, so that nobody fills it with accounts that cost nothing
- no reports, because Claude reads them, and no influence on what is written next

When a guest registers in the same browser, `keepProgress` moves everything to the new account. An account that was used before stays as it is.

Cloudflare Turnstile checks that a person starts as a guest or asks for a sign-in link. 20 guests a day may come from one network. Guests whose session has ended are deleted when the next guest starts.

`GUESTS` switches it on. A public address then needs the Turnstile keys and `PRIVACY_CONTACT`, or the app does not start.

## Alternatives

- Fixed samples without saving anything: less to protect, but no points, streak or reason to come back.
- Progress in the browser: every rule would exist twice, and the answers would have to leave the server.
- Vercel BotID: invisible and without another account, but its free level only looks for simple bots.

## Consequences

Whoever deletes the cookie is a new guest with a new day; the limit per network keeps that small. A guest who changes areas without finishing can look at more than one item. Without Cloudflare nobody can ask for a sign-in link, also not the admin; existing sessions go on, and removing both keys switches the check off. A link opened in another browser starts from zero. A new table with a `user_id` has to be added to `src/services/guests.ts` too.
