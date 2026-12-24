"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/lib/use-action";

import { deleteAccountAction } from "../actions";

/** Asks for the address, so that nobody deletes an account by accident. */
export function DeleteAccount({ email }: { email: string }) {
  const router = useRouter();
  const { run, isPending } = useAction();
  const [typed, setTyped] = useState("");
  const isSame = typed.trim().toLowerCase() === email.toLowerCase();
  return (
    <Dialog onOpenChange={() => setTyped("")}>
      <DialogTrigger render={<Button variant="destructive" />}>Delete my account</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            Your progress, points, settings and reports are deleted at once. Nobody can bring them back. Download your data first if you
            want to keep it.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => deleteAccountAction({ email: typed }),
              () => {
                router.push("/sign-in?deleted=1");
                router.refresh();
              },
            );
          }}
        >
          <Label htmlFor="confirm-email">Type {email} to confirm</Label>
          <Input id="confirm-email" autoComplete="off" value={typed} onChange={(event) => setTyped(event.target.value)} />
          <Button type="submit" variant="destructive" disabled={!isSame || isPending}>
            Delete everything
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
