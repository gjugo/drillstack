import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<"button">, "children" | "type"> & {
  number: number;
  text: string;
  /** Before an answer, the chosen one while it is checked, the right one, the wrong one that was chosen, or one of the rest. */
  state: "open" | "chosen" | "right" | "wrong" | "rest";
  /** On a coloured band: no border until there is an answer, and larger text. */
  onBand?: boolean;
};

/** The check or the cross is drawn, the second line of the cross a little later. */
const drawn = "size-4 [&>path]:animate-draw [&>path+path]:[animation-delay:80ms]";

/** One answer of a quiz question. */
export function AnswerOption({ number, text, state, onBand, className, ...props }: Props) {
  return (
    <button
      type="button"
      aria-busy={state === "chosen" || undefined}
      className={cn(
        "flex min-h-12 items-start gap-3 border-2 bg-card p-3 text-left leading-snug text-foreground transition-colors",
        onBand ? "border-transparent text-lg outline-white" : "border-input",
        state === "open" && [
          "hover:border-section hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]",
          "enabled:active:border-section enabled:active:bg-[color-mix(in_oklab,var(--foreground)_12%,var(--card))] enabled:active:duration-0",
        ],
        state === "chosen" && "border-section",
        state === "right" && "border-success bg-[color-mix(in_oklab,var(--success)_10%,var(--card))]",
        state === "wrong" && "border-destructive bg-[color-mix(in_oklab,var(--destructive)_10%,var(--card))]",
        state === "rest" && "text-muted-foreground",
        className,
      )}
      {...props}
    >
      <span className={cn("grid size-6 shrink-0 place-items-center border text-sm font-bold", state === "chosen" ? "border-section bg-section text-section-foreground" : "text-muted-foreground")} aria-hidden>
        {state === "right" ? <Check className={cn(drawn, "text-success")} /> : state === "wrong" ? <X className={cn(drawn, "text-destructive")} /> : number}
      </span>
      <span className="min-w-0 break-words whitespace-pre-line" data-read>
        {text}
      </span>
      {state === "right" && <span className="sr-only">(right answer)</span>}
      {state === "wrong" && <span className="sr-only">(your answer)</span>}
    </button>
  );
}
