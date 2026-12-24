# 0002: The browser gets an answer only after it was given

- Date: 2026-12-24
- Status: accepted

## Context

The old app held all answers in the page and scored in the browser. Points will count for a leaderboard, so neither may stay.

## Decision

An open question is sent without its answer, explanation or rubric. The shuffled options are stored with the session, and an answer is an index into them. Asking for the solution of a flashcard or open prompt is recorded in `session_item.revealed_at`; a question revealed earlier never becomes a ranked answer. All changes of one user take a lock on the user row, and a unique key allows one answer per question and session.

## Alternatives

Sending the answer encrypted or hashed: with four options it can be guessed at once.

## Consequences

Every answer needs the server, so there is no offline mode. A double click or a second tab cannot score twice.
