import { Check, X } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CodeBlock } from "@/components/code-block";
import { GuestLimit } from "@/components/learning/guest-limit";
import { ContentCard } from "@/components/learning/content-card";
import { DraftNote } from "@/components/learning/draft-note";
import { FinishButton } from "@/components/learning/finish-button";
import { PriorityToggle } from "@/components/learning/topic-controls";
import { ReadAloud } from "@/components/read-aloud";
import { Page } from "@/components/page";
import { SoonRow } from "@/components/soon-row";
import { Label, Links, Prose, Terms, TextLink } from "@/components/text";
import { LinkButton } from "@/components/link-button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { topicLevelNames } from "@/config/labels";
import { cachedTutorial } from "@/lib/cached";
import { withDraft } from "@/lib/drafts";
import { requireUser } from "@/lib/session";
import { getTutorial, getTutorials } from "@/services/learning";
import { getSettings } from "@/services/users";

export const metadata: Metadata = { title: "Tutorial" };

export default async function TutorialPage({ params }: PageProps<"/tutorials/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const found = await withDraft(user, await cachedTutorial(id), () => getTutorial(id, "draft"));
  if (!found) notFound();
  const { item: tutorial, isDraft } = found;
  const [{ tracks, next }, { quiet }] = await Promise.all([getTutorials(user.id), getSettings(user.id)]);
  const track = tracks.find((t) => t.id === tutorial.trackId)!;
  const topic = track.topics.find((t) => t.id === tutorial.topicId)!;
  const part = topic.parts.find((p) => p.id === id);
  if (user.isAnonymous && !part?.isOpen) return <GuestLimit section="tutorial" href="/tutorials" />;
  const isDone = Boolean(part?.doneOn);
  const { body } = tutorial;

  return (
    <Page section="tutorial">
      {isDraft && <DraftNote />}
      <Card data-read-area>
        <CardHeader>
          <div className="flex flex-wrap justify-between gap-2 text-muted-foreground" data-no-read>
            <p>
              <span className="font-semibold text-section">{track.title}</span> · topic {track.topics.indexOf(topic) + 1} of{" "}
              {track.topics.length} · {topicLevelNames[tutorial.level]}
              {tutorial.part > 1 && ` · part ${tutorial.part}`}
            </p>
            <p>{tutorial.minutes} min read</p>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 text-base">
          <div>
            <h1 className="text-2xl leading-tight font-semibold tracking-tight">{tutorial.title}</h1>
            <div className="-ml-4" data-no-read>
              <ReadAloud />
            </div>
          </div>
          <Prose className="text-lg">{body.intro}</Prose>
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
          <div className="grid gap-5 sm:grid-cols-2">
            <When title="Use it when" items={body.useWhen} icon={<Check aria-hidden className="mt-1 size-4 shrink-0 text-success" />} />
            <When title="Skip it when" items={body.avoidWhen} icon={<X aria-hidden className="mt-1 size-4 shrink-0 text-destructive" />} />
          </div>
          <Prose className="rounded-lg border-l-4 border-section bg-section/10 p-3">Remember: {body.remember}</Prose>
          <section>
            <Label>Official docs</Label>
            <Links items={body.docs} />
          </section>
          <div className="flex flex-wrap items-center gap-3 border-t pt-5" data-no-read>
            {!isDraft && <FinishButton kind="tutorial" id={id} isDone={isDone} quiet={quiet} />}
            {/* The star changes which tutorial is the guest's one for today, and would take away the one they are reading. */}
            {(!user.isAnonymous || isDone) && <PriorityToggle topicId={topic.id} title={topic.title} state={topic.state} />}
          </div>
          {isDone && (
            <div className="flex flex-col gap-3" data-no-read>
              <p className="text-muted-foreground">Its questions are part of your daily review.</p>
              {next && <ContentCard href={`/tutorials/${next.id}`} title={next.title} meta={`Next: ${next.trackTitle}`} status="New" />}
              <div className="flex flex-wrap gap-3">
                <LinkButton href="/review" variant="outline">
                  Daily review
                </LinkButton>
                <LinkButton href="/home" variant="outline">
                  Back to the overview
                </LinkButton>
              </div>
            </div>
          )}
          <SoonRow features={["walkthrough", "ask"]} />
        </CardContent>
      </Card>
      <TextLink href="/tutorials" className="self-start">
        All topics
      </TextLink>
    </Page>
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
