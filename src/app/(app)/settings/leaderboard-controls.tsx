"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/lib/use-action";

import { joinBoardAction, leaveBoardAction } from "../actions";

/** Nobody is on the board before they have chosen a nickname here. */
export function LeaderboardControls({ nickname }: { nickname: string | null }) {
  const { run, isPending } = useAction();
  const [typed, setTyped] = useState(nickname ?? "");
  return (
    <form
      className="flex w-full flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () => joinBoardAction({ nickname: typed }),
          () => toast.success(nickname ? "Your nickname was changed." : "You are on the leaderboard."),
        );
      }}
    >
      <Label htmlFor="nickname">Nickname</Label>
      <Input id="nickname" autoComplete="off" maxLength={40} value={typed} onChange={(event) => setTyped(event.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!typed.trim() || typed.trim() === nickname || isPending}>
          {nickname ? "Change nickname" : "Join"}
        </Button>
        {nickname && (
          <Button
            variant="outline"
            disabled={isPending}
            onClick={() =>
              run(leaveBoardAction, () => {
                setTyped("");
                toast.success("You left the leaderboard. Your nickname was deleted.");
              })
            }
          >
            Leave the leaderboard
          </Button>
        )}
      </div>
    </form>
  );
}
