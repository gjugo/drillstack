"use client";

import { saveSettingsAction } from "@/app/(app)/actions";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { levelNames, modeNames } from "@/config/labels";
import { levels, modes, type Level, type Mode } from "@/config/settings";
import { choicePoints, questionLevels } from "@/domain/scoring";
import { useOptimisticAction } from "@/lib/use-action";

/** Difficulty and mode of the next set. */
export function QuizOptions(props: { level: Level; mode: Mode }) {
  const [{ level, mode }, save] = useOptimisticAction(props, saveSettingsAction, (now, next: Partial<typeof props>) => ({ ...now, ...next }));
  return (
    <div className="flex flex-col gap-3">
      <ToggleGroup aria-label="Difficulty" variant="section" value={[level]} onValueChange={([next]) => next && save({ level: next as Level })}>
        {levels.map((id) => (
          <ToggleGroupItem key={id} value={id}>
            {levelNames[id].label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="text-sm text-muted-foreground">
        {levelNames[level].hint} A right answer pays{" "}
        {questionLevels.map((l) => choicePoints(l, true, mode)).join(", ")} points: easy, medium, hard.
      </p>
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
