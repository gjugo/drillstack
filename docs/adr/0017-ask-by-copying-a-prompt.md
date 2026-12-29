# 0017: Ask a question by copying a prompt

- Date: 2026-12-29
- Status: accepted; replaces the line of 0015 that "Ask a question" stays "Soon"

## Context

ADR 0015 left "Ask a question" as "Soon": a free question cannot be answered in advance, and a live chat needs an API key, a spending limit, limits per user, streaming and a place to keep the conversation. But readers already have an agent of their own. What they lack there is the context: the question, its options, the explanation, the lesson.

## Decision

- The app makes a prompt instead of calling an API. It has a short instruction, the reader's question and the open item as Markdown. The reader copies it and goes on in Claude, ChatGPT or any other agent.
- The prompts are pure functions in `src/domain`, one for each kind of item. Diagrams, table models and sequences are written out as text, with names instead of ids.
- The reader's question never leaves the browser: nothing is sent, stored or logged. The prompt says nothing about the reader except what they answered, noted and ticked for this question. Notes are therefore kept in the page until the next question, not on the server.
- For questions the prompt is made of what the page already has after the answer. Before that there is no button and no text.
- For tutorials and lessons the text is fetched when the dialog opens, through `getMaterial`, which applies the rules of the page: live items, drafts for admins, and for guests what is open to them. Copying waits for the text, so that the clipboard is written within the tap, as Safari demands.
- The texts of ADR 0015 (Simplify, walkthrough, more details) stay out. The four parts of ADR 0016 are in, because they are the model answer itself.

"Write now" stays "Soon", as ADR 0015 says.

## Alternatives

- **A chat in the app:** needs everything listed above, and costs money for each question.
- **Links that open Claude or ChatGPT with the prompt:** a long lesson does not fit into an address, and each service has a format of its own.
- **Sending the text of the lesson with the page:** works without a request, but every reader would load each lesson twice.

## Consequences

No cost, no key and no new data about people. The answer appears outside of the app, so Drillstack cannot show, check or keep it. A field that is added to a kind of content must also be added to its prompt.
