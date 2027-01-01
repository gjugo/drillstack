---
id: 2027-01-01-motion-and-polish
type: feature
status: approved
size: M
---
# Motion and polish

### Summary
Drillstack gets motion at the moments that matter: a full day, a result, a badge, the first visit to the start page. Today also gets the week and large figures where a laptop now shows empty paper. Everything done many times a day stays as fast as it is.

### Approach
The audit used the `emil-design-eng` rules: how often is it seen, what is it for, which curve, how long. The app already follows most of them (one strong ease-out, named properties, press feedback, popovers that grow from their trigger). So this adds few things, all from the existing idea of cells on a grid, in CSS and the Web Animations API, without a new dependency.

| Before | After | Why |
| --- | --- | --- |
| The last part of the day fills its letter like any other | After the letter has risen, gold runs once across DRILL cell by cell (about 1s), and the grey badge takes its colour (350ms) | Once a day; the moment the app is about |
| The badge in the dialog grows from 90% | Five cells in the section colours slide together (500ms), then the badge lands (300ms) from 90% | Shows what a badge is: five parts |
| A quiz result is a number | One cell per question below it; the right ones fill 40ms apart | The score can be seen; a few times a day |
| Check and cross replace the number at once | They are drawn in 200ms; colours change as now | Feedback, short enough for every question |
| A step cell changes its opacity | It fills from the left in 200ms | Shows direction |
| Today on a laptop is empty below the badge; points and streak are one line of text | "This week" as cells, with points and streak as large figures | Progress where the user looks every day |
| Arrows on Today stand still on hover | They move 4px (150ms), only with a real pointer | Says that the field leads on |
| The five fields on the start page are simply there | They are uncovered from the left, 60ms apart, after the cells of DRILL have started | First visit; same movement along the grid |
| The five large letters further down are simply there | Each fills from the bottom as it scrolls into view | Explains how Today works before sign-up |

**Left alone on purpose:** page changes, navigation, tabs, lesson steps and number keys (too frequent), the cells and bars on Progress (a mere visit should not play anything), the library, dialogs and popovers (right already).

### Acceptance criteria
- AC1 [ui] When the last part of the day is finished and the user gets to Today within the app, gold runs across DRILL once and the badge changes from grey to colour
- AC2 [ui] The gold does not run after a reload, on a second visit to Today, after Back, when a part other than the last was finished, or with "quiet" switched on in the settings
- AC3 [ui] Today shows the seven days of this week with their finished parts in the section colours, full days in gold and today marked; a screen reader hears each day with its count, "a full day" or "still to come"
- AC4 [ui] Today shows points and day streak as figures. On a phone they and the week stand below the five parts, so the next part is not lower than before; from 1024px they stand below the badge
- AC5 [ui] A finished quiz shows as many cells as the set had questions, with as many filled as were right, also for 0 right and for the longest set at 320px without sideways scroll
- AC6 [ui] The cells of a result fill one after the other only right after the last question; after a reload or Back they are simply there
- AC7 [ui] After an answer the check or cross is drawn within 300ms, and "Next question" can be used at once, before the drawing ends
- AC8 [ui] A new badge is put together from five cells; medals and trophies appear as before. "Great!" works during the animation, and stars and quiet mode behave as before
- AC9 [ui] On the start page the five fields are uncovered from the left on load, and the five letters fill while they scroll into view. In a browser without scroll-driven animations, and without JavaScript, all of them are fully visible
- AC10 [ui] With reduced motion nothing moves anywhere, and every screen shows its final state at once
- AC11 [ui] Light and dark mode, 390px and 1280px: no sideways scroll and no layout shift caused by an animation

### Phases

