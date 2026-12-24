"use client";

import { useOptimistic } from "react";

import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { useAction } from "@/lib/use-action";

import { saveSettingsAction } from "../actions";

export function TimezoneSelect({ timezone, timezones }: { timezone: string; timezones: string[] }) {
  const { run } = useAction({ allowMore: true });
  const [value, change] = useOptimistic(timezone);
  return (
    <NativeSelect
      aria-label="Time zone"
      value={value}
      onChange={({ target }) =>
        run(() => {
          change(target.value);
          return saveSettingsAction({ timezone: target.value });
        })
      }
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
  const { run } = useAction({ allowMore: true });
  const [isQuiet, change] = useOptimistic(quiet);
  return (
    <label className="flex min-h-11 items-center gap-3">
      <Switch
        checked={!isQuiet}
        onCheckedChange={(on) =>
          run(() => {
            change(!on);
            return saveSettingsAction({ quiet: !on });
          })
        }
      />
      Stars and phrases
    </label>
  );
}
