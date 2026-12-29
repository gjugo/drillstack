import { Check, X } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CodeBlock } from "@/components/code-block";
import { AskAboutContent } from "@/components/ask-question";
import { Helps } from "@/components/explanation/helps";
import { GuestLimit } from "@/components/learning/guest-limit";
import { DraftNote } from "@/components/learning/draft-note";
import { FinishButton } from "@/components/learning/finish-button";
import { NextPart } from "@/components/learning/next-part";
import { PriorityToggle } from "@/components/learning/topic-controls";
import { UndoButton } from "@/components/learning/undo-button";
import { ReadAloud } from "@/components/read-aloud";
import { ActionBar, BandTitle, SectionPage } from "@/components/page";
import { Label, Links, Prose, Terms, TextLink } from "@/components/text";
import { topicLevelNames } from "@/config/labels";
import { hashSource } from "@/content/explanation";
import { cachedTutorial } from "@/lib/cached";
import { withDraft } from "@/lib/drafts";
import { requireUser } from "@/lib/session";
import { getTutorial, getTutorials } from "@/services/learning";
import { getSettings } from "@/services/users";

export const metadata: Metadata = { title: "Tutorial" };

const endOfText = "end-of-text";

export default async function TutorialPage({ params }: PageProps<"/tutorials/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const found = await withDraft(user, await cachedTutorial(id), () => getTutorial(id, "draft"));
  if (!found) notFound();
  const { item: tutorial, isDraft } = found;
  const [{ tracks, next, doneToday }, { quiet }] = await Promise.all([getTutorials(user.id), getSettings(user.id)]);
  const track = tracks.find((t) => t.id === tutorial.trackId)!;
  const topic = track.topics.find((t) => t.id === tutorial.topicId)!;
  const part = topic.parts.find((p) => p.id === id);
  if (user.isAnonymous && !part?.isOpen) return <GuestLimit section="tutorial" href="/tutorials" />;
  const isDone = Boolean(part?.doneOn);
  const { body } = tutorial;

  return (
    <SectionPage
      section="tutorial"
      data-read-area
      band={
        <div className="flex flex-col gap-3">
          <BandTitle>{tutorial.title}</BandTitle>
          <p className="font-medium" data-no-read>
            {track.title} · {topicLevelNames[tutorial.level]}
            {tutorial.part > 1 && ` · part ${tutorial.part}`} · {tutorial.minutes} min read
          </p>
        </div>
      }
    >
      {isDraft && <DraftNote />}
      <div className="-mt-3 -ml-4" data-no-read>
        <ReadAloud />
      </div>
      <Prose className="text-xl leading-normal font-medium text-pretty">{body.intro}</Prose>
      <section>
        <Label>Why it exists</Label>
        <Prose>{body.problem}</Prose>
      </section>
      <section className="flex flex-col gap-2">
        <Label>Main concepts</Label>
        <Terms items={body.concepts} />
      </section>
      <section>
        <Label>How it works</Label>
        <Prose>{body.how}</Prose>
      </section>
      <CodeBlock name="Example" code={body.example} />
      <div className="grid gap-6 sm:grid-cols-2">
        <When title="Use it when" items={body.useWhen} icon={<Check aria-hidden className="mt-0.5 size-5 shrink-0 stroke-3 text-success" />} />
        <When title="Skip it when" items={body.avoidWhen} icon={<X aria-hidden className="mt-0.5 size-5 shrink-0 stroke-3 text-destructive" />} />
      </div>
      <div id={endOfText}>
        <Prose className="bg-band p-4 text-lg font-bold text-white">Remember: {body.remember}</Prose>
      </div>
      <section>
        <Label>Official docs</Label>
        <Links items={body.docs} />
      </section>
      <div className="flex flex-col items-start gap-4 border-t pt-4" data-no-read>
        {isDone && <p>{part?.hasQuestions ? "Its questions are part of your daily review." : "It has no questions yet. They join your daily review as soon as they are written."}</p>}
        {!user.isAnonymous && doneToday.some((t) => t.id === id) && <UndoButton kind="tutorial" id={id} />}
        {/* The star changes which tutorial is the guest's one for today, and would take away the one they are reading. */}
        {(!user.isAnonymous || isDone) && <PriorityToggle topicId={topic.id} title={topic.title} state={topic.state} />}
        {isDone && next && <TextLink href={`/tutorials/${next.id}`}>Read another: {next.title}</TextLink>}
        <Helps walkthrough={tutorial.walkthrough} />
        {/* A new one for a corrected text, or it would keep the old one. */}
        <AskAboutContent key={hashSource({ title: tutorial.title, body })} kind="tutorial" id={id} />
        <TextLink href="/tutorials" className="mb-2">
          All tutorials
        </TextLink>
      </div>
      {!isDraft && (
        <ActionBar>
          <FinishButton kind="tutorial" id={id} isDone={isDone} quiet={quiet} end={endOfText} next={isDone && <NextPart userId={user.id} />} />
        </ActionBar>
      )}
    </SectionPage>
  );
}

function When({ title, items, icon }: { title: string; items: string[]; icon: React.ReactNode }) {
  return (
    <section>
      <Label>{title}</Label>
      <ul className="flex flex-col gap-1.5 pt-1">
        {items.map((item) => (
          <li key={item} className="flex gap-2 leading-snug">
            {icon}
            <span data-read>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
