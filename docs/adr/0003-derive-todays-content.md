# 0003: Today's tutorial and lesson are derived, not stored

- Date: 2026-12-24
- Status: accepted

## Context

The app proposes one tutorial, one coding example and one design a day. Topics, priorities and content change at any time.

## Decision

There is no table of assignments. `nextContent` picks the proposal from what the user has finished, the chosen tracks and the priorities.

## Alternatives

A row per user and day: stable, but it needs a job or a write while reading, and goes stale when the user changes a topic.

## Consequences

A changed choice shows immediately. The proposal may change during the day, and past proposals are not known.
