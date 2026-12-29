import { notFound } from "next/navigation";

import { AskAboutContent } from "@/components/ask-question";
import { Helps } from "@/components/explanation/helps";
import { Fold } from "@/components/fold";
import { Steps } from "@/components/lesson/steps";
import { FinishButton } from "@/components/learning/finish-button";
import { GuestLimit } from "@/components/learning/guest-limit";
import { DraftNote } from "@/components/learning/draft-note";
import { NextPart } from "@/components/learning/next-part";
import { UndoButton } from "@/components/learning/undo-button";
import { BandTitle, SectionPage } from "@/components/page";
import { Links, Prose, TextLink } from "@/components/text";
import { hashSource, type StepText } from "@/content/explanation";
import type { LessonBody } from "@/content/lesson";
import { cachedLesson } from "@/lib/cached";
import { withDraft } from "@/lib/drafts";
import { localDay } from "@/domain/day";
import { requireUser } from "@/lib/session";
import { getTracks } from "@/services/choices";
import { getDoneOn, getLesson, isOpenTo, type LessonKind } from "@/services/learning";
import { getSettings } from "@/services/users";

import { lessonMeta, lessonTexts } from "./lessons-screen";

type Props<B extends LessonBody> = {
  kind: LessonKind;
  params: Promise<{ id: string }>;
  lead: (body: B) => string;
  parts: (body: B) => Pick<React.ComponentProps<typeof Steps>, "steps" | "views">;
  similar: string;
};

/** Adds the help that was written for each step below its content. */
function withTexts({ steps, views }: ReturnType<Props<LessonBody>["parts"]>, texts: StepText[] = []) {
  return {
    views,
    steps: steps.map(({ title, content }, i) => {
      // The page may show steps that nobody explained, such as a summary at the end.
      const help = texts[i]?.title === title ? texts[i] : undefined;
      return {
        title,
        content: help ? (
          <>
            {content}
            <Helps
              key={i}
              texts={[
                { feature: "explainSimply", text: help.simple },
                { feature: "moreDetails", text: help.details, code: help.code },
              ]}
            />
          </>
        ) : (
          content
        ),
      };
    }),
  };
}

/** What coding examples and system designs have in common. */
export async function LessonFrame<B extends LessonBody>({ kind, params, lead, parts, similar }: Props<B>) {
  const user = await requireUser();
  const { id } = await params;
  const found = await withDraft(user, await cachedLesson(kind, id), () => getLesson(kind, id, "draft"));
  if (!found) notFound();
  const { item: lesson, isDraft } = found;
  const [tracks, doneOn, { quiet, timezone }, isOpen] = await Promise.all([
    getTracks(kind),
    getDoneOn(user.id, kind, id),
    getSettings(user.id),
    isOpenTo(user, kind, id),
  ]);
  if (!isOpen) return <GuestLimit section={kind} href={lessonTexts[kind].href} />;
  const body = lesson.body as B;
  const { href, all, intro: about } = lessonTexts[kind];
  return (
    <SectionPage
      section={kind}
      band={
        <div className="flex flex-col gap-3">
          <BandTitle>{lesson.title}</BandTitle>
          <p className="font-medium">{lessonMeta({ ...lesson, trackTitle: tracks.find((t) => t.id === lesson.track)?.title ?? lesson.track })}</p>
        </div>
      }
    >
      {isDraft && <DraftNote />}
      <Fold title={about} open>
        <Prose>{lead(body)}</Prose>
      </Fold>
      <Steps
        {...withTexts(parts(body), lesson.stepTexts)}
        finish={!isDraft && <FinishButton kind={kind} id={id} isDone={Boolean(doneOn)} quiet={quiet} next={doneOn && <NextPart userId={user.id} />} />}
      >
        {!user.isAnonymous && doneOn === localDay(timezone) && <UndoButton kind={kind} id={id} />}
        {body.similar.length > 0 && (
          <Fold title={similar}>
            <Links items={body.similar} />
          </Fold>
        )}
        {/* A new one for a corrected text, or it would keep the old one. */}
        <AskAboutContent key={hashSource({ title: lesson.title, body })} kind={kind} id={id} />
        <TextLink href={href} className="mb-4 self-start">
          {all}
        </TextLink>
      </Steps>
    </SectionPage>
  );
}
