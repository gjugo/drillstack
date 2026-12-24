"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { levelNames } from "@/config/labels";
import { levels, type Level } from "@/config/settings";
import { useAction } from "@/lib/use-action";

import { startAccountAction } from "../actions";

export function WelcomeForm({ tracks }: { tracks: { id: string; title: string }[] }) {
  const router = useRouter();
  const { run, isPending } = useAction();
  const [level, setLevel] = useState<Level>("mid");
  const [chosen, setChosen] = useState<string[]>([]);

  const start = () =>
    run(
      () => startAccountAction({ level, tracks: chosen, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      (tutorialId) => router.push(tutorialId ? `/tutorials/${tutorialId}` : "/home"),
    );

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>What do you want to practise?</h2>
          </CardTitle>
          <CardDescription>Choose at least one area. They take turns.</CardDescription>
        </CardHeader>
        <CardContent>
          <div role="group" aria-label="Areas" className="flex flex-wrap gap-2">
            {tracks.map(({ id, title }) => (
              <Toggle
                key={id}
                variant="section"
                pressed={chosen.includes(id)}
                onPressedChange={(on) => setChosen((all) => (on ? [...all, id] : all.filter((x) => x !== id)))}
              >
                {title}
              </Toggle>
            ))}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>What level is your interview?</h2>
          </CardTitle>
          <CardDescription>{levelNames[level].hint}</CardDescription>
        </CardHeader>
        <CardContent>
          <ToggleGroup aria-label="Level" variant="section" value={[level]} onValueChange={([next]) => next && setLevel(next as Level)}>
            {levels.map((id) => (
              <ToggleGroupItem key={id} value={id}>
                {levelNames[id].label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </CardContent>
      </Card>
      <Button variant="section" size="lg" className="self-start" disabled={!chosen.length || isPending} onClick={start}>
        Start with my first tutorial
      </Button>
    </>
  );
}
