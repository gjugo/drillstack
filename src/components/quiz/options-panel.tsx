"use client";

import { useOptimistic } from "react";

import { saveSettingsAction } from "@/app/(app)/actions";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { levelNames, modeNames } from "@/config/labels";
import { levels, modes, type Level, type Mode } from "@/config/settings";
import { useAction } from "@/lib/use-action";

/** Difficulty and mode of the next set. */
export function QuizOptions(props: { level: Level; mode: Mode }) {
  const { run } = useAction({ allowMore: true });
  const [{ level, mode }, change] = useOptimistic(props, (now, next: Partial<typeof props>) => ({ ...now, ...next }));
  const save = (next: Partial<typeof props>) =>
    run(() => {
      change(next);
      return saveSettingsAction(next);
    });
  return (
    <div className="flex flex-col gap-3">
      <ToggleGroup aria-label="Difficulty" variant="section" value={[level]} onValueChange={([next]) => next && save({ level: next as Level })}>
        {levels.map((id) => (
          <ToggleGroupItem key={id} value={id}>
            {levelNames[id].label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="text-sm text-muted-foreground">{levelNames[level].hint}</p>
      <ToggleGroup aria-label="Mode" variant="section" value={[mode]} onValueChange={([next]) => next && save({ mode: next as Mode })}>
        {modes.map((id) => (
          <ToggleGroupItem key={id} value={id}>
            {modeNames[id]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
