import type { ContentExport } from "@/services/import/content";

/**
 * A small made-up export in the format of the old artifact, with every
 * optional field used at least once. The real one is not in the repository.
 */
const docs = [{ title: "Docs", url: "https://example.com/docs" }];
const similar = [{ title: "Similar", url: "https://example.com/similar", note: "Close to it" }];
const term = { term: "Term", text: "What it means" };
const added = "2026-12-01";

const topics = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    n: i + 1,
    title: `Topic ${i + 1}`,
    focus: "Focus",
    level: "basic",
    ...(i === 0 && { quiz: ["Records"] }),
  }));

const choice = (id: string, extra: object = {}) => ({
  id,
  track: "java",
  topic: "Records",
  level: 2,
  syl: "java-01",
  q: `What does ${id} ask?`,
  a: "Right",
  x: ["Wrong 1", "Wrong 2", "Wrong 3"],
  why: "Because it is.",
  ...extra,
});

export const codeExample = {
  id: "java-01",
  track: "java",
  title: "Hello",
  level: "basic",
  minutes: 5,
  added,
  checked: "run",
  stack: "Java 25",
  intro: "A first program.",
  files: [
    {
      name: "Hello.java",
      path: "src/Hello.java",
      about: "the program",
      parts: [
        { title: "Import", text: "Lists", code: "import java.util.List;", imports: [{ name: "List", text: "a list" }] },
        { title: "Main", text: "Prints", code: 'void main() { IO.println("hi"); }' },
      ],
    },
  ],
  concepts: [term],
  run: "java Hello.java",
  setup: {
    dir: "hello",
    needs: [{ name: "JDK", check: "java -version" }],
    create: "mkdir hello",
    install: "",
    extra: [{ path: "a.txt", about: "a file", code: "a" }],
    start: "java src/Hello.java",
    open: "",
    check: [{ cmd: "echo hi", expect: "hi" }],
    note: "",
    docker: false,
    tested: true,
  },
  tryIt: ["Change the text"],
  similar,
  docs,
};

const diagram = {
  title: "Overview",
  nodes: [
    { id: "user", label: "User", note: "", kind: "client", row: 0, col: 0 },
    { id: "api", label: "API", note: "HTTP", kind: "compute", row: 0, col: 1 },
    { id: "db", label: "Database", note: "", kind: "data", row: 1, col: 1 },
  ],
  edges: [
    { from: "user", to: "api", label: "calls" },
    { from: "api", to: "db", style: "async" },
  ],
  groups: [{ label: "Region", nodes: ["api", "db"] }],
};

export const systemDesign = {
  id: "aws-01",
  track: "aws",
  kind: "business",
  title: "Shop",
  level: "basic",
  minutes: 10,
  added,
  brief: "Sell things.",
  diagrams: { arch: diagram, deploy: diagram },
  services: { api: { name: "API", what: "Serves", why: "Simple", instead: "A monolith" } },
  steps: [
    { title: "Goals", text: "What it must do", points: [term] },
    {
      title: "Request",
      text: "One order",
      sequence: {
        actors: ["Browser", "API"],
        messages: [
          { from: "Browser", to: "API", text: "POST /orders", kind: "ok" },
          { from: "API", to: "API", text: "check the stock", kind: "note" },
          { from: "API", to: "Browser", text: "409 sold out", kind: "deny" },
        ],
      },
    },
    { title: "Flow", text: "How it runs", diagram: "arch", focus: ["user", "api"], services: ["api"] },
    {
      title: "Data",
      text: "What it stores",
      model: {
        tables: [
          { name: "orders", note: "", columns: [{ name: "id", type: "uuid", key: "pk", note: "unique" }] },
          { name: "item", note: "", columns: [{ name: "order_id", type: "uuid", key: "fk" }] },
        ],
        links: [{ from: "item (order_id)", to: "orders.id", label: "belongs to" }],
      },
      code: [{ name: "a.tf", lang: "terraform", code: "x", notes: [term], cli: "terraform apply" }],
    },
  ],
  similar,
  docs,
};

