import type { Metadata } from "next";

import { CodeBlock } from "@/components/code-block";
import { Diagram } from "@/components/diagram/diagram";
import { Flow } from "@/components/explanation/flow";
import { ScreenContent } from "@/components/explanation/screen-content";
import { Heading, Page, PageTitle } from "@/components/page";
import { Explanation } from "@/components/quiz/solution";
import { Prose, TextLink } from "@/components/text";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { barNames, phaseNames } from "@/config/labels";
import type { ContentType } from "@/config/settings";
import type { Breakdown, ExplanationBody, Guided } from "@/content/explanation";
import type { QuestionBody } from "@/content/question";
import { formatDay, localDay } from "@/domain/day";
import { phasesOf } from "@/domain/practice";
import { plural } from "@/lib/plural";
import { requireAdmin } from "@/lib/session";
import { getDrafts, getRecentImports } from "@/services/content-status";
import { getOpenReports } from "@/services/reports";
import { getSettings } from "@/services/users";

import { AdminTabs } from "./admin-tabs";
import { HideButton, ReleaseButton, ResolveButton, TestErrorButton } from "./buttons";

export const metadata: Metadata = { title: "Content" };

const days = 14;

export default async function AdminPage() {
  const user = await requireAdmin();
  const [reports, drafts, changes, { timezone }] = await Promise.all([
    getOpenReports(),
    getDrafts(),
    getRecentImports(days),
    getSettings(user.id),
  ]);
  return (
    <Page>
      <PageTitle>Content</PageTitle>
      <AdminTabs current="/admin" />
      <Section title="Reported questions" empty="No open reports." isEmpty={!reports.length}>
        {reports.map(({ question, texts }) => (
          <Item key={question.id}>
            {texts.map((text, i) => (
              <blockquote key={i} className="border p-3 break-words whitespace-pre-line">
                {text}
              </blockquote>
            ))}
            <Question {...question} />
            <div className="flex gap-2">
              <ResolveButton questionId={question.id} />
              <HideButton type="question" id={question.id} />
            </div>
          </Item>
        ))}
      </Section>
      <Section
        title="Drafts"
        empty="Nothing waits for a release."
        isEmpty={!Object.values(drafts).some((items) => items.length)}
      >
        <DraftGroup type="tutorial" name="tutorial" items={links("/tutorials", drafts.tutorials)} />
        <DraftGroup type="question" name="question" items={drafts.questions.map((q) => ({ id: q.id, view: <Question {...q} /> }))} />
        <DraftGroup type="code" name="coding example" items={links("/coding", drafts.code)} />
        <DraftGroup type="design" name="system design" items={links("/design", drafts.design)} />
        <DraftGroup type="explanation" name="explanation" items={drafts.explanations.map(({ id, body }) => ({ id, view: <DraftExplanation id={id} body={body} /> }))} />
      </Section>
      <RecentChanges rows={changes} timezone={timezone} />
      <Section title="Error e-mails">
        <p className="text-muted-foreground">
          Errors of the server reach you by e-mail when the app is online. This causes one on purpose; a test sends at most one e-mail an hour.
        </p>
        <TestErrorButton />
      </Section>
    </Page>
  );
}

type SectionProps = { title: string; empty?: string; isEmpty?: boolean; children: React.ReactNode };

const Section = ({ title, empty, isEmpty, children }: SectionProps) => (
  <section className="flex flex-col gap-3">
    <Heading>{title}</Heading>
    {isEmpty ? <p className="text-muted-foreground">{empty}</p> : children}
  </section>
);

const Item = ({ children }: { children: React.ReactNode }) => (
  <Card>
    <CardContent className="flex flex-col gap-3">{children}</CardContent>
  </Card>
);

/** Drafts with a page of their own are read there. */
const links = (path: string, items: { id: string; title: string }[]) =>
  items.map(({ id, title }) => ({
    id,
    view: (
      <TextLink href={`${path}/${id}`} className="self-start">
        {title}
      </TextLink>
    ),
  }));

function DraftGroup({ type, name, items }: { type: ContentType; name: string; items: { id: string; view: React.ReactNode }[] }) {
  if (!items.length) return null;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-extrabold">{plural(items.length, name)}</h3>
        {items.length > 1 && <ReleaseButton type={type} ids={items.map((item) => item.id)} />}
      </div>
      {items.map(({ id, view }) => (
        <Item key={id}>
          {view}
          <div className="flex gap-2">
            <ReleaseButton type={type} ids={[id]} />
            <HideButton type={type} id={id} />
          </div>
        </Item>
      ))}
    </>
  );
}

