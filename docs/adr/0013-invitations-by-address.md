# 0013: Invitations are addresses in the database

- Date: 2026-12-26
- Status: accepted, adds to [0007](0007-settings-for-registration-and-drafts.md)

## Context

A few people should try the app while registration is closed. `REGISTRATION` knows only everybody or nobody.

## Decision

The table `invitation` holds the address and the day it ends, 30 days later. The admin fills it at `/admin/users`. Whoever proves to own such an address may register, by link or with Google. The hook that all ways to create an account pass through decides, as in ADR 0007, and checks the proof first: otherwise its answer would tell a stranger who is invited.

The app sends the invited person nothing. The admin tells them. An invitation is deleted once it was used; those that have ended are deleted when somebody asks for a sign-in link.

`REGISTRATION` stays an environment variable: the page can let in single people, never everybody.

## Alternatives

- A secret link: it can be passed on, and needs a page and a token of its own. The sign-in link proves the address anyway.
- A list of addresses in the settings: every change needs a deployment, and addresses of other people would lie in the settings.
- An e-mail from the app: from an unknown sender it looks like spam, and it writes to people who have not asked for it.

## Consequences

The database holds addresses of people who have no account yet; the privacy page says so. A deleted account needs a new invitation while registration is closed.
