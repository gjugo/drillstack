---
name: Drillstack
description: One construction grid with letters built from its cells, in five flat section colours. Landing page only so far.
colors:
  band-review: "#2346c8"
  band-tutorial: "#0a6c7c"
  band-mix: "#7434a6"
  band-code: "#ad4508"
  band-design: "#a3215c"
  gold: "#f0b92e"
  ink: "#1b1a16"
  white: "#ffffff"
  line: "rgb(35 70 200 / 0.17)"
  line-band: "rgb(255 255 255 / 0.14)"
  background: "oklch(1 0 0)"
  foreground: "oklch(0.145 0 0)"
  card: "oklch(1 0 0)"
  muted-foreground: "oklch(0.5 0 0)"
  success: "#17704a"
  destructive: "oklch(0.577 0.245 27.325)"
typography:
  display:
    fontFamily: "Figtree, sans-serif"
    fontSize: "clamp(2.25rem, 11.5vw, 3.5rem)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Figtree, sans-serif"
    fontSize: "clamp(2.25rem, 4.6vw, 4.25rem)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  part-title:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.035em"
  field-label:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.375
  body:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.5
  body-small:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.5
  button-label:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
rounded:
  none: "0px"
  mark: "4px"
spacing:
  field-gap: "4px"
  row-gap: "6px"
  cell: "var(--cell)"
  section-phone: "calc(var(--cell) * 3)"
  section: "calc(var(--cell) * 2)"
components:
  button-band:
    backgroundColor: "{colors.band-design}"
    textColor: "{colors.white}"
    typography: "{typography.button-label}"
    rounded: "{rounded.none}"
    height: "56px"
    padding: "0 32px"
  button-paper:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    typography: "{typography.button-label}"
    rounded: "{rounded.none}"
    height: "56px"
    padding: "0 32px"
  answer-option:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.body-small}"
    rounded: "{rounded.none}"
    padding: "12px"
  section-field:
    backgroundColor: "{colors.band-review}"
    textColor: "{colors.white}"
    typography: "{typography.field-label}"
    rounded: "{rounded.none}"
    height: "calc(var(--cell) * 2)"
  calendar-day:
    backgroundColor: "{colors.white}"
    textColor: "{colors.band-review}"
    rounded: "{rounded.none}"
    size: "var(--cell)"
  calendar-today:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    size: "var(--cell)"
---

# Design System: Drillstack

## Overview

**Creative North Star: "The Grid Specimen"**

The page is one sheet of construction paper with thin lines. The word DRILL is built from its cells, the calendar uses the same cells, and each part of the day gets one letter of the word. The look follows gridded type posters: flat colour, square edges and heavy type on white paper.

**Where this applies.** This look exists only on the landing page (`/`) so far. The signed-in app has not been converted: it still uses Geist and the older, neutral shadcn/ui look with borders and rounded cards. Until it is converted, do not read this file as a description of the app screens. The app and the landing page share the section colours, the tokens in `src/app/globals.css` and the components in `src/components`.

**Key Characteristics:**
- One visible grid, 22 cells wide, or 11 on a phone. Large elements are measured in its cells.
- Letters built from cells, with corners cut off at an angle.
- Five flat section colours on white paper, or on near-black in dark mode.
- Magenta for the main action, yellow for "today".
- Square edges and no shadows. Photographs show printed paper with the same kind of grid.

## Colors

Five strong, deep colours carry white text on a plain ground. One bright yellow marks a single cell.

### Primary
- **Royal Blue** (`band-review`): the word DRILL and the ground of the "How it works" section. As a section colour it means daily review.
- **Magenta** (`band-design`): the main button in the first screen and the ground of the closing section. As a section colour it means system design.

### Secondary
The other section colours. The five always appear in this order: blue, teal, purple, orange, magenta.
- **Deep Teal** (`band-tutorial`): tutorials.
- **Purple** (`band-mix`): mixed practice.
- **Burnt Orange** (`band-code`): practical coding.

### Tertiary
- **Golden Yellow** (`gold`): today in the calendar, one cell in the word DRILL, and selected text. The app uses the same token for gold medals and trophies.

### Neutral
- **Warm Ink** (`ink`): text on gold and on the white button. It does not change in dark mode.
- **White** (`white`): text on the section colours, the button on magenta, and the due days in the calendar.
- **Grid line** (`line`): the lines on the paper, a pale blue. In dark mode `rgb(142 167 255 / 0.16)`.
- **Grid line on a colour** (`line-band`): the same lines on a coloured section. It does not change in dark mode.
- **Background and Foreground** (`background`, `foreground`): the paper and its text. In dark mode they change to `oklch(0.145 0 0)` and `oklch(0.985 0 0)`.
- **Card** (`card`): answer rows.
- **Muted text** (`muted-foreground`): the answers that were neither chosen nor right.

