# 0009: Resend sends the sign-in links and the error reports

- Date: 2026-12-24
- Status: accepted

## Context

Online, sign-in links have to arrive by e-mail, and somebody has to notice errors and outages. There is one user and no domain of our own yet.

## Decision

Resend, called with one `fetch` and no extra package. `RESEND_API_KEY` switches it on; without the key the links are printed, and the app refuses to run at a public address. The sender is the setting `EMAIL_FROM`.

The same service tells the admin about server errors in production (`src/instrumentation.ts`): once an hour for the same error, ten a day in total. The mail holds the kind of error, the route and the digest to find it in the log, but not the message, which may contain values. An outage is noticed from outside: a GitHub workflow calls `/api/health` every 30 minutes, and GitHub mails the owner when that fails.

Google sign-in is the second way in. Its tokens are thrown away, because it is only asked who somebody is.

## Alternatives

- Sentry or a similar service: better details and grouping, but one more account and company that sees data. Worth another look when other people use the app.
- An uptime service: more precise than GitHub, whose schedule can be late, but one more account.

## Consequences

`onboarding@resend.dev` delivers only to the address of the Resend account, so `ADMIN_EMAIL` must be that address until there is a domain. Better Auth catches errors of its own routes and only logs them; they do not arrive by mail. GitHub switches scheduled workflows off after 60 days without a change in the repository.
