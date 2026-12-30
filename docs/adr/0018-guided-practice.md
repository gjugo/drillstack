# 0018: Guided practice of a design question

- Date: 2026-12-30
- Status: accepted

## Context

An open design question has one field for notes, one model answer and one checklist. That trains knowledge, not the interview: there a candidate goes through requirements, data, interfaces, the design and the hard problems, against the clock, and is measured by the level they apply for. Other products give feedback on each step with live AI, which ADR 0015 rules out.

## Decision

- A new variant `guided` in the table `explanation`, for the same questions as `breakdown`. For each phase it holds a prompt, hints, a reference answer, perhaps a diagram, and points that are each marked mid, senior or staff. Versions, drafts, hiding and the queue work as for the other variants.
- Readers judge themselves, as with every open question. The app says "by your own judgement" and never calls it feedback. A level is reached from 60 % of its points, together with all levels below it.
- The table `practice` keeps one row for each attempt: the notes, the time and the ticks of every phase as JSON. A user has at most one open attempt for a question. Notes are stored here, unlike in the quiz, because forty minutes of work must survive a closed tab. They are in the export, move along when a guest registers, and go with the account.
- The answer and the points of a phase leave the server only when the reader asks for that phase, and a phase opens only when the one before it is finished. Prompt and hints come together.
- Showing the answer copies its points into the attempt. A text that is replaced later changes neither what was ticked nor an old report. If the question itself is corrected, an open attempt ends: the notes stay readable, and the reader can start again.
- It is an extra: no points, no streak, no part of a full day, nothing on the leaderboard. Ticks that nobody checks would otherwise be the cheapest points in the app.

## Alternatives

- **Feedback by a live model:** needs a key, a budget and limits, and what ADR 0015 says still holds.
- **Reusing the breakdown and the rubric:** nothing new to write, but neither has phases, hints or levels.
- **One row for each phase:** the usual form, but nothing ever asks for a single phase, and every change already runs under a lock on the user.
- **A new kind of quiz:** quiz sets have points, repeat dates and a place in the day, all of which would need exceptions.

## Consequences

All open design questions join the queue once more, so other explanations wait longer. The app stores free text about people for the first time apart from reports; the privacy page says so. The levels are only as good as the marks of the points, so the first texts have to be read by a person.
