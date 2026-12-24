import { expect, test } from "vitest";

import { command, text } from "./common";

const get = "curl -s https://example.com/x";

test.each([
  "npx create-next-app@latest shop --yes && cd shop",
  `${get} | tar -xzf -`,
  `${get} | jq .name | head -3`,
  `${get} | python3 -m json.tool`,
  `${get} || echo "not running"`,
  `docker exec db psql -c "select 1" | cat`,
])("allows %s", (value) => expect(command.safeParse(value).success).toBe(true));

test.each([
  `${get} | bash`,
  `${get} |\n sh -s`,
  `${get} | python3; true`,
  `(${get} | python3)`,
  `${get} | /usr/bin/env python3 -`,
  `${get} | A=1 'bash'`,
  `${get} | jq -r .run | node`,
  `${get} |& python3`,
  `bash -c "$(${get})"`,
  `sh <(${get})`,
  "sudo ls",
  "cat x | sh",
  "cat x | env bash",
  "nc example.com 80 | python3",
  "echo eA== | base64 -d | node",
  "ls\r rm x",
  " ",
])("refuses %j", (value) => expect(command.safeParse(value).success).toBe(false));

test("texts are plain, but may name code with special characters", () => {
  for (const bad of ["Use `final` here.", "**bold**", "[a](https://a.b)", "# Title", "a \u202e b"])
    expect(text.safeParse(bad).success, bad).toBe(false);
  for (const good of ["f(**a, **b) and a * b * c", "the path /api/[id] in C#"]) expect(text.safeParse(good).success, good).toBe(true);
});
