# QA: Motion and polish

## Round 1, phase 1, whole feature

- Verdict: pass
- Code: drillstack@c654580

Tested on the production build at port 3102 with `tl1_drillstack_e2e`, in Chromium at 1440×900 and 390×844 unless a row
says otherwise. The criteria are the same as the approved ones. Own browser scripts, plus the project's suite.

| Criterion | Met | Evidence |
|---|---|---|
| AC1 | yes | Finished the last part (once the tutorial, once the mix by way of its result), closed the dialog, went to Today by link: all 28 diagonals ran once and the grey badge took its colour, in light and dark. Also seen in WebKit 26.5 and Firefox 151 with the animation frozen halfway. Back instead of the link works too |
| AC2 | yes | No gold after a reload, a second visit, Back, leaving Today while it ran and coming back, or the fourth of five parts. None either after "Stars and phrases" was switched off in the settings |
| AC3 | yes | Seeded a full Monday and a Tuesday with two parts: gold, and blue and purple cells; Friday is marked. The accessibility tree reads "Monday: a full day", "Tuesday: 2 of 5 parts", "Saturday: still to come" |
| AC4 | yes | Week and figures start below the parts at 320, 390, 768 and 1023px, and below the badge in the left column at 1024, 1280 and 1440px. On a phone nothing stands between the badge and the parts. 123496 points fit |
| AC5 | yes | 1 of 1, 2 of 3, 0 of 3, 17 of 30 and 32 of 32: the right number of cells and filled cells; no sideways scroll at 320px |
| AC6 | yes | After "Finish" (also double-clicked) the cells start at 0 and 40ms. No fill after Back or a reload |
| AC7 | yes | "Next question" was clicked in the moment it appeared, with the drawing still running: enabled, and the next question opened. The last line ends within 300ms |
| AC8 | yes | Frames at 0 to 720ms show five cells sliding together and the badge landing. The medal follows as before. The button works during the animation and on a double click; 60 stars, none when quiet |
| AC9 | yes | The fields are uncovered one after the other; the letters fill while scrolling (Chromium, WebKit). All are full in Firefox, which has no scroll-driven animations, and after a scroll to the end without JavaScript |
| AC10 | yes | Looked at every frame on the start page, an answer, a result, a badge with a medal, and Today with hover: no animation or transition longer than 1ms, none driven by scroll |
| AC11 | yes | No sideways scroll in light or dark at 320 to 1440px, also while the gold runs and along the whole start page. No layout shift on the start page or during the gold. The small ones in the quiz and the tutorial (at most 0.04) are there with reduced motion too, so no animation causes them |

Whole E2E suite: 254 passed, 2 skipped. Unit tests: 401 passed, 4 skipped. Lint and typecheck are clean. No errors in the
browser console.

### Notes

- The gold needs Today to have been on the screen since the last page load. Who opens a tutorial from a bookmark, or
  reloads it, and then finishes the day gets to Today without gold (0 of 28 diagonals, both tried). The plan's notes for
  the builder define it that way ("when they were known"), so it is no fail, but a phone that reloads a tab in the
  background will cause it.
- Who leaves Today while the gold runs and comes back keeps the 28 cells in the page, invisible (opacity 0). Nothing plays
  again. The plan says that the layer exists only while it plays.
- No new dependency, service, store or contract, and the plan announced no ADR.
- Not tested: a real phone, which the plan asks for once.
