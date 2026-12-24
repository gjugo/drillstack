# 0004: Answer options are buttons, not radio buttons

- Date: 2026-12-24
- Status: accepted

## Context

The plan names a `RadioGroup`. In the old app one click or a key from 1 to 4 answers at once.

## Decision

Options are buttons in a labelled group, and the keys 1 to 4 press them.

## Alternatives

`RadioGroup`: arrow keys select, so moving through the options would submit one. A separate submit button avoids that, but costs a second tap per question.

## Consequences

Fast on a phone and on a keyboard. A wrong tap cannot be taken back, as before.
