"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/lib/use-action";

import { inviteAction, removeInvitationAction } from "../actions";

export function InviteForm() {
  const { run, isPending } = useAction();
  const [typed, setTyped] = useState("");
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () => inviteAction({ email: typed }),
          () => {
            // Not what was typed since: cut off in the middle, it could be somebody else's address.
            setTyped((now) => (now === typed ? "" : now));
            toast.success("Invited. Now tell them, the app does not.");
          },
        );
      }}
    >
      <Label htmlFor="invited">E-mail address</Label>
      <Input id="invited" type="email" autoComplete="off" required value={typed} onChange={(event) => setTyped(event.target.value)} />
      <Button type="submit" className="self-start" disabled={!typed.trim() || isPending}>
        Invite
      </Button>
    </form>
  );
}

export function RemoveInvitationButton({ email }: { email: string }) {
  const { run, isPending } = useAction();
  return (
    <Button variant="outline" aria-label={`Remove ${email}`} disabled={isPending} onClick={() => run(() => removeInvitationAction({ email }))}>
      Remove
    </Button>
  );
}
