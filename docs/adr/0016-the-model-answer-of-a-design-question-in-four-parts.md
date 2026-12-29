# 0016: The model answer of a design question in four parts

- Date: 2026-12-29
- Status: accepted

## Context

The model answer of an open system design question is one paragraph. An interviewer expects a picture, a path through it and reasons, and readers judge their own answer against that paragraph. The walkthrough has diagrams, but it comes with the score only, and by ADR 0015 so does every other text.

## Decision

- A new variant `breakdown` in the table `explanation`, needed for questions that are open and of the design track. It holds an architecture diagram, a deployment diagram, the flow and an explanation in titled sections. Versions, drafts, hiding and the queue work as for the other variants.
- The flow is a list of steps. Each names two boxes of the architecture diagram and says one sentence. A step that names a box the diagram does not have is rejected, so list and picture cannot disagree.
- "Simplify" uses the `simple` text that these questions get anyway. There is no second, simpler diagram.
- The walkthrough covers what the four parts leave out: the estimate, the critical moment, the data, failures and trade-offs. Only the writing instructions say so; walkthroughs that exist stay.
- An open design question with a live breakdown for its present version shows `breakdown` and `simple` together with its model answer, before the score. Readers judge themselves after they have seen the answer, so these texts give away nothing more. The walkthrough and everything else still come with the score, and for all other questions ADR 0015 holds unchanged. Nothing leaves the server before the reader asks for the answer.

The feature is built in three steps: the content first, then the component, then the change for readers. The new rule on when texts leave the server takes effect with the last one.

## Alternatives

- **Extending the walkthrough:** tutorials share its form, all written ones would count as incomplete, and the queue could not see that a text exists but lacks parts.
- **Storing the parts in the question:** this changes the version of every question and throws away the texts written so far.
- **A sequence diagram for the flow:** from three actors on it needs sideways scrolling on a phone. A list does not, and screen readers can read it.
- **A walkthrough that borrows the diagrams:** nothing would be stored twice, but two texts would then depend on each other.

## Consequences

The answer, its picture and its reasons are there when readers judge themselves. All open design questions join the queue at once, so other explanations wait a little longer. That a breakdown agrees with its model answer cannot be checked by the schema; drafts with their preview on `/admin` are the means for that.
