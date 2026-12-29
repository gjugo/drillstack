import { expect, test } from "vitest";

import type { CodeBody, DesignBody } from "@/content/lesson";
import type { TutorialBody } from "@/content/tutorial";

import { codeMaterial, designMaterial, tutorialMaterial } from "./ask-lessons";

const doc = { title: "Kettle docs", url: "https://example.com/kettle" };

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

// tutorials -----------------------------------------------------------------

test("a tutorial comes with its place and the whole body", () => {
  const body: TutorialBody = {
    intro: "INTRO",
    problem: "PROBLEM",
    how: "HOW",
    concepts: [{ term: "Steam", text: "hot water" }],
    example: "kettle.boil();",
    useWhen: ["You are thirsty"],
    avoidWhen: ["There is no water"],
    remember: "REMEMBER",
    docs: [doc],
  };
  const material = tutorialMaterial({ title: "Kettles", trackTitle: "Java", level: "advanced", part: 2, body });
  for (const part of [
    "This is a tutorial.\n\n- Title: Kettles\n- Track: Java\n- Level: Advanced\n- Part: 2",
    "INTRO",
    "### Why it exists\n\nPROBLEM",
    "### Main concepts\n\n- **Steam**: hot water",
    "### How it works\n\nHOW",
    "### Example\n\n```\nkettle.boil();\n```",
    "### Use it when\n\n- You are thirsty",
    "### Skip it when\n\n- There is no water",
    "### Remember\n\nREMEMBER",
    "### Official docs\n\n- [Kettle docs](https://example.com/kettle)",
  ])
    expect(material).toContain(part);
});

// lessons -------------------------------------------------------------------

test("a coding example has every file complete, with its path, and the steps by number", () => {
  const body = {
    stack: "Java 25",
    intro: "INTRO",
    files: [
      {
        name: "Kettle.java",
        path: "src/Kettle.java",
        about: "the kettle",
        parts: [
          { title: "Import", text: "Brings lists.", code: "import java.util.List;" },
          { title: "Boil", text: "Heats.", code: "void boil() {}" },
        ],
      },
      { name: "Output", about: "what it prints", parts: [{ title: "Run", text: "Whistles.", code: "tuut" }] },
    ],
    concepts: [{ term: "Steam", text: "hot water" }],
    setup: { extra: [{ path: "pom.xml", about: "the build", code: "<project/>" }] },
  } as unknown as CodeBody;
  const material = codeMaterial({ title: "A kettle", body });
  for (const part of [
    "This is a coding example.\n\n- Title: A kettle\n- Stack: Java 25",
    "INTRO",
    "### File: src/Kettle.java\n\nthe kettle\n\n```java\nimport java.util.List;\nvoid boil() {}\n```",
    "- **Step 1, Import**: Brings lists.\n- **Step 2, Boil**: Heats.",
    "### File: Output\n\nwhat it prints\n\n```\ntuut\n```\n\n- **Step 3, Run**: Whistles.",
    "### File: pom.xml\n\nthe build\n\n```xml\n<project/>\n```",
    "### Main concepts\n\n- **Steam**: hot water",
  ])
    expect(material).toContain(part);
});

test("a system design writes its diagrams, tables and sequences as text", () => {
  const body: DesignBody = {
    brief: "Sell tea.",
    diagrams: { arch, deploy: { ...arch, title: "Where it runs", groups: [] } },
    services: { s1: { name: "Kettle Cloud", what: "Boils", why: "Fast", instead: "You have a stove" } },
    steps: [
      { title: "Goals", text: "Hot tea.", points: [{ term: "Fast", text: "in a minute" }], diagram: "arch", focus: ["n1", "n3"], services: ["s1"] },
      {
        title: "Order",
        text: "One cup.",
        sequence: {
          actors: ["Guest", "API"],
          messages: [
            { from: "Guest", to: "API", text: "POST /tea", kind: "ok" },
            { from: "API", to: "API", text: "check the water", kind: "note" },
            { from: "API", to: "Guest", text: "409 empty", kind: "deny" },
          ],
        },
        model: {
          tables: [{ name: "cup", note: "one per order", columns: [{ name: "id", type: "uuid", key: "pk" }, { name: "shop_id", type: "uuid", key: "fk", note: "where" }, { name: "size", type: "int" }] }],
          links: [{ from: "cup.shop_id", to: "shop.id", label: "belongs to" }],
        },
        code: [{ name: "main.tf", lang: "terraform", code: 'resource "kettle" {}', notes: [{ term: "kettle", text: "the resource" }], cli: "kettle create" }],
      },
    ],
    similar: [],
    docs: [doc],
  };
  const material = designMaterial({ title: "Tea shop", body });
  for (const part of [
    "This is a system design.\n\n- Title: Tea shop",
    "### The task\n\nSell tea.",
    "### Diagram: Tea shop\n\nParts:\n\n- API: takes orders\n- Queue\n- Brewer\n\nConnections:\n\n- API -> Queue: publishes job (async)\n- Queue -> Brewer\n\nGroups:\n\n- Zone A: API, Queue",
    "### Diagram: Where it runs",
    "### Services\n\n- **Kettle Cloud**: Boils\n  Why here: Fast\n  Choose something else when: You have a stove",
    '### Step 1: Goals\n\nShows the diagram "Tea shop", with a focus on API, Brewer.\n\nHot tea.\n\nServices: Kettle Cloud\n\n- **Fast**: in a minute',
    "### Step 2: Order\n\nOne cup.",
    "1. Guest -> API: POST /tea\n2. API: check the water (note)\n3. API -> Guest: 409 empty (refused)",
    "Table `cup` (one per order):\n\n- `id` uuid, primary key\n- `shop_id` uuid, foreign key: where\n- `size` int",
    "- cup.shop_id -> shop.id: belongs to",
    "#### Code: main.tf\n\n```terraform\nresource \"kettle\" {}\n```\n\n- **kettle**: the resource",
    "```\nkettle create\n```",
    "### Official docs",
  ])
    expect(material).toContain(part);
  expect(material).not.toMatch(/\b(n[123]|s1)\b|[{,]"/);
});
