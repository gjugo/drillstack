"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const themes = [
  { id: "system", label: "Follow the system", icon: Monitor },
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
];

const subscribe = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  // The stored choice is only known in the browser.
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return (
    <ToggleGroup
      aria-label="Colour theme"
      variant="outline"
      value={mounted && theme ? [theme] : []}
      onValueChange={([next]) => next && setTheme(next)}
    >
      {themes.map(({ id, label, icon: Icon }) => (
        <ToggleGroupItem key={id} value={id} aria-label={label}>
          <Icon aria-hidden />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
