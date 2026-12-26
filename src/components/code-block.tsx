import { cn } from "@/lib/utils";

import { CopyButton } from "./copy-button";

type Props = { code: string; name?: string; about?: string; copyLabel?: string; className?: string };

export function CodeBlock({ code, name, about, copyLabel, className }: Props) {
  return (
    <figure className="flex min-w-0 flex-col overflow-hidden border-2 border-input bg-muted/50" data-no-read>
      {name && (
        <figcaption className="flex items-center justify-between gap-3 border-b-2 border-input pl-3">
          <span className="min-w-0 py-2">
            <span className="block font-mono text-sm font-medium break-all">{name}</span>
            {about && <span className="block text-sm text-muted-foreground">{about}</span>}
          </span>
          <CopyButton text={code} label={copyLabel} />
        </figcaption>
      )}
      {/* focusable, so that it can be scrolled with the keyboard */}
      <pre tabIndex={0} className={cn("overflow-x-auto p-3 font-mono text-sm leading-relaxed", className)}>
        {code.replace(/^\n+|\s+$/g, "")}
      </pre>
    </figure>
  );
}
