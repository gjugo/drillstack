# 0007: Two settings decide who may register and when content is visible

- Date: 2026-12-24
- Status: accepted

## Context

Other people will use the app later. Until then only the admin may sign in, and new content should be visible at once.

## Decision

`REGISTRATION` (`closed` or `open`) and `NEW_CONTENT` (`live` or `draft`) are environment variables. Both default to what one user needs.

The verified `ADMIN_EMAIL` becomes the admin, every other new account a normal user. The rule is in the hook that all ways to create an account pass through. In draft mode a corrected item goes back to draft as well, because nobody has read the new text yet. Hidden items stay hidden.

## Alternatives

- Settings in the database with a page to change them: more code, and a mistake in the page could open registration.
- Always drafts: one more step every morning for a single user.

## Consequences

A change needs a restart. A corrected item disappears for readers until it is released. Changing `ADMIN_EMAIL` does not change the role of existing accounts. Inviting single people while registration is closed is not possible yet; phase 6 needs it.