/** A walkthrough as the old app kept it: actors by number, and empty values for nothing. */
const walk = (key: string, text: string) => ({
  name: key,
  data: {
    key,
    kind: key.startsWith("q-") ? "q" : "tut",
    title: "Title",
    added,
    diagrams: { components: diagram },
    screens: [
      { title: "The question", text, code: "", show: "", focus: [] },
      { title: "The parts", text, show: "components", focus: ["user", "api"] },
      {
        title: "In order",
        text,
        code: "GET /",
        visual: { type: "sequence", actors: ["Browser", "API"], messages: [{ from: 0, to: 1, text: "GET /", kind: "ok" }, { from: "API", to: 0, text: "200" }] },
      },
      {
        title: "Tables",
        text,
        visual: { type: "tables", tables: [{ name: "orders", columns: [{ name: "id", type: "uuid", key: "" }] }], links: [] },
      },
      { title: "Layers", text, visual: { type: "stack", items: [{ label: "Edge", note: "" }, { label: "App", note: "runs" }] } },
      { title: "Times", text, visual: { type: "timeline", items: [{ label: "Login", note: "a token" }, { label: "Later", note: "" }] } },
    ],
  },
});

const plan = (kind: string | undefined, ...ids: string[]) => ({
  name: "plan",
  data: {
    kind: "plan",
    items: ids.map((id) => ({
      id,
      track: id.split("-")[0],
      ...(kind && { kind }),
      title: id,
      focus: "Focus",
      level: "basic",
    })),
  },
});

export const exampleExport = (): ContentExport =>
  structuredClone({
    syllabus: [
      { name: "java", data: { track: "java", title: "Java", topics: topics(3) } },
      { name: "design", data: { track: "design", title: "System design", topics: topics(1) } },
    ],
    tutorials: ["java-01", "java-01-p2"].map((id) => ({
      name: id,
      data: {
        id,
        track: "java",
        n: 1,
        title: "Records",
        minutes: 4,
        added,
        intro: "Intro",
        problem: "Problem",
        how: "How",
        concepts: [term],
        ex: "record A() {}",
        useWhen: ["Often"],
        avoidWhen: ["Rarely"],
        remember: "This",
        docs,
      },
    })),
    packs: [
      {
        name: "starter-java",
        data: {
          id: "starter-java",
          title: "Starter",
          added,
          questions: [
            choice("java-018", { doc: docs[0], about: "About", ex: "record A() {}", code: "new A()" }),
            choice("java-020", { level: 3 }),
            // a design prompt may belong to a topic of another track
            {
              id: "design-o01",
              type: "open",
              track: "design",
              topic: "Shops",
              level: 3,
              syl: "java-02",
              q: "Design a shop.",
              a: "Model answer",
              rubric: ["Point 1", "Point 2"],
            },
          ],
        },
      },
      {
        name: "tut-java-01",
        data: {
          id: "tut-java-01",
          title: "From the tutorial",
          tut: "java-01",
          added,
          questions: [choice("tq-java-01-1", { tut: "java-01" })],
        },
      },
    ],
    code: [plan(undefined, "java-01", "java-02", "react-01"), { name: "java-01", data: codeExample }],
    arch: [plan("business", "gcp-01", "aws-01"), { name: "aws-01", data: systemDesign }],
    walks: [walk("q-design-o01", "How to design a shop."), walk("t-java-01", "How records work.")],
  });

/** Enough questions for a whole day: 14 on what "java-01" teaches and 14 on design. */
export function fullExport(): ContentExport {
  const content = exampleExport();
  const bulk = (prefix: string, extra: object) =>
    Array.from({ length: 14 }, (_, i) =>
      choice(`${prefix}-${i}`, { why: `Secret reason ${prefix}-${i}.`, about: "Secret background.", ...extra }),
    );
  content.packs.push({
    name: "bulk",
    data: {
      id: "bulk",
      title: "Bulk",
      added,
      questions: [...bulk("bulk-java", {}), ...bulk("bulk-design", { track: "design", topic: "Basics", syl: "design-01" })],
    },
  });
  content.walks.push(...Array.from({ length: 14 }, (_, i) => walk(`q-bulk-java-${i}`, `Secret walkthrough bulk-java-${i}.`)));
  return content;
}