/** A question with everything that readers get to see after they answered. */
function Question({ id, tag, level, prompt, body }: { id: string; tag: string; level: number; prompt: string; body: QuestionBody }) {
  return (
    <details>
      <summary className="min-h-11 cursor-pointer">
        <span className="font-bold whitespace-pre-line">{prompt}</span>
        <span className="block text-sm break-all text-muted-foreground">
          {id} · {tag} · level {level}
        </span>
      </summary>
      <div className="flex flex-col gap-3 pt-2">
        {body.code && <CodeBlock code={body.code} />}
        <Prose className="border border-success bg-success/10 p-3">{body.answer}</Prose>
        {("wrong" in body ? body.wrong : body.rubric).map((text) => (
          <Prose key={text} className="border p-3">
            {text}
          </Prose>
        ))}
        <Explanation solution={{ ...body, tutorial: null }} />
      </div>
    </details>
  );
}

const DraftExplanation = ({ id, body }: { id: string; body: ExplanationBody }) => (
  <details>
    <summary className="min-h-11 cursor-pointer font-bold break-all">{id}</summary>
    <div className="flex flex-col gap-3 pt-2">
      {"text" in body && <Prose>{body.text}</Prose>}
      {"screens" in body &&
        body.screens.map((screen, i) => (
          <DraftPart key={i} title={screen.title}>
            <ScreenContent screen={screen} diagrams={body.diagrams} />
          </DraftPart>
        ))}
      {"steps" in body &&
        body.steps.map(({ title, simple, details, code }, i) => (
          <DraftPart key={i} title={title}>
            <Prose>{simple}</Prose>
            <Prose>{details}</Prose>
            {code && <CodeBlock code={code} />}
          </DraftPart>
        ))}
      {"arch" in body && <DraftBreakdown {...body} />}
      {"phases" in body && <DraftGuided {...body} />}
    </div>
  </details>
);

const DraftPart = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="flex flex-col gap-3 border-t pt-3">
    <h4 className="font-extrabold">{title}</h4>
    {children}
  </section>
);

const DraftBreakdown = ({ arch, deploy, flow, explanation }: Breakdown) => (
  <>
    <DraftPart title={`Architecture: ${arch.title}`}>
      <Diagram diagram={arch} />
    </DraftPart>
    <DraftPart title={`Deployment: ${deploy.title}`}>
      <Diagram diagram={deploy} />
    </DraftPart>
    <DraftPart title="Flow">
      <Flow arch={arch} flow={flow} />
    </DraftPart>
    {explanation.map(({ title, text }, i) => (
      <DraftPart key={i} title={title}>
        <Prose>{text}</Prose>
      </DraftPart>
    ))}
  </>
);

const DraftGuided = ({ phases }: Guided) =>
  phasesOf(phases).map((id) => {
    const { prompt, hints, answer, diagram, points } = phases[id]!;
    return (
      <DraftPart key={id} title={phaseNames[id]}>
        <Prose className="font-bold">{prompt}</Prose>
        <ul className="list-disc pl-5">
          {hints.map((hint, i) => (
            <li key={i}>{hint}</li>
          ))}
        </ul>
        <Prose>{answer}</Prose>
        {diagram && <Diagram diagram={diagram} />}
        <ul className="list-disc pl-5">
          {points.map(({ text, level }, i) => (
            <li key={i}>
              {barNames[level]}: {text}
            </li>
          ))}
        </ul>
      </DraftPart>
    );
  });

type ChangesProps = { rows: Awaited<ReturnType<typeof getRecentImports>>; timezone: string };

function RecentChanges({ rows, timezone }: ChangesProps) {
  const timeOf = new Intl.DateTimeFormat("en-GB", { timeStyle: "short", timeZone: timezone });
  const perDay = Map.groupBy(rows, (row) => localDay(timezone, row.createdAt));
  return (
    <Section title={`Changes of the last ${days} days`} empty="Nothing came in." isEmpty={!rows.length}>
      {[...perDay].map(([day, items]) => (
        <section key={day} className="flex flex-col gap-2">
          <h3 className="text-lg font-extrabold">{formatDay(day, { dateStyle: "full" })}</h3>
          <Card>
            <CardContent>
              <ul className="flex flex-col divide-y">
                {items.map((row) => (
                  <li key={row.id} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge variant={row.result === "rejected" ? "destructive" : "secondary"}>{row.result}</Badge>
                      <span className="font-bold break-all">{row.contentId}</span>
                      <span className="text-sm text-muted-foreground">
                        {row.tool}, {timeOf.format(row.createdAt)}
                      </span>
                    </span>
                    {row.detail && <span className="text-sm break-words">{row.detail}</span>}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      ))}
    </Section>
  );
}
