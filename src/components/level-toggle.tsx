"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { levelNames } from "@/config/labels";
import { levels, type Level } from "@/config/settings";

export const LevelToggle = ({ value, onChange }: { value: Level; onChange: (level: Level) => void }) => (
  <ToggleGroup aria-label="Difficulty" variant="section" value={[value]} onValueChange={([next]) => next && onChange(next as Level)}>
    {levels.map((id) => (
      <ToggleGroupItem key={id} value={id}>
        {levelNames[id].label}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
);
