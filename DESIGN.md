---
name: Drillstack
description: Flat bands in five section colours, heavy white type and lacquered wooden blocks. Landing page only so far.
colors:
  band-review: "#2346c8"
  band-tutorial: "#0a6c7c"
  band-mix: "#7434a6"
  band-code: "#ad4508"
  band-design: "#a3215c"
  gold: "#f0b92e"
  ink: "#1b1a16"
  white: "#ffffff"
  background: "oklch(1 0 0)"
  foreground: "oklch(0.145 0 0)"
  card: "oklch(1 0 0)"
  muted-foreground: "oklch(0.5 0 0)"
  success: "#17704a"
  destructive: "oklch(0.577 0.245 27.325)"
typography:
  display:
    fontFamily: "Figtree, sans-serif"
    fontSize: "clamp(2.75rem, 6.25vw, 6rem)"
    fontWeight: 900
    lineHeight: 0.86
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Figtree, sans-serif"
    fontSize: "clamp(2.25rem, 4.6vw, 4.25rem)"
    fontWeight: 900
    lineHeight: 0.95
    letterSpacing: "-0.035em"
  band-title:
    fontFamily: "Figtree, sans-serif"
    fontSize: "clamp(1.75rem, 3.4vw, 3.25rem)"
    fontWeight: 900
    lineHeight: 1
    letterSpacing: "-0.035em"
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
    fontSize: "1.375rem"
    fontWeight: 800
rounded:
  none: "0px"
  md: "8px"
spacing:
  row-gap: "6px"
  gutter-phone: "20px"
  gutter: "4.3vw"
  column-gap: "64px"
  section-phone: "80px"
  section: "112px"
components:
  button-gold:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.ink}"
    typography: "{typography.button-label}"
    rounded: "{rounded.md}"
    height: "56px"
    padding: "0 36px"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
    typography: "{typography.button-label}"
    rounded: "{rounded.md}"
    height: "56px"
    padding: "0 36px"
  answer-option:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.body-small}"
    rounded: "{rounded.none}"
    padding: "12px"
  interval-bar:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.none}"
    height: "44px"
---

# Design System: Drillstack

## Overview

**Creative North Star: "The Day Tower"**

A day in Drillstack is a tower of five wooden blocks, one for each part of the day. Each part has its own colour. The page is built from wide, flat bands in these colours, with heavy white type on them. The blocks are the only objects with volume.

**Where this applies.** This look exists only on the landing page (`/`) so far. The signed-in app has not been converted: it still uses Geist and the older, neutral shadcn/ui look with borders and rounded cards. It will be moved over in a later piece of work. Until then, do not read this file as a description of the app screens. The app and the landing page share the section colours, the tokens in `src/app/globals.css` and the components in `src/components`.

**Key Characteristics:**
- Full-width bands in five section colours, with no gap or line between them.
- Very heavy, tightly set Figtree.
- Golden yellow for the main action and for the closing section.
- Photo-like lacquered wooden blocks, one shape per section.
- Square bands, answer rows and bars. Only the large buttons are slightly rounded.

## Colors

Five strong, deep colours carry white text; one bright yellow carries dark text.

### Primary
- **Golden Yellow** (`gold`): the main button on a coloured band, the closing section, and selected text. The app uses the same token for gold medals and trophies.

### Secondary
The five section colours. Each has a fixed meaning, in this order:
- **Royal Blue** (`band-review`): daily review. Also the header, the first screen and the "How it works" section.
- **Deep Teal** (`band-tutorial`): tutorials.
- **Purple** (`band-mix`): mixed practice.
- **Burnt Orange** (`band-code`): practical coding.
- **Magenta** (`band-design`): system design.

### Neutral
- **Warm Ink** (`ink`): text on gold, and the button on gold. It does not change in dark mode.
- **White** (`white`): text on bands, and the interval bars.
- **Background and Foreground** (`background`, `foreground`): the plain sections between the bands. In dark mode they change to `oklch(0.145 0 0)` and `oklch(0.985 0 0)`.
- **Card** (`card`): answer rows. In dark mode `oklch(0.205 0 0)`.
- **Muted text** (`muted-foreground`): the answers that were neither chosen nor right. In dark mode `oklch(0.708 0 0)`.

Two state colours come from the app: **Success** (`success`) for the right answer and **Destructive** (`destructive`) for a wrong one. Both have a lighter value in dark mode.

### Named Rules
**The Fixed Band Rule.** The five `--band-*` colours are the light section colours and stay the same in dark mode. Use `bg-band` for a large area with white text. The `--section` colours turn pale in dark mode and need `--section-foreground`, so they do not replace a band.

**The One Meaning Rule.** A section colour stands for its part of the day. Blue is also the ground of the header and the first screen. Set `data-section` on the container and let `bg-band` pick the colour.

**The Ink on Gold Rule.** Text on gold is ink (9.7:1). White on gold is only 1.8:1 and cannot be read.

## Typography

**Display and Body Font:** Figtree (with sans-serif), loaded on the landing page only and used through `font-display`.
**App Font:** Geist and Geist Mono, unchanged in the signed-in app.

**Character:** One family does everything. The contrast comes from weight: black (900) for headings, regular to bold for the rest.

