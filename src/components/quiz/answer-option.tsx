import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<"button">, "children" | "type"> & {
  number: number;
  text: string;
  /** Before an answer, the right one, the wrong one that was chosen, or one of the rest. */
  state: "open" | "right" | "wrong" | "rest";
  /** `band`: square and larger, for a row on a coloured band. */
  variant?: "default" | "band";
};

/** One answer of a quiz question. */
export function AnswerOption({ number, text, state, variant = "default", className, ...props }: Props) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-12 items-start gap-3 border bg-card px-3 py-3 text-left leading-snug transition-colors outline-none focus-visible:ring-3 focus-visible:ring-section/50",
        variant === "band" ? "text-lg text-foreground" : "rounded-lg",
        state === "open" && "hover:border-section hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]",
        state === "right" && "border-success bg-[color-mix(in_oklab,var(--success)_10%,var(--card))]",
        state === "wrong" && "border-destructive bg-[color-mix(in_oklab,var(--destructive)_10%,var(--card))]",
        state === "rest" && "text-muted-foreground",
        className,
      )}
      {...props}
    >
      <span className="grid size-6 shrink-0 place-items-center rounded border text-sm text-muted-foreground" aria-hidden>
        {state === "right" ? <Check className="size-4 text-success" /> : state === "wrong" ? <X className="size-4 text-destructive" /> : number}
      </span>
      <span className="min-w-0 break-words whitespace-pre-line" data-read>
        {text}
      </span>
      {state === "right" && <span className="sr-only">(right answer)</span>}
      {state === "wrong" && <span className="sr-only">(your answer)</span>}
    </button>
  );
}
