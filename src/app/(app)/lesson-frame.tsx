import { notFound } from "next/navigation";

import { Steps } from "@/components/lesson/steps";
import { FinishButton } from "@/components/learning/finish-button";
import { GuestLimit } from "@/components/learning/guest-limit";
import { DraftNote } from "@/components/learning/draft-note";
import { Page } from "@/components/page";
import { SoonRow } from "@/components/soon-row";
import { Links, Prose, TextLink } from "@/components/text";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { LessonBody } from "@/content/lesson";
import { cachedLesson } from "@/lib/cached";
import { withDraft } from "@/lib/drafts";
import { requireUser } from "@/lib/session";
import { getTracks } from "@/services/choices";
import { getDoneOn, getLesson, getLessons, type LessonKind } from "@/services/learning";
import { getSettings } from "@/services/users";

import { lessonMeta, lessonTexts } from "./lessons-screen";

type Props<B extends LessonBody> = {
  kind: LessonKind;
  params: Promise<{ id: string }>;
  lead: (body: B) => string;
  parts: (body: B) => Pick<React.ComponentProps<typeof Steps>, "steps" | "views">;
  similar: string;
};

/** What coding examples and system designs have in common. */
export async function LessonFrame<B extends LessonBody>({ kind, params, lead, parts, similar }: Props<B>) {
  const user = await requireUser();
  const { id } = await params;
  const found = await withDraft(user, await cachedLesson(kind, id), () => getLesson(kind, id, "draft"));
  if (!found) notFound();
  const { item: lesson, isDraft } = found;
  const [tracks, doneOn, { quiet }, own] = await Promise.all([
    getTracks(kind),
    getDoneOn(user.id, kind, id),
    getSettings(user.id),
    user.isAnonymous ? getLessons(user.id, kind) : null,
  ]);
  const isOpen = !own || own.tracks.flatMap((t) => t.lessons).some((l) => l.id === id && l.isOpen);
  if (!isOpen) return <GuestLimit section={kind} href={lessonTexts[kind].href} />;
  const body = lesson.body as B;
  const { href, all } = lessonTexts[kind];
  return (
    <Page section={kind}>
      {isDraft && <DraftNote />}
      <Card>
        <CardHeader>
          <CardDescription>{lessonMeta({ ...lesson, trackTitle: tracks.find((t) => t.id === lesson.track)?.title ?? lesson.track })}</CardDescription>
          <CardTitle>
            <h1 className="text-2xl leading-tight font-semibold tracking-tight">{lesson.title}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 text-base">
          <Prose className="text-muted-foreground">{lead(body)}</Prose>
          <Steps {...parts(body)} finish={!isDraft && <FinishButton kind={kind} id={id} isDone={Boolean(doneOn)} quiet={quiet} />} />
          <SoonRow features={["explainSimply", "moreDetails", "ask"]} />
        </CardContent>
      </Card>
      {body.similar.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{similar}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Links items={body.similar} />
          </CardContent>
        </Card>
      )}
      <TextLink href={href} className="self-start">
        {all}
      </TextLink>
    </Page>
  );
}
