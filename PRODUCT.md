# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Software developers who want to stay sharp. No interview has to be planned: they open the app for a short session a day, on a phone or a laptop, to keep what they know and to add to it. People preparing for a technical interview are the second audience.

## Product Purpose

Drillstack turns technical knowledge into a daily routine. A full day has five parts: a daily review, a tutorial, mixed practice, a practical coding example and a system design. It works when a developer comes back the next day and still knows what they learned weeks ago.

## Positioning

You read a topic first, then its questions join your daily review and return at growing intervals until they stick. A wrong answer is back the next day; after right answers a question returns after 7, 21 and 60 days.

## Operating Context

- Ten tracks: AI, Java, Spring, Quarkus, React, Next.js, Angular, system design, security and SEO.
- Three levels: junior, mid-level and senior. Quiz or flashcards.
- New content is written every morning by scheduled Claude tasks.
- Visitors can start as a guest: no account, one of everything a day, progress only in that browser and gone after 7 days without a visit.

## Capabilities and Constraints

- Points, streaks, a badge per weekday, medals for full days in a week, trophies for full days in a month (a full day is everything there was to do that day), and an optional leaderboard under a nickname.
- `GUESTS` and `REGISTRATION` can be switched off at run time. A page must not promise a start that is closed.
- Some open system design questions can be practised in the phases of an interview, with own notes, a reference answer and a report. Readers judge themselves; never call it AI feedback. It is an extra: no points, and not part of a full day.
- "Simplify", "Walk me through it", "Explain more simply" and "More details" show texts written in advance, and only where one exists. "Ask a question" copies a prompt with the reader's question and the open item, to paste into Claude, ChatGPT or another agent. The app itself answers nothing. "Write now" does not exist yet. Do not advertise a live AI feature.
- The real questions and tutorials are private. Public pages and this repository show examples written for them.
- English only.

## Brand Commitments

- Name: Drillstack. Tagline: "Learn it. Drill it. Own it."
- Five section colours, each with its own meaning: review blue, tutorial teal, mixed practice purple, coding orange, system design pink. The values are in `src/app/globals.css`.
- Voice: plain and short, with dry developer humour in small doses (`src/config/phrases.ts`).

## Evidence on Hand

The working app and its rules. There are no testimonials, customers, user numbers, ratings or prices; do not invent any.

## Product Principles

1. The daily routine comes before the amount of content.
2. Learn first, then be asked about it.
3. Say honestly what happens to progress and data.
4. Rewards mark real work, never clicks.

## Accessibility & Inclusion

Keyboard use, visible focus, reduced motion, light and dark mode, and touch targets of 44 px are established in the app and stay.
