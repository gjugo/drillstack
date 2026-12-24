import Link from "next/link";
import { notFound } from "next/navigation";

import { Steps } from "@/components/lesson/steps";
import { FinishButton } from "@/components/learning/finish-button";
import { SectionPage } from "@/components/section-page";
import { SoonRow } from "@/components/soon-row";
import { Links, Prose } from "@/components/text";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { LessonBody } from "@/content/lesson";
import { cachedLesson } from "@/lib/cached";
import { requireUser } from "@/lib/session";
import { getTracks } from "@/services/choices";
import { getDoneOn, type LessonKind } from "@/services/learning";
import { getSettings } from "@/services/users";

import { lessonMeta } from "./lessons-screen";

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
  const lesson = await cachedLesson(kind, id);
  if (!lesson) notFound();
  const [tracks, doneOn, { quiet }] = await Promise.all([getTracks(kind), getDoneOn(user.id, kind, id), getSettings(user.id)]);
  const body = lesson.body as B;
  const list = kind === "code" ? "/coding" : "/design";
  return (
    <SectionPage section={kind}>
      <Card>
        <CardHeader>
          <CardDescription>{lessonMeta({ ...lesson, trackTitle: tracks.find((t) => t.id === lesson.track)?.title ?? lesson.track })}</CardDescription>
          <CardTitle>
            <h1 className="text-2xl leading-tight font-semibold tracking-tight">{lesson.title}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 text-base">
          <Prose className="text-muted-foreground">{lead(body)}</Prose>
          <Steps {...parts(body)} finish={<FinishButton kind={kind} id={id} isDone={Boolean(doneOn)} quiet={quiet} />} />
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
      <Link href={list} className="inline-flex min-h-11 items-center self-start text-section underline underline-offset-4">
        {kind === "code" ? "All examples" : "All designs"}
      </Link>
    </SectionPage>
  );
}
