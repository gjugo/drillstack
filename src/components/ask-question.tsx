"use client";

import { Check, Copy } from "lucide-react";
import { use, useId, useRef, useState } from "react";

import { materialAction } from "@/app/(app)/actions";
import { Fold } from "@/components/fold";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { features } from "@/config/features";
import { makePrompt } from "@/domain/ask-prompt";
import { copyText } from "@/lib/copy-text";
import { CurrentStep } from "@/lib/current-step";
import type { ContentKind } from "@/services/learning";

const { label, icon: Icon } = features.ask;
const results = {
  copied: "Copied. Now paste it into your agent.",
  failed: "Copying did not work here. The prompt is selected below: copy it by hand.",
};

type Props = {
  /** What the prompt says about the item. Undefined while it is on its way. */
  material?: string;
  /** Why there is none. */
  problem?: string;
  onOpen?: () => void;
};

/**
 * Makes a prompt of the reader's question and the item on the page, to paste
 * into an agent of their choice. The question never leaves the browser.
 */
export function AskQuestion({ material, problem, onOpen }: Props) {
  const id = useId();
  const step = use(CurrentStep);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<keyof typeof results>();
  const shown = useRef<HTMLTextAreaElement>(null);
  const prompt = material && makePrompt({ question, step, material });
  const status = problem ?? (prompt ? result && results[result] : "Getting the text of this page…");

  async function copy(button: Element) {
    if (!prompt) return;
    // Nothing may be awaited before this: Safari copies only within the tap.
    const done = await copyText(prompt, button);
    setResult(done ? "copied" : "failed");
    if (done || !shown.current) return;
    shown.current.closest("details")!.open = true;
    shown.current.focus();
    shown.current.select();
  }

  function change(isOpen: boolean) {
    setResult(undefined);
    if (isOpen) onOpen?.();
  }

  return (
    <Dialog onOpenChange={change}>
      <DialogTrigger render={<Button variant="outline" className="self-start" data-no-read />}>
        <Icon aria-hidden />
        {label}
      </DialogTrigger>
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>Copy the prompt and paste it into Claude, ChatGPT or another agent. It has your question and everything needed from this page.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor={id}>Your question</Label>
          <Textarea
            id={id}
            className="max-h-60 min-h-24"
            placeholder="You can also leave this empty and ask there."
            value={question}
            onChange={(e) => {
              setQuestion(e.target.value);
              setResult(undefined);
            }}
          />
        </div>
        <Button size="lg" className="shrink-0" disabled={!prompt} onClick={(e) => copy(e.currentTarget)}>
          {result === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
          Copy prompt
        </Button>
        {/* It is there before its text, or screen readers would miss it. */}
        <p role="status" className="min-h-6">
          {status}
        </p>
        {prompt && (
          <Fold title="Show the prompt">
            <Textarea ref={shown} readOnly aria-label="The whole prompt" className="max-h-80 min-h-60 font-mono text-sm" value={prompt} />
          </Fold>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * The same for a tutorial or lesson. Its text is long, so it is fetched when
 * the dialog opens instead of being sent with every page.
 */
export function AskAboutContent({ kind, id }: { kind: ContentKind; id: string }) {
  const [material, setMaterial] = useState<string>();
  const [problem, setProblem] = useState<string>();

  async function load() {
    if (material) return;
    setProblem(undefined);
    try {
      const loaded = await materialAction({ kind, id });
      if (loaded.error === undefined) setMaterial(loaded.data);
      else setProblem(loaded.error);
    } catch {
      setProblem("The text of this page could not be loaded. Check your connection, then close this and open it again.");
    }
  }

  // Closed and opened again, it can be asked for twice: one that failed says nothing about the text that came.
  return <AskQuestion material={material} problem={material ? undefined : problem} onOpen={load} />;
}
