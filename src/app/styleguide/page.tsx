import type { Metadata } from "next";

import { AskQuestion } from "@/components/ask-question";
import { Heading, PageTitle } from "@/components/page";
import { Breakdown } from "@/components/explanation/breakdown";
import { Helps } from "@/components/explanation/helps";
import { PracticeList } from "@/components/practice/practice-list";
import { SoonButton } from "@/components/soon-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { features, isSoon, type FeatureId } from "@/config/features";
import { sections } from "@/config/sections";
import type { Breakdown as BreakdownData, Walkthrough } from "@/content/explanation";
import { questionMaterial } from "@/domain/ask-prompt";

import { MotionSample } from "./motion-sample";

export const metadata: Metadata = { title: "Style guide" };

const variants = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "destructive",
  "link",
] as const;

/** One screen for each kind of picture. */
const sample: Walkthrough = {
  diagrams: {
    parts: {
      title: "Parts",
      nodes: [
        { id: "user", label: "Browser", note: "", kind: "client", row: 0, col: 0 },
        { id: "api", label: "Order API", note: "checks and saves", kind: "compute", row: 0, col: 1 },
        { id: "db", label: "Database", note: "orders", kind: "data", row: 1, col: 1 },
      ],
      edges: [{ from: "user", to: "api", label: "POST /orders" }, { from: "api", to: "db", label: "one transaction" }],
      groups: [],
    },
  },
  screens: [
    { title: "The parts", text: "A request goes through the API into the database.", diagram: "parts" },
    {
      title: "In order",
      text: "The database has the last word on the stock.",
      sequence: {
        actors: ["Browser", "API", "Database"],
        messages: [
          { from: "Browser", to: "API", text: "POST /orders", kind: "ok" },
          { from: "API", to: "Database", text: "take one item", kind: "ok" },
          { from: "API", to: "Browser", text: "409 sold out", kind: "deny" },
        ],
      },
    },
    { title: "The layers", text: "Each one checks something else.", stack: [{ label: "Edge firewall", note: "blocks unwanted ports" }, { label: "Login", note: "proves who the user is" }] },
    { title: "Over time", text: "A token does not live forever.", timeline: [{ label: "Login", note: "a token is issued" }, { label: "15 minutes", note: "the token expires" }], code: "select * from token where user_id = 7 and expires_at > now();" },
    { title: "Remember", text: "Check at the last possible moment.", code: "update stock set n = n - 1 where id = 7 and n > 0;" },
  ],
};

/** A made-up system: beehives that report their weight. */
const sampleBreakdown: BreakdownData = {
  arch: {
    title: "Hive watch",
    nodes: [
      { id: "hive", label: "Hive scale", note: "weighs every hour", kind: "client", row: 0, col: 0 },
      { id: "radio", label: "Radio mast", note: "one per meadow", kind: "edge", row: 0, col: 1 },
      { id: "intake", label: "Intake", note: "checks and sorts", kind: "compute", row: 1, col: 1 },
      { id: "weights", label: "Weights", note: "one row per hour", kind: "data", row: 1, col: 2 },
      { id: "alarm", label: "Swarm alarm", note: "compares two hours", kind: "compute", row: 2, col: 1 },
      { id: "keeper", label: "Beekeeper", note: "phone", kind: "client", row: 2, col: 0 },
    ],
    edges: [
      { from: "hive", to: "radio", label: "sends the weight" },
      { from: "radio", to: "intake", label: "passes on a batch" },
      { from: "intake", to: "weights", label: "stores each hour once" },
      { from: "intake", to: "alarm", label: "reports a sudden loss", style: "async" },
      { from: "alarm", to: "keeper", label: "rings the phone" },
    ],
    groups: [],
  },
  deploy: {
    title: "Where it runs",
    nodes: [
      { id: "mast", label: "Radio mast", note: "keeps two days", kind: "edge", row: 0, col: 0 },
      { id: "a", label: "Service A", note: "intake and alarm", kind: "compute", row: 0, col: 1 },
      { id: "b", label: "Service B", note: "the same again", kind: "compute", row: 1, col: 1 },
      { id: "db", label: "Database", note: "managed", kind: "data", row: 0, col: 2 },
    ],
    edges: [
      { from: "mast", to: "a", label: "mobile network" },
      { from: "mast", to: "b", label: "when zone A is down" },
      { from: "a", to: "db" },
      { from: "b", to: "db" },
    ],
    groups: [{ label: "Zone A", nodes: ["a"] }, { label: "Zone B", nodes: ["b"] }],
  },
  flow: [
    { from: "hive", to: "radio", text: "The scale wakes up once an hour and sends one number." },
    { from: "radio", to: "intake", text: "The mast collects a whole meadow and sends it in one go." },
    { from: "intake", to: "intake", text: "It drops numbers that no hive can weigh." },
    { from: "intake", to: "weights", text: "Hive and hour are the key, so a repeated batch changes nothing." },
    { from: "alarm", to: "keeper", text: "Two kilos less within an hour is a swarm, and the phone rings." },
  ],
  explanation: [
    { title: "What decides the design", text: "The numbers are few and small. The batteries and the poor network in a meadow are the hard part." },
    { title: "Why a mast in between", text: "- The scales need only a weak radio.\n- The mast keeps two days when the network is gone." },
    { title: "The trade-off", text: "One weight an hour saves the battery, but a swarm is noticed up to an hour late." },
  ],
};
/** One that is new, one that was begun and one that is done. */
const samplePractices = [
  { id: "a", title: "Hive watch", prompt: "Design a system that weighs a thousand beehives every hour and calls the beekeeper when a swarm leaves.", level: 2 as const, minutes: 40, open: { number: 3, total: 5 }, last: null },
  { id: "b", title: "Honey market", prompt: "Design a market where beekeepers sell honey by the glass.", level: 1 as const, minutes: 35, open: null, last: null },
  { id: "c", title: "Meadow map", prompt: "Design a map that shows which meadows are in flower this week.", level: 3 as const, minutes: 40, open: null, last: { covered: 14, total: 22 } },
];
const sampleAnswer = "Scales send their weight to a mast once an hour. The mast passes batches on to a service, which stores them and calls the beekeeper when a hive suddenly gets lighter.";

