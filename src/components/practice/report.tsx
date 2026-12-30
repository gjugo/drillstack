import { Fold } from "@/components/fold";
import { LinkButton } from "@/components/link-button";
import { ActionBar, BandTitle, Heading, SectionPage } from "@/components/page";
import { Prose } from "@/components/text";
import { barNames, phaseNames } from "@/config/labels";
import { bars } from "@/domain/practice";
import { plural } from "@/lib/plural";
import { cn } from "@/lib/utils";
import type { PracticePage } from "@/services/practice";

type Props = Extract<PracticePage, { status: "finished" }> & { /** Starts another one, or says why not. */ again: React.ReactNode };

const minutes = (seconds: number) => (seconds < 60 ? "under a minute" : `${Math.round(seconds / 60)} min`);

/** One cell for each point. The numbers stand next to them as text. */
const Cells = ({ covered, total }: { covered: number; total: number }) => (
  <span aria-hidden className="flex gap-1">
    {Array.from({ length: total }, (_, i) => (
      <span key={i} className={cn("size-4 border-2 border-section", i < covered && "bg-section")} />
    ))}
  </span>
);

/** What a finished practice says. Counts only: readers judged themselves, so it passes no verdict on them. */
export function PracticeReport({ title, report, notes, answers, weakest, practices, again }: Props) {
  const next = bars.flatMap((level) => report.phases.flatMap((p) => p.missed.filter((m) => m.level === level))).slice(0, 3);
  return (
    <SectionPage
      section="design"
      hasLetter
      back={{ href: "/design", label: "Design" }}
      band={
        <div className="flex flex-col gap-2 pb-4">
          <p className="text-lg font-medium">{title}</p>
          <BandTitle className="tabular-nums">
            {report.covered} of {report.total} points covered
          </BandTitle>
          <p>In {minutes(report.seconds)}, by your own judgement.</p>
        </div>
      }
    >
      <section className="flex flex-col gap-3">
        <Heading>Phase by phase</Heading>
        <div className="flex flex-col [&>details+details]:border-t-0">
          {report.phases.map(({ id, seconds, covered, total, missed }) => {
            const own = notes.find((n) => n.id === id)?.notes;
            const answer = answers[id];
            return (
              <Fold
                key={id}
                title={
                  <span className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-lg leading-tight">
                      {phaseNames[id]}
                      <span className="block text-sm font-normal text-muted-foreground">{minutes(seconds)}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <Cells covered={covered} total={total} />
                      <span className="w-14 text-right tabular-nums max-sm:text-left">
                        {covered} of {total}
                      </span>
                    </span>
                  </span>
                }
              >
                {missed.length > 0 && (
                  <>
                    <Heading size="sm">Missed</Heading>
                    <ul className="list-disc pl-5">
                      {missed.map(({ text, level }, i) => (
                        <li key={i} className="max-w-prose">
                          {text} <span className="text-muted-foreground">({barNames[level]})</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {own && (
                  <>
                    <Heading size="sm">Your notes</Heading>
                    <Prose className="max-w-prose break-words text-muted-foreground">{own}</Prose>
                  </>
                )}
                {answer && (
                  <>
                    <Heading size="sm">Reference answer</Heading>
                    <Prose className="max-w-prose">{answer}</Prose>
                  </>
                )}
              </Fold>
            );
          })}
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <Heading>By level</Heading>
        <p className="text-muted-foreground">Each point has the lowest level at which interviewers expect it.</p>
        <dl className="divide-y border-y">
          {report.levels.map(({ level, covered, total }) => (
            <div key={level} className="flex min-h-11 items-center justify-between gap-3 py-2">
              <dt className="font-bold">{barNames[level]}</dt>
              <dd className="tabular-nums">
                {covered} of {total}
              </dd>
            </div>
          ))}
        </dl>
        {report.reached && <p>You covered most of what is expected up to {barNames[report.reached].toLowerCase()}.</p>}
      </section>
      {next.length > 0 && (
        <section className="flex flex-col gap-3">
          <Heading>What to look at next</Heading>
          <ul className="list-disc pl-5">
            {next.map(({ text }, i) => (
              <li key={i} className="max-w-prose">
                {text}
              </li>
            ))}
          </ul>
          {weakest && (
            <p>
              Your weakest phase {practices > 1 ? `in ${plural(practices, "practice")}` : "here"}: <strong>{phaseNames[weakest]}</strong>.
            </p>
          )}
        </section>
      )}
      <div className="flex flex-col items-start gap-3 pb-6">{again}</div>
      <ActionBar>
        <LinkButton href="/design" variant="section" size="lg" className="flex-1">
          Back to the designs
        </LinkButton>
      </ActionBar>
    </SectionPage>
  );
}
