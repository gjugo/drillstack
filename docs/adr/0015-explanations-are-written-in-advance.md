# 0015: Explanations are written in advance

- Date: 2026-12-27
- Status: accepted; the rule on when texts leave the server is changed by 0016, "Ask a question" by 0017

## Context

"Simplify", "Walk me through it", "Explain more simply" and "More details" were planned as calls to the Claude API while the reader waits. That needs a key, a spending limit, daily limits per user, streaming and error states. But the texts are the same for every reader: nothing in them depends on who asks.

## Decision

- The texts are content. Claude writes them through the MCP server, on a subscription, like questions and lessons. They are stored in the table `explanation` and shown at once. The app makes no Claude call.
- The import and the save tools for other content stay plain writes. A queue (`get_content_status` with type `explanation`) lists every live item that lacks a text, so new, old and corrected items are handled alike.
- A text belongs to one version of its item. `source_hash` is a hash of what the item says; when that changes, the text is not shown any more and the item is back in the queue. A text for an older version is replaced without `replace: true`.
- Questions get a walkthrough if they are open, about system design or of level 3; open and design questions also get a simple version (`src/domain/explanations.ts`). All tutorials get a walkthrough, all lessons two texts per step.
- What was not written has no button. "Soon" would promise something for every single item.
- The texts of a question leave the server only with its score, not yet when an open question shows its model answer.

"Ask a question" and "Write now" stay "Soon": a free question cannot be answered in advance.

## Alternatives

- **Calling the API on the first tap and storing the result:** nothing is written that nobody reads, but the first reader waits, and it needs the key and the limits.
- **Writing the texts inside the import:** the import would need Claude, could fail halfway and would not cover content that comes in through the tools.
- **Hiding texts by date instead of a hash:** a correction of something else, such as the level, would throw away good texts.

## Consequences

No cost per reader and no waiting, and a text can be corrected or hidden like any other item. New content is without buttons until the daily task has run, and a corrected item loses its explanation for up to a day. Text and item can only disagree if the writer made a mistake, not because one of them is outdated.