Two state colours come from the app: **Success** (`success`) for the right answer and **Destructive** (`destructive`) for a wrong one. The sample question is inside a `.light` container, so its answer rows keep the light values of all these tokens in dark mode.

### Named Rules
**The Fixed Band Rule.** The five `--band-*` colours are the light section colours and stay the same in dark mode. Use `bg-band` for a large area with white text, and `fill-band` for a letter. The `--section` colours turn pale in dark mode and need `--section-foreground`, so they do not replace a band.

**The Two Extra Jobs Rule.** A section colour stands for its part of the day. Only two have another job on this page: blue is the colour of the word and of "How it works", and magenta is the colour of the action. Set `data-section` on the container and let `bg-band` pick the colour.

**The Ink on Gold Rule.** Text on gold is ink (9.7:1). White on gold is only 1.8:1 and cannot be read.

## Typography

**Display and Body Font:** Figtree (with sans-serif), loaded on the landing page only and used through `font-display`.
**App Font:** Geist and Geist Mono, unchanged in the signed-in app.

**Character:** One family does everything. Headings are extra bold (800) and tight; the rest is regular to bold. The letters of DRILL are drawings, not a font.

### Hierarchy
Some sizes follow the grid on larger screens. For these, the token holds the phone size and the list below gives both.
- **Display** (800, `clamp(2.25rem, 11.5vw, 3.5rem)`, from 768px 1.1 cells, 0.98): the page headline.
- **Headline** (800, `clamp(2.25rem, 4.6vw, 4.25rem)`, 0.98): section headings, with balanced lines and a maximum width of 8em to 15em.
- **Track name** (800, 1.5 cells on phones, 1.35 cells from 768px, 1): the list of tracks, with letter spacing of -0.04em.
- **Part title** (800, 1.5rem, from 768px 0.8 cells but at least 1.75rem, 1): the name of a part next to its letter.
- **Field label** (800, 1.25rem, from 768px 0.42 cells): the name of a part on its coloured field.
- **Title** (700, 1.5rem, 1.25rem on phones, 1.375): the sample question and the calendar heading.
- **Body** (400, 1.25rem, 1.125rem on phones, 1.5): text of at most 30em to 34em. The introduction and the texts of the five parts are medium weight (500) with a line height of 1.375. From 768px the introduction is 0.35 cells, but at least 1.0625rem.
- **Small body** (400, 1.125rem, 1.5): text around the sample question, at most 60ch.
- **Button label** (800, 1.125rem, from 1024px 0.38 cells but at least 1rem): the large buttons.

### Named Rules
**The Heavy and Tight Rule.** Display, headline, track names and part titles are weight 800, with letter spacing of -0.035em or -0.04em and a line height of 1 or a little less. Body text keeps normal spacing.

**The Tabular Numbers Rule.** Numbers in the calendar and the list of waits have equal width.

## Layout

The grid sets the layout. `grid-of-cells` defines two values for everything inside it: `--cell`, the side of a cell, and `--margin`, the space left over at each side. It needs a parent with `@container`.

- **Phones:** 11 cells. A cell is a twelfth of the page width.
- **From 768px:** 22 cells. A cell is the smaller of 1/24 of the page width and 1/15.5 of the window height, but at least 2rem.
- A cell is always a whole number of pixels, so the lines stay sharp.

From 1024px the first screen, with the header, is 15.5 cells high: header 2, word 7, headline row 4, fields 2, and half a cell of space below. It fits in the window unless the smallest cell size applies.

Text and objects start at `--margin`; coloured sections and photographs run to the edge of the page. There is no other container with a maximum width. Sections have 3 cells of space above and below on phones and 2 cells from 768px. Columns are measured in cells as well: the calendar is 14 cells wide, the closing text ends one cell before its photograph.

The five letters of the day list step to the right from D to the last L, so they run diagonally down the sheet. The text stands to the right of the first three letters and to the left of the last two. On phones all letters stand at the left margin.

The headline row has two columns from 768px and three from 1024px. The sample question and the calendar stand side by side from 1024px. The day list, the track list and the photographs change at 768px.

Links and buttons are at least 44px high; answer rows are at least 48px.

### Named Rules
**The Same Grid Rule.** Give the size and position of large elements in `--cell` and `--margin`, in whole or half cells. The drawn lines then meet the edges of the objects. The exception is the row of five fields, which shares the width in equal parts.

**The Columns for Text Rule.** Use the full grid (`sheet`) under letters, fields and the day list. Use only its vertical lines (`sheet-columns`) under headings, longer text and on coloured sections, so no horizontal line runs through a paragraph.

## Elevation & Depth

