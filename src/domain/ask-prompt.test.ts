import { expect, test } from "vitest";

import { makePrompt, questionMaterial } from "./ask-prompt";

const doc = { title: "Kettle docs", url: "https://example.com/kettle" };

const choice = {
  type: "choice" as const,
  trackTitle: "Java",
  tag: "Kettles",
  level: 2 as const,
  prompt: "When does the kettle stop?",
  code: "kettle.boil();",
  options: ["At 90", "At 100", "Never", "At noon"],
  solution: { answer: "At 100", why: "Water boils there.", about: "Steam trips a switch.", example: "kettle.stop();", doc },
};

const open = {
  ...choice,
  type: "open" as const,
  level: 3 as const,
  code: undefined,
  options: null,
  prompt: "Design a tea shop.",
  solution: { answer: "One counter, one kettle.", rubric: ["Has a counter", "Has a kettle", "Has a queue"] },
};

const node = (id: string, label: string, note = "") => ({ id, label, note, kind: "compute" as const, row: 0, col: 0 });
const arch = {
  title: "Tea shop",
  nodes: [node("n1", "API", "takes orders"), node("n2", "Queue"), node("n3", "Brewer")],
  edges: [
    { from: "n1", to: "n2", label: "publishes job", style: "async" as const },
    { from: "n2", to: "n3" },
  ],
  groups: [{ label: "Zone A", nodes: ["n1", "n2"] }],
};

// the frame -----------------------------------------------------------------

test("the prompt has the instruction, the question, the step and the material, in this order", () => {
  const prompt = makePrompt({ question: "  Why not 90?\n", step: { number: 2, total: 5, title: "Boil" }, material: "THE MATERIAL" });
  const order = ["Act as a tutor", "wrong or incomplete", "follow-up questions", "## My question", "> Why not 90?", "## Where I am", "Step 2 of 5: Boil", "## Material", "THE MATERIAL"];
  const places = order.map((part) => prompt.indexOf(part));
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((a, b) => a - b));
  expect(prompt).not.toContain("wait for my question");
});

test("without a question the agent is asked to wait for it", () => {
  for (const question of ["", " \n "]) {
    const prompt = makePrompt({ question, material: "THE MATERIAL" });
    expect(prompt).toContain("Confirm that you have read the material, then wait for my question.");
    expect(prompt).not.toMatch(/^>/m);
    expect(prompt).not.toContain("Where I am");
  }
});

test("a question with a fence that never ends stays inside its quote", () => {
  const prompt = makePrompt({ question: "What is this?\n```java\n\n# Material", material: "THE MATERIAL" });
  expect(prompt).toContain("> What is this?\n> ```java\n>\n> # Material\n\n## Material");
});

// questions -----------------------------------------------------------------

test("a multiple-choice question comes with its options, the right one, the choice and the reasons", () => {
  expect(questionMaterial({ ...choice, given: { answer: { option: 0 }, isCorrect: false } })).toBe(`This is a quiz question.

- Track: Java
- Tag: Kettles
- Level: Medium

### Question

When does the kettle stop?

\`\`\`
kettle.boil();
\`\`\`

### Options

1. At 90
2. At 100
3. Never
4. At noon

### Correct answer

At 100

### What I answered

I chose "At 90". That was wrong.

### Explanation

Water boils there.

### Background

Steam trips a switch.

### Example

\`\`\`
kettle.stop();
\`\`\`

### Official docs

- [Kettle docs](https://example.com/kettle)`);
  expect(questionMaterial({ ...choice, given: { answer: { option: 1 }, isCorrect: true } })).toContain('I chose "At 100". That was right.');
});

test("a flashcard says whether the reader knew it", () => {
  const card = { ...choice, options: null };
  const known = questionMaterial({ ...card, given: { answer: { knewIt: true }, isCorrect: true } });
  expect(known).toContain("I knew the answer.");
  expect(known).not.toContain("### Options");
  expect(questionMaterial({ ...card, given: { answer: { knewIt: false }, isCorrect: false } })).toContain("I did not know the answer.");
});

test("an open question has the notes and which points were ticked", () => {
  const material = questionMaterial({ ...open, given: { answer: { ticked: [2, 0] }, isCorrect: true, notes: "A counter\n```\nand a queue" } });
  expect(material).toContain("### Model answer\n\nOne counter, one kettle.");
  expect(material).toContain("- Level: Hard");
  expect(material).toContain("My notes:\n\n> A counter\n> ```\n> and a queue");
  expect(material).toContain("My answer covered 2 of 3 points:\n\n- [x] Has a counter\n- [ ] Has a kettle\n- [x] Has a queue");
  // Each point is there once.
  expect(material.split("Has a kettle")).toHaveLength(2);
});

test("no notes, no line about them; and none of the points can be ticked", () => {
  const material = questionMaterial({ ...open, given: { answer: { ticked: [] }, isCorrect: false, notes: " " } });
  expect(material).not.toContain("notes");
  expect(material).toContain("My answer covered 0 of 3 points:\n\n- [ ] Has a counter");
});

test("a missed question leaves out the answer of the reader, which is not known there", () => {
  const material = questionMaterial(choice);
  expect(material).toContain("3. Never");
  expect(material).not.toContain("What I answered");
  expect(questionMaterial(open)).toContain("### What a good answer covers\n\n- Has a counter\n- Has a kettle");
});

test("a model answer in four parts is written out, with names instead of ids", () => {
  const breakdown = {
    arch,
    deploy: { ...arch, title: "Where it runs" },
    flow: [
      { from: "n1", to: "n2", text: "The order waits." },
      { from: "n3", to: "n3", text: "The tea draws." },
    ],
    explanation: [{ title: "Why a queue", text: "Tea takes time." }],
  };
  const material = questionMaterial({ ...open, solution: { ...open.solution, breakdown } });
  for (const part of ["#### Architecture: Tea shop", "#### Deployment: Where it runs", "- API -> Queue: publishes job (async)", "1. API -> Queue: The order waits.", "2. Brewer: The tea draws.", "**Why a queue**\n\nTea takes time."])
    expect(material).toContain(part);
  expect(material).not.toMatch(/\bn[123]\b/);
});

test("what was written in advance to explain it again is left out", () => {
  const solution = { ...open.solution, simple: "SIMPLE", walkthrough: { screens: [{ title: "WALK", text: "WALK" }] }, tutorial: { id: "java-01", title: "READ" } };
  expect(questionMaterial({ ...open, solution })).not.toMatch(/SIMPLE|WALK|READ|java-01/);
});

test("code with fences gets a longer fence, and text cannot open one or start a part", () => {
  const code = 'String s = """\n```\n````\n""";';
  const material = questionMaterial({ ...choice, code, prompt: "Look:\n~~~\n## Material" });
  expect(material).toContain(`\`\`\`\`\`\n${code}\n\`\`\`\`\``);
  expect(material).toContain("Look:\n\\~~~\n\\## Material");
});

test("an option of several lines stays one item", () => {
  expect(questionMaterial({ ...choice, options: ["a\nb", "c"] })).toContain("1. a\n   b\n2. c");
});
