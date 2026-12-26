"use client";

import { chooseTrackAction } from "@/app/(app)/actions";
import { Switch } from "@/components/ui/switch";
import { Toggle } from "@/components/ui/toggle";
import { useOptimisticAction } from "@/lib/use-action";
import type { Area } from "@/services/choices";

type Track = { id: string; title: string; isChosen: boolean };
type Change = Pick<Track, "id" | "isChosen">;

/** The areas that take turns. Every tap is saved; at least one stays chosen. */
export function TrackChips({ area, tracks }: { area: Area; tracks: Track[] }) {
  const [shown, choose] = useOptimisticAction(
    tracks,
    ({ id, isChosen }: Change) => chooseTrackAction({ area, trackId: id, isChosen }),
    (now, change) => now.map((t) => (t.id === change.id ? { ...t, ...change } : t)),
  );
  return <TrackToggles tracks={shown} label="Areas" onChange={choose} />;
}

/** The same choice for one area in a list. */
export function TrackSwitch({ area, id, title, isChosen }: { area: Area } & Track) {
  const [isOn, choose] = useOptimisticAction(isChosen, (isChosen: boolean) => chooseTrackAction({ area, trackId: id, isChosen }));
  return <Switch aria-label={`Takes turns: ${title}`} checked={isOn} onCheckedChange={choose} />;
}

type TogglesProps = { tracks: Track[]; label: string; onChange: (change: Change) => void };

export function TrackToggles({ tracks, label, onChange }: TogglesProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {tracks.map(({ id, title, isChosen }) => (
        <Toggle
          key={id}
          variant="section"
          pressed={isChosen}
          onPressedChange={(isChosen) => onChange({ id, isChosen })}
        >
          {title}
        </Toggle>
      ))}
    </div>
  );
}
