# 0014: A full day is everything there was to do

- Date: 2026-12-26
- Status: accepted

## Context

A full day needed all five parts. Some people never have all five: for some areas no coding example is written yet, and on some days nothing is due for review. They could not win a badge, a medal or a trophy, whatever they did, while Today still promised one.

Rewards are calculated from the finished parts, and nothing is stored for them. What there was to do on a day in the past, however, cannot be found out later: content is added every morning, and areas and levels change.

## Decision

- A day is full when all five parts are done, as before, or when nothing else was left to do at the moment a part was finished.
- The second case is stored at that moment, in `daily_progress.is_full`. Everything else is still calculated.
- Nothing is changed for days before this. They count only with five parts.
- "Mark as read" and "Mark as done" can be undone on the same day. That takes the mark away again, because there is something to do, unless another item of the same kind still keeps the part done. Guests cannot undo: they could finish one item after the other and get round their one a day (ADR 0012).

## Alternatives

- Calculating it for past days too: this would hand out or take away rewards depending on today's content.
- Always five parts, with a hint which one is missing: honest, but no help for somebody whose area has no such content.
- Marking the day when Today is opened: switching off areas would then be enough for a badge.

## Consequences

What is written later in the day does not take a badge away. Whoever switches off areas before the last part gets the badge for less; it is a reward for oneself only, and the leaderboard counts none of this. If a set is finished after midnight, the day before needs all five parts, because what it had to offer is not known any more.
