import type { Metadata } from "next";

import { Heading, PageTitle } from "@/components/page";
import { Helps } from "@/components/explanation/helps";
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
import type { Walkthrough } from "@/content/explanation";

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

      <section aria-labelledby="helps" data-section="mix" className="flex flex-col gap-4">
        <Heading id="helps">
          Explained once more
        </Heading>
        <Helps texts={[{ feature: "simplify", text: "The same in simple words." }]} walkthrough={sample} />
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
    </main>
  );
}
