import type { Metadata } from "next";

import { CodeBlock } from "@/components/code-block";
import { Diagram } from "@/components/diagram/diagram";
import { Sequence } from "@/components/diagram/sequence";
import { TableModel } from "@/components/diagram/table-model";
import { Label, Links, Prose, Terms } from "@/components/text";
import type { DesignBody } from "@/content/lesson";

import { LessonFrame } from "../../lesson-frame";

export const metadata: Metadata = { title: "System design" };

export default function SystemDesignPage({ params }: PageProps<"/design/[id]">) {
  return (
    <LessonFrame<DesignBody>
      kind="design"
      params={params}
      lead={(body) => body.brief}
      similar="Similar designs online"
      parts={(body) => ({
        steps: body.steps.map((step, i) => ({
          title: step.title,
          content: (
            <>
              <Step body={body} step={step} />
              {i === body.steps.length - 1 && <Sources body={body} />}
            </>
          ),
        })),
        views: [
          {
            label: "Diagrams and services",
            content: (
              <>
                {[body.diagrams.arch, body.diagrams.deploy].map((d, i) => (
                  <section key={i} className="flex min-w-0 flex-col gap-2">
                    <Label>{d.title}</Label>
                    <Diagram diagram={d} />
                  </section>
                ))}
                <Label>Services and why</Label>
                <Services items={Object.values(body.services)} />
              </>
            ),
          },
        ],
      })}
    />
  );
}

function Step({ body, step }: { body: DesignBody; step: DesignBody["steps"][number] }) {
  return (
    <>
      {step.diagram && <Diagram diagram={body.diagrams[step.diagram]} focus={step.focus} />}
      <Prose>{step.text}</Prose>
      {step.sequence && <Sequence sequence={step.sequence} />}
      {step.services && <Services items={step.services.map((id) => body.services[id])} />}
      {step.points && <Terms items={step.points} />}
      {step.model && (
        <section className="flex flex-col gap-2">
          <Label>Main tables</Label>
          <TableModel model={step.model} />
        </section>
      )}
      {step.code?.map((c) => (
        <section key={c.name} className="flex min-w-0 flex-col gap-3">
          <CodeBlock name={c.name} code={c.code} className="max-h-120" />
          <Terms items={c.notes} />
          {c.cli && <CodeBlock name="The same as a command" code={c.cli} />}
        </section>
      ))}
    </>
  );
}

function Services({ items }: { items: DesignBody["services"][string][] }) {
  return (
    <ul className="divide-y border-y">
      {items.map(({ name, what, why, instead }) => (
        <li key={name} className="flex flex-col gap-1 py-4">
          <h4 className="text-lg font-extrabold tracking-[-0.02em]">{name}</h4>
          <p>{what}</p>
          <p>
            <span className="font-bold">Why here: </span>
            {why}
          </p>
          <p className="text-muted-foreground">
            <span className="font-bold">Choose something else when: </span>
            {instead}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Sources({ body }: { body: DesignBody }) {
  return (
    <section>
      <Label>Official docs</Label>
      <Links items={body.docs} />
      <p className="text-sm text-muted-foreground">
        A design for learning, not deployed to a real account. Load figures are assumptions; measure your own.
      </p>
    </section>
  );
}
