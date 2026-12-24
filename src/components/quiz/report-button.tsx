"use client";

import { Flag } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { reportQuestionAction } from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { maxReportLength } from "@/config/settings";
import { useAction } from "@/lib/use-action";

export function ReportButton({ questionId }: { questionId: string }) {
  const { run, isPending } = useAction();
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState("");

  function send() {
    run(
      () => reportQuestionAction({ questionId, text }),
      () => {
        setIsOpen(false);
        setText("");
        toast("Thank you. Your report was sent.");
      },
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger render={<Button variant="ghost" className="self-start text-muted-foreground" data-no-read />}>
        <Flag aria-hidden /> Report a problem
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>What is wrong with this question?</DialogTitle>
          <DialogDescription>For example a wrong answer, two right options, or a dead link.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          <Textarea aria-label="The problem" className="min-h-28" maxLength={maxReportLength} value={text} onChange={(event) => setText(event.target.value)} />
          <Button type="submit" disabled={!text.trim() || isPending}>
            Send report
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
