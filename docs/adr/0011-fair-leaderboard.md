# 0011: The leaderboard is optional and counts first answers only

- Date: 2026-12-25
- Status: accepted

## Context

A leaderboard shows something about people to others, and it is only fun if points mean the same for everybody. Flashcards and open prompts are judged by the users themselves.

## Decision

- Nobody is on the board without choosing a nickname. Leaving deletes the nickname. The board gives out nicknames, points and places, never an id or an e-mail address.
- It counts `answer.ranked`: the first answer to a multiple-choice question in quiz mode. Earlier ones count too when somebody joins later.
- Two simple checks. The server notes when it first shows a question (`session_item.shown_at`); an answer less than a second later is not ranked. Neither is one after 100 ranked answers in 24 hours. Both still earn personal points, and nobody is accused of anything.
- Weeks and months start at midnight UTC, the same moment for everybody. Streaks and stars go on using each user's own time zone.
- Nicknames have only digits and the letters A to Z, also with accents, plus a few like Đ, Ł and ß. They are unique without regard to case. This keeps out look-alikes from other alphabets; a capital I and a small l can still look the same.

## Alternatives

- A table with scores: faster to read, but a second truth to keep right. The query uses an index and can be replaced if it becomes slow.
- The local week of each user: the week would end at a different moment for each of them.
- Blocking accounts that look like scripts: too hard for a check this simple.

## Consequences

A script that waits a second and stays below 100 a day is not noticed. Somebody with two accounts can look up answers with one and use them with the other. Whoever answers too fast loses the ranked points of that question for good, because it is no longer new.