/** An answered question about beehives. */
const sampleMaterial = questionMaterial({
  type: "choice",
  trackTitle: "System design",
  tag: "Sensors",
  level: 2,
  prompt: "Why does the hive scale send one number an hour?",
  options: ["To save the battery", "Bees dislike radio", "Weights never change", "The database is slow"],
  solution: { answer: "To save the battery", why: "The radio uses far more power than the scale." },
  given: { answer: { option: 1 } },
});

export default function StyleguidePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>Style guide</PageTitle>
        <ThemeToggle />
      </header>

      <section aria-labelledby="sections" className="flex flex-col gap-4">
        <Heading id="sections">
          Sections
        </Heading>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map(({ id, title }) => (
            <Card key={id} data-section={id}>
              <CardHeader>
                <CardTitle className="text-section">{title}</CardTitle>
                <CardDescription>data-section=&quot;{id}&quot;</CardDescription>
              </CardHeader>
              <CardContent>
                <Badge variant="section">3 due</Badge>
              </CardContent>
              <CardFooter>
                <Button variant="section">Start</Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="buttons" className="flex flex-col gap-4">
        <Heading id="buttons">
          Buttons
        </Heading>
        <div className="flex flex-wrap gap-3">
          {variants.map((variant) => (
            <Button key={variant} variant={variant} className="capitalize">
              {variant}
            </Button>
          ))}
          <Button disabled>Next (disabled for now)</Button>
        </div>
      </section>

      <section aria-labelledby="motion" data-section="review" className="flex flex-col gap-4">
        <Heading id="motion">
          Motion
        </Heading>
        <MotionSample />
      </section>

      <section aria-labelledby="helps" data-section="mix" className="flex flex-col gap-4">
        <Heading id="helps">
          Explained once more
        </Heading>
        <Helps texts={[{ feature: "simplify", text: "The same in simple words." }]} walkthrough={sample} />
      </section>

      <section aria-labelledby="parts" data-section="design" className="flex flex-col gap-4">
        <Heading id="parts">
          Model answer in parts
        </Heading>
        <Breakdown breakdown={sampleBreakdown} answer={sampleAnswer} simple="A bathroom scale under every beehive. When many bees leave at once, the hive gets lighter and the phone rings." />
      </section>

      <section aria-labelledby="parts-only" data-section="design" className="flex flex-col gap-4">
        <Heading id="parts-only">
          Model answer without simple words
        </Heading>
        <Breakdown breakdown={sampleBreakdown} answer={sampleAnswer} />
      </section>

      <section aria-labelledby="ask" className="flex flex-col gap-4">
        <Heading id="ask">
          A prompt for another agent
        </Heading>
        <AskQuestion material={sampleMaterial} />
      </section>

      <section aria-labelledby="soon" className="flex flex-col gap-4">
        <Heading id="soon">
          Coming later
        </Heading>
        <div className="flex flex-wrap gap-3">
          {(Object.keys(features) as FeatureId[]).filter(isSoon).map((id) => (
            <SoonButton key={id} feature={id} />
          ))}
        </div>
      </section>

      <div data-section="design">
        <PracticeList items={samplePractices} />
      </div>
    </main>
  );
}
