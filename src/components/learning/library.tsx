import { ArrowRight, Minus, Plus } from "lucide-react";
import Link from "next/link";

import { LinkButton } from "@/components/link-button";
import { BandTitle, Heading, SectionPage } from "@/components/page";
import { plural } from "@/lib/plural";

import { TrackSwitch } from "./track-chips";

const tabs = [
  { section: "tutorial", href: "/tutorials", label: "Tutorials" },
  { section: "code", href: "/coding", label: "Coding" },
  { section: "design", href: "/design", label: "Design" },
] as const;

type Kind = (typeof tabs)[number]["section"];

const tabOf = (kind: Kind) => tabs.find((t) => t.section === kind)!;

type Props = {
  kind: Kind;
  /** One of these, in words: "tutorial". */
  word: string;
  next: { id: string; title: string; meta: string } | null;
  doneToday: { title: string }[];
  /** A guest had today's. */
  isUsedUp: boolean;
  /** When there is nothing to show at all. */
  empty: string;
  children: React.ReactNode;
};

/** Everything of one kind: today's item on the band, all others below. */
export function LibraryPage({ kind, word, next, doneToday, isUsedUp, empty, children }: Props) {
  const { href, label } = tabOf(kind);
  const isDone = doneToday.length > 0;
  return (
    <SectionPage
      section={kind}
      top={
        <nav aria-label="Library" className="-mx-1 flex gap-1 pt-3">
          {tabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={tab.section === kind ? "page" : undefined}
              className="inline-flex min-h-11 flex-1 items-center justify-center px-3 text-lg font-bold underline-offset-4 hover:underline active:bg-press aria-[current=page]:bg-white aria-[current=page]:text-ink"
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      }
      band={
        <div className="flex flex-col items-start gap-3 pt-2">
          <p className="leading-snug font-medium">
            {isDone ? `Done today: ${doneToday.map((d) => d.title).join(",")}.` : `Today’s ${word}`}
            {isDone && next &&" Want another one?"}
          </p>
          <BandTitle>{next?.title ?? (isDone || isUsedUp ? "That was it for today" : "Nothing new today")}</BandTitle>
          {next ? (
            <>
              <p>{next.meta}</p>
              <LinkButton href={`${href}/${next.id}`} variant="paper" size="lg">
                Open
                <span className="sr-only"> today’s {word}</span>
                <ArrowRight aria-hidden className="size-5" />
              </LinkButton>
            </>
          ) : (
            <p>{isUsedUp ? "A guest’s next one comes tomorrow." : empty}</p>
          )}
        </div>
      }
      aria-label={label}
    >
      {children}
    </SectionPage>
  );
}

type Track = { id: string; title: string; isChosen: boolean; note: string };

/** The areas of a library. One can be open, by its address; the switch says whether it takes turns. */
export function Areas({ area, title, about, tracks, open, children }: { area: Kind; title: string; about: string; tracks: Track[]; open?: string; children: React.ReactNode }) {
  const { href } = tabOf(area);
  return (
    <section aria-labelledby="areas" className="pb-8">
      <Heading id="areas">
        {title}
      </Heading>
      <p className="pt-1 pb-4 text-pretty text-muted-foreground">{about}</p>
      <ul className="border-b-2 border-foreground">
        {tracks.map(({ id, title, note, isChosen }) => {
          const isOpen = id === open;
          const Sign = isOpen ? Minus : Plus;
          return (
            <li key={id} className="border-t-2 border-foreground">
              <div className="flex items-center gap-4">
                <Link
                  href={isOpen ? href : `${href}?track=${id}`}
                  scroll={false}
                  aria-expanded={isOpen}
                  className="group flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2"
                >
                  <Sign aria-hidden className="size-5 shrink-0 stroke-3 text-section" />
                  <span className="min-w-0 leading-tight">
                    <span className="block text-xl font-extrabold tracking-[-0.03em] underline-offset-4 group-hover:underline group-active:underline">{title}</span>
                    <span className="block text-sm text-muted-foreground tabular-nums">{note}</span>
                  </span>
                </Link>
                <TrackSwitch area={area} id={id} title={title} isChosen={isChosen} />
              </div>
              {isOpen && <div className="flex flex-col gap-3 pb-5 pl-8">{children}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Nobody can open what is not written yet, so it is only counted. */
export const MoreToCome = ({ count, word }: { count: number; word: string }) =>
  count > 0 && <p className="text-sm text-muted-foreground">{plural(count, `more ${word}`)} to come. The morning update writes one a day.</p>;
