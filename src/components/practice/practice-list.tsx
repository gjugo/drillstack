import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Fold } from "@/components/fold";
import { Heading } from "@/components/page";
import { questionLevelNames } from "@/config/labels";
import type { PracticeItem } from "@/services/practice";

const shown = 5;

function Row({ id, title, prompt, level, minutes, open, last }: PracticeItem) {
  const state = open ? `Phase ${open.number} of ${open.total}` : last && `Done · ${last.covered} of ${last.total} points`;
  return (
    <li>
      <Link href={`/design/practice/${id}`} className="group flex min-h-14 items-center gap-3 py-3 underline-offset-4">
        <span className="min-w-0 flex-1 leading-snug">
          <span className="block font-bold break-words group-hover:underline group-active:underline">{title}</span>
          <span className="line-clamp-2">{prompt}</span>
          <span className="block text-sm text-muted-foreground tabular-nums">
            {questionLevelNames[level]} · {minutes} min
            {state && <span className="font-bold text-section"> · {state}</span>}
          </span>
        </span>
        <ArrowRight aria-hidden className="size-5 shrink-0" />
      </Link>
    </li>
  );
}

/** The design questions that can be worked through like in an interview. */
export function PracticeList({ items }: { items: PracticeItem[] }) {
  if (!items.length) return null;
  const more = items.slice(shown);
  return (
    <section aria-labelledby="practice" className="pb-8">
      <Heading id="practice">Practise it yourself</Heading>
      <p className="pt-1 pb-4 text-pretty text-muted-foreground">One question in the phases of an interview. Your notes are saved, so you can stop and go on later.</p>
      <ul className="divide-y border-y-2 border-foreground">
        {items.slice(0, shown).map((item) => (
          <Row key={item.id} {...item} />
        ))}
      </ul>
      {more.length > 0 && (
        <Fold title={`${more.length} more to practise`}>
          <ul className="divide-y">
            {more.map((item) => (
              <Row key={item.id} {...item} />
            ))}
          </ul>
        </Fold>
      )}
    </section>
  );
}
