"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { TrackToggles } from "@/components/learning/track-chips";
import { LevelToggle } from "@/components/level-toggle";
import { ActionBar } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { levelNames } from "@/config/labels";
import type { Level } from "@/config/settings";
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
          <TrackToggles
            label="Areas"
            tracks={tracks.map((t) => ({ ...t, isChosen: chosen.includes(t.id) }))}
            onChange={({ id, isChosen }) => setChosen((all) => (isChosen ? [...all, id] : all.filter((x) => x !== id)))}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Which level fits you?</h2>
          </CardTitle>
          <CardDescription>{levelNames[level].hint}</CardDescription>
        </CardHeader>
        <CardContent>
          <LevelToggle value={level} onChange={setLevel} />
        </CardContent>
      </Card>
      <ActionBar>
        <Button variant="section" size="lg" className="flex-1" disabled={!chosen.length || isPending} onClick={start}>
          Start with my first tutorial
        </Button>
      </ActionBar>
    </>
  );
}
