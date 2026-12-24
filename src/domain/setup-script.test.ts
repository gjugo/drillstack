import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { expect, test } from "vitest";

import { codeExample } from "../../tests/fixtures/export";

import { setupScript } from "./setup-script";

type Body = Parameters<typeof setupScript>[0];
const example = () => structuredClone(codeExample) as Body;

test("the block creates the project with exactly the files of the example", () => {
  const body = example();
  body.files[0].parts[1].code = "'quotes' $HOME `date` \\n !x\nEND_OF_FILE";
  body.setup.start = "true";
  const home = mkdtempSync(join(tmpdir(), "drillstack-"));
  execFileSync("bash", ["-c", setupScript(body)!], { env: { ...process.env, HOME: home } });
  const file = (path: string) => readFileSync(join(home, "prog/practice/hello", path), "utf8");
  expect(file("src/Hello.java")).toBe("import java.util.List;\n'quotes' $HOME `date` \\n !x\nEND_OF_FILE\n");
  expect(file("a.txt")).toBe("a\n");
});

test("no block if a file or folder could end up somewhere else", () => {
  for (const path of ["../x", "/etc/passwd", "a/../../x", "a'b", "a b"]) {
    const body = example();
    body.files[0].path = path;
    expect(setupScript(body)).toBeUndefined();
  }
  const body = example();
  body.setup.dir = "a; rm x";
  expect(setupScript(body)).toBeUndefined();
});