The interface is flat and has no shadows. Colour and the grid separate the parts. The only depth is inside the photographs, where real paper and a hand cast soft shadows.

### Named Rules
**The Flat Sheet Rule.** Fields, letters, answer rows, the calendar and buttons lie flat on the paper, without shadow or gradient. The keyboard focus ring is the one exception to "no box shadow".

## Shapes

All surfaces have square corners. The only rounded detail is the small number box in an answer row (4px).

The letters are the shape of this page. They are made of straight strokes, and outer corners are cut off at an angle instead of being rounded. There are two sizes: the word DRILL is 22 cells wide and 7 high with strokes of 1.5 cells, and the single letters are 4 cells high with strokes of 1 cell. The grid lines continue over the letters in the background colour at 45%.

Thin lines (1px) belong to the grid, the calendar and the answer rows. Strong lines (2px, foreground) separate the names in the track list.

## Components

### Buttons
Large, flat and square, with one main action per section.
- **Shape:** square, 56px high, 32px of space at the sides. From 1024px it lies on the grid: 6 cells wide and 1.5 cells high, but at least 56px. This is size `cell` in `src/components/ui/button.tsx`.
- **Band:** the colour of the section with white text. The main action in the first screen, where `data-section="design"` makes it magenta.
- **Paper:** white with ink text, for the action on a coloured section.
- **Hover:** Band is mixed with 15% black; Paper goes to 85% white.
- **Focus / Active:** a 2px outline with a 4px gap, in the foreground colour for Band and in white for Paper. A pressed button moves down by 1px.

### Navigation
- **Style:** two cells high, on the paper with vertical lines, with no line of its own below. The name is weight 800 at the left; the links are bold at the right.
- **Hover / Focus:** underline on hover, and a 2px outline in the foreground colour with a 4px gap on keyboard focus.
- **Phones:** the same two links stay visible; there is no menu.
- **Footer links:** always underlined.

### Grid letters
`Drill` and `Letter` in `src/app/(public)/_landing/letters.tsx` draw the letters as SVG, one unit for each cell. On phones the word uses half cells, so it still fills the width.

In the word, five single cells have other colours: teal, purple, orange, magenta and yellow. When the page loads, they slide along the grid to their places, once (0.9s, `cubic-bezier(0.16, 1, 0.3, 1)`, 90ms apart). With reduced motion they are simply there. The letters are decoration and hidden from screen readers; the names next to them are real text.

### Section fields
Five flat fields in the section colours with the names in white, 4px apart. From 768px they stand in one row, 2 cells high. On phones they are stacked, each 1.5 cells high. They are a list, not links.

### Answer option
The quiz answer of the app, made square for the landing page.
- **Style:** card colour, a thin border, 12px of padding, with a small outlined number box at the left. Rows are 6px apart.
- **Hover / Focus:** on hover a white border and a slightly darker, solid background; a 3px white ring at 50% on focus.
- **Right / Wrong:** a border and a 10% tint of success or destructive, and a check or a cross in place of the number. Text for screen readers says which is which. The other answers get muted text.
- **In the app:** the same component keeps its 10px corners (`variant="default"`; the landing page uses `band`).

### Calendar
14 weeks as a grid of days, each day one cell, with white lines at 40%. Today is a yellow cell. The days on which the question returns are white cells with the number of days waited in blue. The weeks run from left to right from 768px and from top to bottom on phones.

The days come from the scheduling rules of the app, not from fixed numbers. When the answer changes, the colours of the cells change over 300ms. The calendar is hidden from screen readers; the list of waits next to it says the same in text.

### Track list
Very large names between strong lines, each row 2 cells high. Two columns from 768px, read from top to bottom.

### Photographs
Printed paper with a grid, in the section colours and with soft daylight, in the format 3:2. They run to the edge of the page beside a text column, and stand above or below it on phones. They are not changed in dark mode.

## Do's and Don'ts

### Do:
- **Do** measure large elements in `--cell` and `--margin`.
- **Do** use `bg-band` with white text for large coloured areas, in light and dark mode.
- **Do** keep the order of the sections: review, tutorials, mixed practice, coding, system design.
- **Do** use the Band button on the paper and the Paper button on a coloured section.
- **Do** use the existing letter of a part when you show that part: D, R, I, L, L.
- **Do** give keyboard focus a colour that can be seen on its ground.
- **Do** keep a `.json` file with the prompt next to each generated image.

### Don't:
- **Don't** put white text on gold.
- **Don't** use a section colour for another part of the day.
- **Don't** round the corners of fields, buttons or letters, and don't give them shadows.
- **Don't** set DRILL in a font; use the drawn letters.
- **Don't** treat the signed-in app as converted; it keeps Geist and its neutral look until its own piece of work.