### Hierarchy
- **Display** (900, `clamp(2.75rem, 6.25vw, 6rem)`, 0.86): the page headline, at most 9em wide. The list of tracks reaches the same largest size, but starts at 2.25rem and has a line height of 1.02.
- **Headline** (900, `clamp(2.25rem, 4.6vw, 4.25rem)`, 0.95): section headings, with balanced lines.
- **Band title** (900, `clamp(1.75rem, 3.4vw, 3.25rem)`, 1): the name of a part on its band. In the tower of the first screen its size follows the tower instead.
- **Title** (700, 1.5rem, 1.25rem on phones): the sample question and small headings.
- **Body** (400, 1.25rem, 1.125rem on phones, 1.5): text of 26em to 34em. It is medium weight (500) on the five bands and in the introduction.
- **Small body** (400, 1.125rem, 1.5): text around the sample question, at most 60ch.
- **Button label** (800, 1.375rem, 1.125rem below 1024px): large buttons only.

### Named Rules
**The Heavy and Tight Rule.** Display, headline and band titles are weight 900 with letter spacing from -0.03em to -0.04em and a line height of about 1 or less. Body text keeps normal spacing.

## Layout

The page is a stack of full-width sections. Text starts at one left edge: 20px on phones, 4.3vw from 768px. There is no centred container with a maximum width; text blocks have their own maximum width.

Sections have 80px of space above and below, and 112px from 768px. The bands of the five parts touch each other and are at least 13rem high on phones and `clamp(12rem, 18vw, 19rem)` on larger screens. Two-column sections start at 1024px with a gap of 64px; below that the columns stack.

In the first screen, the tower width (`--tower`) sets the band heights, so each joint between two blocks lies on a band edge. The tower is 46vw wide on phones. From 768px it is sized to fit in the window below the button. Further down, the same blocks stand apart, each one step (4vw on phones, 5vw from 768px) further to the right than the one before.

Links and buttons are at least 44px high.

## Elevation & Depth

The interface is flat. Bands, answer rows, bars and buttons have no shadow. Only the wooden blocks have depth, with soft shadows that make them stand on the band.

### Shadow Vocabulary
- **Stacked block** (`filter: drop-shadow(0 4px 3px rgb(0 0 0 / 0.5))`): a block in the tower.
- **Standing block** (`filter: drop-shadow(0 6px 6px rgb(0 0 0 / 0.35))`): a single block on its band.
- **Ground shadow** (a blurred ellipse, black at 40%): under the lowest block of the tower.

### Named Rules
**The Only Blocks Have Weight Rule.** Shadows belong to the wooden blocks, not to interface elements.

## Shapes

Bands, answer rows and interval bars have square corners. They are separated by colour or by a small gap (6px), not by lines. The large buttons are the exception, with gently rounded corners (8px).

Each section has its own block shape: cube for review, long bar for tutorials, half-round for mixed practice, bar with a notch for coding, and arch for system design. The blocks have rounded edges, glossy lacquer and fine wood grain. The section keeps its shape everywhere on the page. The block images are a little brighter than their bands, so they stand out.

## Components

### Buttons
Large and plain, with one main action per section.
- **Shape:** gently rounded (8px), 56px high, 36px of space at the sides (32px below 1024px). This is size `xl` in `src/components/ui/button.tsx`.
- **Gold:** gold with ink text. For the main action on a coloured band.
- **Ink:** ink with white text. For the main action on gold.
- **Hover / Focus / Active:** the background goes to 85% on hover. Focus shows a 1px border in the ring colour and a 3px ring at 50%; the area sets the ring colour (white on blue, ink on gold). A pressed button moves down by 1px.

### Navigation
- **Style:** on the blue band, with no line below it. The name is weight 900 at the left; the links are bold white text at the right.
- **Hover / Focus:** underline on hover, and a 2px white outline with a 4px offset on keyboard focus.
- **Phones:** the same two links stay visible; there is no menu.
- **Footer links:** always underlined.

### Answer option
The quiz answer of the app, made square for the landing page.
- **Style:** card colour, a thin border, 12px of padding, at least 48px high, with a small outlined number box at the left. Rows are 6px apart.
- **Hover / Focus:** on hover a slightly darker, solid background; a 3px white ring at 50% on focus.
- **Right / Wrong:** a 10% tint of success or destructive, and a check or a cross in place of the number. Text for screen readers says which is which. The other answers get muted text.
- **In the app:** the same component keeps its 10px corners (`variant="default"`; the landing page uses `band`).

### Interval bars
White square bars, 44px high. The width shows the number of days until a question returns, with the label in bold beside it. When the answer changes, the width moves over 500ms with `cubic-bezier(0.16, 1, 0.3, 1)`.

### Section band
A full-width area with `data-section` and `bg-band`: title in white, a short text below it, and the block of that section at the right. On phones the block stands below the text.

### Block tower
The five blocks stacked in the order of the day, with review on top. When the page loads, the blocks close the small gaps between them once (1.1s, the same easing as the bars, 70ms between blocks from the bottom up). With reduced motion the tower is simply there. The blocks are decoration and have an empty alternative text; the section names next to them are real text.

## Do's and Don'ts

### Do:
- **Do** use `bg-band` with white text for large coloured areas, in light and dark mode.
- **Do** keep the order of the sections: review, tutorials, mixed practice, coding, system design.
- **Do** use the gold button on a coloured band and the ink button on gold.
- **Do** set the ring colour on a coloured area, so that keyboard focus can be seen.
- **Do** reuse the existing block shape of a section when you show that section.
- **Do** keep a `.json` file with the prompt next to each generated image.

### Don't:
- **Don't** put white text on gold.
- **Don't** use a section colour for another section.
- **Don't** add shadows, borders or cards to the bands.
- **Don't** treat the signed-in app as converted; it keeps Geist and its neutral look until its own piece of work.
