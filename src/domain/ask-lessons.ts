import { topicLevelNames } from "@/config/labels";
import type { CodeBody, DesignBody } from "@/content/lesson";
import type { TutorialBody } from "@/content/tutorial";

import { blocks, boxNames, diagramText, fenced, linkList, list, part, plain, sequenceText, tablesText, termList } from "./ask-markdown";
import { wholeFile } from "./setup-script";

type Tutorial = { title: string; trackTitle: string; level: keyof typeof topicLevelNames; part: number; body: TutorialBody };

export const tutorialMaterial = ({ title, trackTitle, level, part: number, body }: Tutorial) =>
  blocks(
    "This is a tutorial.",
    list([`Title: ${title}`, `Track: ${trackTitle}`, `Level: ${topicLevelNames[level]}`, `Part: ${number}`]),
    plain(body.intro),
    part("Why it exists", plain(body.problem)),
    part("Main concepts", termList(body.concepts)),
    part("How it works", plain(body.how)),
    part("Example", fenced(body.example)),
    part("Use it when", list(body.useWhen)),
    part("Skip it when", list(body.avoidWhen)),
    part("Remember", plain(body.remember)),
    part("Official docs", linkList(body.docs)),
  );

const extension = (path: string) => /\.(\w+)$/.exec(path)?.[1];

/** The steps are numbered as on the page, through all files. */
export function codeMaterial({ title, body }: { title: string; body: CodeBody }) {
  let step = 0;
  const files = body.files.map((file) => {
    const steps = file.parts.map((p) => ({ term: `Step ${++step}, ${p.title}`, text: p.text }));
    const path = file.path ?? file.name;
    const imports = file.parts.flatMap((p) => p.imports ?? []).map(({ name, text }) => ({ term: name, text }));
    return part(
      `File: ${path}`,
      plain(file.about),
      fenced(wholeFile(file), extension(path)),
      termList(steps),
      imports.length > 0 && blocks("What each import is for:", termList(imports)),
    );
  });
  return blocks(
    "This is a coding example.",
    list([`Title: ${title}`, `Stack: ${body.stack}`]),
    plain(body.intro),
    ...files,
    // What the setup writes besides, such as a build file.
    ...(body.setup.extra ?? []).map(({ path, about, code }) => part(`File: ${path}`, plain(about), fenced(code, extension(path)))),
    part("Main concepts", termList(body.concepts)),
    part("Use it", body.run && fenced(body.run)),
    part("Try it yourself", list(body.tryIt)),
    part("Official docs", linkList(body.docs)),
  );
}

export function designMaterial({ title, body }: { title: string; body: DesignBody }) {
  const { brief, diagrams, services, steps, docs } = body;
  return blocks(
    "This is a system design.",
    list([`Title: ${title}`]),
    part("The task", plain(brief)),
    ...[diagrams.arch, diagrams.deploy].map((d) => part(`Diagram: ${d.title}`, diagramText(d))),
    part(
      "Services",
      list(Object.values(services).map((s) => `**${s.name}**: ${s.what}\nWhy here: ${s.why}\nChoose something else when: ${s.instead}`)),
    ),
    ...steps.map((step, i) => part(`Step ${i + 1}: ${step.title}`, stepText(step, body))),
    part("Official docs", linkList(docs)),
  );
}

function stepText({ text, points, diagram, focus, services, model, sequence, code }: DesignBody["steps"][number], body: DesignBody) {
  const shown = diagram && body.diagrams[diagram];
  return blocks(
    shown && `Shows the diagram "${shown.title}"${focus?.length ? `, with a focus on ${focus.map(boxNames(shown)).join(", ")}` : ""}.`,
    plain(text),
    sequence && blocks("#### Sequence", sequenceText(sequence)),
    !!services?.length && `Services: ${services.map((id) => body.services[id].name).join(", ")}`,
    points && termList(points),
    model && blocks("#### Main tables", tablesText(model)),
    ...(code ?? []).map((c) =>
      blocks(`#### Code: ${c.name}`, fenced(c.code, c.lang), termList(c.notes), c.cli && blocks("The same as a command:", fenced(c.cli))),
    ),
  );
}
