import type { Metadata } from "next";

import { CodeBlock } from "@/components/code-block";
import { CopyButton } from "@/components/copy-button";
import { ExternalLink, Label, Links, Prose, Terms } from "@/components/text";
import type { CodeBody } from "@/content/lesson";
import { practiceFolder, setupScript, wholeFile } from "@/domain/setup-script";

import { LessonFrame } from "../../lesson-frame";

export const metadata: Metadata = { title: "Coding example" };

const checked: Record<CodeBody["checked"], string> = {
  run: "This code was run and tested.",
  compiled: "This code was compiled against stand-ins for the framework classes and compared with the official docs, but not run.",
  docs: "This code was compared with the official docs, but not run.",
};

export default function CodingExamplePage({ params }: PageProps<"/coding/[id]">) {
  return (
    <LessonFrame<CodeBody>
      kind="code"
      params={params}
      lead={(body) => `${body.intro}\nUses ${body.stack}.`}
      similar="Similar examples online"
      parts={(body) => ({
        steps: [
          ...body.files.flatMap((file) =>
            file.parts.map((part) => ({
              title: part.title,
              content: (
                <>
                  <CodeBlock name={file.name} about={file.about} code={part.code} />
                  <Prose>{part.text}</Prose>
                  {part.imports && (
                    <section className="flex flex-col gap-2">
                      <Label>What each one is for</Label>
                      <Terms items={part.imports.map(({ name, text }) => ({ term: name, text }))} />
                    </section>
                  )}
                </>
              ),
            })),
          ),
          { title: "Main concepts", content: <Summary body={body} /> },
        ],
        views: [
          {
            label: "Whole code",
            content: body.files.map((file) => <CodeBlock key={file.name} name={file.name} about={file.about} code={wholeFile(file)} />),
          },
          ...setupView(body),
        ],
      })}
    />
  );
}

function Summary({ body }: { body: CodeBody }) {
  return (
    <>
      <Terms items={body.concepts} />
      {body.run && <CodeBlock name="Use it" code={body.run} />}
      {body.tryIt.length > 0 && (
        <section>
          <Label>Try it yourself</Label>
          <ul className="list-disc pl-5">
            {body.tryIt.map((task) => (
              <li key={task} className="py-1">
                {task}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <Label>Official docs</Label>
        <Links items={body.docs} />
      </section>
      <p className="text-sm text-muted-foreground">{checked[body.checked]}</p>
    </>
  );
}

function setupView(body: CodeBody) {
  const script = setupScript(body);
  return script ? [{ label: "Run it on your laptop", content: <Setup setup={body.setup} script={script} /> }] : [];
}

const isCommand = (text: string) => /^(cd|curl|npm|npx|node|\.\/|mvn|java|quarkus|docker|echo|cat|python3?|pip|uv) ?/.test(text);

function Command({ text, note }: { text: string; note?: string }) {
  return (
    <li className="flex flex-col gap-1 py-1">
      {isCommand(text) ? (
        <span className="flex items-center gap-2 rounded-lg border bg-muted/50 pl-3">
          <code className="min-w-0 flex-1 overflow-x-auto py-2 font-mono text-[0.8rem] whitespace-pre">{text}</code>
          <CopyButton text={text} />
        </span>
      ) : (
        <span>{text}</span>
      )}
      {note && <span className="text-sm text-muted-foreground">{note}</span>}
    </li>
  );
}

function Setup({ setup, script }: { setup: CodeBody["setup"]; script: string }) {
  const folder = `${practiceFolder}/${setup.dir}`;
  return (
    <>
      {setup.needs.length > 0 && (
        <section>
          <Label>What you need</Label>
          <ul>
            {setup.needs.map(({ name, check }) => (
              <li key={name} className="py-1">
                {name}, check with <code className="font-mono text-[0.8rem] break-all">{check}</code>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="flex min-w-0 flex-col gap-2">
        <Label>1. Paste this into your terminal</Label>
        <p className="text-muted-foreground">
          It creates {folder}, writes all files of this example, installs what is needed and starts the app. It stops at the first
          error. For macOS and Linux; on Windows use WSL.
        </p>
        <CodeBlock name="Terminal" code={script} copyLabel="Copy all" className="max-h-96" />
        {setup.note && <Prose>{setup.note}</Prose>}
      </section>
      {/^http:\/\/localhost(:\d+)?(\/|$)/.test(setup.open) && (
        <section>
          <Label>2. Open it</Label>
          <ExternalLink href={setup.open}>{setup.open}</ExternalLink>
        </section>
      )}
      {setup.check.length > 0 && (
        <section>
          <Label>3. Try it in a second terminal</Label>
          <ul>
            {setup.check.map(({ cmd, expect }) => (
              <Command key={cmd} text={cmd} note={`You should see: ${expect}`} />
            ))}
          </ul>
        </section>
      )}
      <section>
        <Label>Stop and start again</Label>
        <ul>
          <Command text="Stop the app with Ctrl+C." />
          <Command text={`cd ${folder} && ${setup.start.trim().split("\n").join(" && ")}`} note="Starts it again without a new setup." />
        </ul>
      </section>
      <p className="text-sm text-muted-foreground">
        {setup.tested ? "This setup was run on Linux." : "This setup was not run. Its commands were checked against the official docs."}
      </p>
    </>
  );
}
