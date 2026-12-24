import { expect, test } from "vitest";

import { reportError } from "@/services/error-report";
import type { Mail } from "@/services/mail";

import { createTestDb } from "./db";

const failure = (route = "/home") => ({ error: new TypeError("Failed query: select 1\nparams: ann@example.com"), method: "GET", route });

test("the admin hears about an error once an hour, without the values in it", async () => {
  const db = await createTestDb();
  const sent: Mail[] = [];
  const to = { db, to: "admin@example.com", send: async (mail: Mail) => void sent.push(mail) };
  await reportError(failure(), to);
  await reportError(failure(), to);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ to: "admin@example.com", subject: "Error in GET /home" });
  expect(sent[0].text).toContain("What: TypeError");
  expect(sent[0].text).not.toMatch(/Failed query|ann@example/);

  for (let i = 0; i < 15; i++) await reportError(failure(`/page-${i}`), to);
  expect(sent).toHaveLength(10);
});

test("an e-mail that could not be sent does not use up the hour, but counts for the day", async () => {
  const db = await createTestDb();
  const sent: Mail[] = [];
  const broken = { db, to: "admin@example.com", send: async () => Promise.reject(new Error("Resend answered 403")) };
  const repaired = { ...broken, send: async (mail: Mail) => void sent.push(mail) };
  await expect(reportError(failure(), broken)).rejects.toThrow("403");
  await reportError(failure(), repaired);
  expect(sent).toHaveLength(1);

  for (let i = 0; i < 8; i++) await expect(reportError(failure("/other"), broken)).rejects.toThrow("403");
  await expect(reportError(failure("/other"), broken)).resolves.toBeUndefined(); // ten were tried today
});

test("without an e-mail service nothing happens", async () => {
  await expect(reportError(failure(), { db: await createTestDb(), to: "admin@example.com", send: null })).resolves.toBeUndefined();
});