#### Phase 1: Motion and polish
Depends on: none
Covers: AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10, AC11
- [ ] T1 Shared motion: keyframes and tokens in `globals.css`, drawn check and cross, step cells that fill, all shown on `/styleguide` | repo: drillstack | needs: - | files: src/app/globals.css, src/components/quiz/answer-option.tsx, src/components/progress/steps-bar.tsx, src/app/styleguide/page.tsx | model: opus
- [ ] T2 Today: week and figures, arrows | repo: drillstack | needs: T1 | files: src/app/(app)/home/page.tsx, src/components/progress/week-strip.tsx, tests/e2e/day.spec.ts | model: opus
- [ ] T3 Gold across DRILL and the badge that wakes up | repo: drillstack | needs: T2 | files: src/components/letters.tsx, src/components/letter-fill.tsx, src/components/day-gold.tsx, src/app/(app)/home/page.tsx, tests/e2e/motion.spec.ts | model: opus
- [ ] T4 Result cells | repo: drillstack | needs: T1 | files: src/components/quiz/score-cells.tsx, src/app/(app)/quiz-screen.tsx, src/components/quiz/player.tsx, tests/e2e/result.spec.ts | model: opus
- [ ] T5 Badge from five cells | repo: drillstack | needs: T1 | files: src/components/progress/celebration.tsx, tests/e2e/celebration.spec.ts | model: opus
- [ ] T6 Start page: fields and letters | repo: drillstack | needs: T1 | files: src/app/(public)/_landing/hero.tsx, src/app/(public)/_landing/day.tsx, tests/e2e/landing-motion.spec.ts | model: opus
- [ ] T7 `DESIGN.md` (Motion, What appears, Today, sections of the start page), `CHANGELOG.md` | repo: drillstack | needs: T3, T4, T5, T6 | files: DESIGN.md, CHANGELOG.md | model: sonnet

### API and data
No endpoint, migration or new query. `getTodaysParts` already returns `progress.done` for every day; the week comes from `weekOf(today)` and `isFullDay`. Today also reads `quiet` with `getSettings`. The result has `right` and `total` only, so its cells are sorted, right ones first, and do not claim which question was which.

### UI
Open these in a browser; the buttons at the top play each moment. They use the real tokens, letters and labels.
- `mockups/today.html`: the week, the figures, the gold
- `mockups/quiz.html`: an answer, a result, a badge
- `mockups/landing.html`: the load, then scroll

Notes for the builder:
- All of it uses `--ease-out`. Only `opacity`, `transform`, `translate`, `scale`, `clip-path`, `stroke-dashoffset` and colours are animated, never width or height.
- Gold: one SVG layer of 22 x 7 cells, clipped to the letters, that exists only while it plays. `LetterFill` already remembers the last shares in memory; a full day is new when they were known, were not all complete, and now the day is full. A day can be full although a part had nothing to do, so go by `isFullDay`, not by five full letters.
- Result: `QuizPlayer.next()` knows `isLast` and can leave a note in memory that the result reads once.
- Next.js keeps a page that was left, hidden, and a CSS animation starts again when it is shown. What may play only once therefore starts from code (`element.animate`, with `prefersLessMotion`), not from a class that stays.
- Letters on the start page: `animation-timeline: view()` inside `@supports` and `prefers-reduced-motion: no-preference`. The rule in `globals.css` that shortens durations does not stop a scroll-driven animation.
- `tests/e2e/motion.spec.ts` counts animations named `appear` on the start page; the new ones need other names. `tests/e2e/day.spec.ts` looks for "1-day streak", which becomes a figure.

### Decisions
ADRs: none, nothing in the architecture changes
- "More attractive" is read as motion plus the two screens that have room for it (Today and the result). The Grid Specimen look stays: flat, square, no shadows. A new look would be another plan.
- No Motion/Framer library: nothing here is dragged or needs a spring, and CSS runs smoothly while a page loads.
- No page transitions: users change pages many times in a session, and `DESIGN.md` rules them out.
- "Quiet" also switches off the gold, because it is a celebration. The five cells of the badge still play; they show what was won.
- The week on Today repeats a part of Progress in small. It replaces the line with points and streak and is not a second main action.
- The guided practice gets the new step cells and nothing else.

### Risks and out of scope
- The build must start from a `main` that has #39 (guided practice); the local `main` is older and needs a fetch first.
- Review with care: the gold and the result must not play again after Back; the largest text of the start page must not wait for an animation.
- Judge the motion on a real phone once, at normal speed and slowed down in the browser's tools.
- Not included: the other findings of the critique of 2026-12-26, sound, haptics, animated diagrams, new pictures.
