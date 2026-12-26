import { expect, test } from "vitest";

import { limits } from "@/config/limits";
import type { Mail } from "@/services/mail";
import { reportRegistration } from "@/services/registration-report";

import { createTestDb } from "./db";

const settings = { to: "admin@example.com", baseURL: "https://app.example" };

test("the admin hears who registered and where the list is", async () => {
  const sent: Mail[] = [];
  await reportRegistration("eve@example.com", { ...settings, db: await createTestDb(), send: async (mail) => void sent.push(mail) });
  expect(sent).toEqual([{ to: "admin@example.com", subject: "New user in Drillstack", text: expect.any(String) }]);
  expect(sent[0].text).toContain("eve@example.com");
  expect(sent[0].text).toContain("https://app.example/admin/users");
});

test("many registrations do not use up the e-mails of the day", async () => {
  const db = await createTestDb();
  const sent: Mail[] = [];
  const { max } = limits.registrationMail;
  for (let i = 0; i < max + 3; i++)
    await reportRegistration(`u${i}@example.com`, { ...settings, db, send: async (mail) => void sent.push(mail) });
  expect(sent).toHaveLength(max);
  // Sign-in links need the rest of the 100 a day that Resend allows.
  expect(limits.link.max + limits.errorMail.max + max).toBeLessThan(100);
});

test("without an e-mail service nothing happens", async () => {
  await expect(reportRegistration("eve@example.com", { ...settings, db: await createTestDb(), send: null })).resolves.toBeUndefined();
});
