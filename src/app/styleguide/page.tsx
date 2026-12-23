import type { Metadata } from "next";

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
import { features, type FeatureId } from "@/config/features";
import { sections } from "@/config/sections";

export const metadata: Metadata = { title: "Style guide" };

const variants = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "destructive",
  "link",
] as const;

export default function StyleguidePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Style guide</h1>
        <ThemeToggle />
      </header>

      <section aria-labelledby="sections" className="flex flex-col gap-4">
        <h2 id="sections" className="text-lg font-medium">
          Sections
        </h2>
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
        <h2 id="buttons" className="text-lg font-medium">
          Buttons
        </h2>
        <div className="flex flex-wrap gap-3">
          {variants.map((variant) => (
            <Button key={variant} variant={variant} className="capitalize">
              {variant}
            </Button>
          ))}
          <Button disabled>Next (disabled for now)</Button>
        </div>
      </section>

      <section aria-labelledby="soon" className="flex flex-col gap-4">
        <h2 id="soon" className="text-lg font-medium">
          Coming later
        </h2>
        <div className="flex flex-wrap gap-3">
          {(Object.keys(features) as FeatureId[]).map((id) => (
            <SoonButton key={id} feature={id} />
          ))}
        </div>
      </section>
    </main>
  );
}
