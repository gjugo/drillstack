import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CodeBlock } from "@/components/code-block";
import { Page, PageTitle } from "@/components/page";
import { Explanation } from "@/components/quiz/solution";
import { Prose, TextLink } from "@/components/text";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { ContentType } from "@/config/settings";
import type { QuestionBody } from "@/content/question";
import { formatDay, localDay } from "@/domain/day";
import { plural } from "@/lib/plural";
import { requireUser } from "@/lib/session";
import { getDrafts, getRecentImports } from "@/services/content-status";
import { getOpenReports } from "@/services/reports";
import { getSettings } from "@/services/users";

import { HideButton, ReleaseButton, ResolveButton, TestErrorButton } from "./buttons";

export const metadata: Metadata = { title: "Content" };

const days = 14;

export default async function AdminPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const [reports, drafts, changes, { timezone }] = await Promise.all([
    getOpenReports(),
    getDrafts(),
    getRecentImports(days),
    getSettings(user.id),
  ]);
  return (
    <Page>
      <PageTitle>Content</PageTitle>
      <Section title="Reported questions" empty="No open reports." isEmpty={!reports.length}>
        {reports.map(({ question, texts }) => (
          <Item key={question.id}>
            {texts.map((text, i) => (
              <blockquote key={i} className="border-l-2 pl-3 break-words whitespace-pre-line">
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
    <h2 className="text-lg font-semibold">{title}</h2>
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
        <h3 className="font-semibold">{plural(items.length, name)}</h3>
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
        <span className="font-medium whitespace-pre-line">{prompt}</span>
        <span className="block text-sm break-all text-muted-foreground">
          {id} · {tag} · level {level}
        </span>
      </summary>
      <div className="flex flex-col gap-3 pt-2">
        {body.code && <CodeBlock code={body.code} />}
        <Prose className="rounded-lg border border-success bg-success/10 p-3">{body.answer}</Prose>
        {("wrong" in body ? body.wrong : body.rubric).map((text) => (
          <Prose key={text} className="rounded-lg border p-3">
            {text}
          </Prose>
        ))}
        <Explanation solution={{ ...body, tutorial: null }} />
      </div>
    </details>
  );
}

type ChangesProps = { rows: Awaited<ReturnType<typeof getRecentImports>>; timezone: string };

function RecentChanges({ rows, timezone }: ChangesProps) {
  const timeOf = new Intl.DateTimeFormat("en-GB", { timeStyle: "short", timeZone: timezone });
  const perDay = Map.groupBy(rows, (row) => localDay(timezone, row.createdAt));
  return (
    <Section title={`Changes of the last ${days} days`} empty="Nothing came in." isEmpty={!rows.length}>
      {[...perDay].map(([day, items]) => (
        <section key={day} className="flex flex-col gap-2">
          <h3 className="font-semibold">{formatDay(day, { dateStyle: "full" })}</h3>
          <Card>
            <CardContent>
              <ul className="flex flex-col divide-y">
                {items.map((row) => (
                  <li key={row.id} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge variant={row.result === "rejected" ? "destructive" : "secondary"}>{row.result}</Badge>
                      <span className="font-medium break-all">{row.contentId}</span>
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
