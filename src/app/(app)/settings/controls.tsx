"use client";

import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { useOptimisticAction } from "@/lib/use-action";

import { saveSettingsAction } from "../actions";

export function TimezoneSelect({ timezone, timezones }: { timezone: string; timezones: string[] }) {
  const [value, save] = useOptimisticAction(timezone, (timezone: string) => saveSettingsAction({ timezone }));
  return (
    <NativeSelect
      aria-label="Time zone"
      value={value}
      onChange={({ target }) => save(target.value)}
    >
      {timezones.map((zone) => (
        <NativeSelectOption key={zone} value={zone}>
          {zone.replaceAll("_", " ")}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

export function QuietSwitch({ quiet }: { quiet: boolean }) {
  const [isQuiet, save] = useOptimisticAction(quiet, (quiet: boolean) => saveSettingsAction({ quiet }));
  return (
    <label className="flex min-h-11 items-center gap-3">
      <Switch
        checked={!isQuiet}
        onCheckedChange={(on) => save(!on)}
      />
      Stars and phrases
    </label>
  );
}
