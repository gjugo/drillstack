import { afterEach, expect, test, vi } from "vitest";

import { linkMail, sendMail } from "@/services/mail";

const settings = { apiKey: "re_test", from: "Drillstack <onboarding@resend.dev>" };
const mail = linkMail({ email: "ann@example.com", url: "https://app.example/verify?token=secret&callbackURL=%2Fhome" });

afterEach(() => vi.unstubAllGlobals());

test("a sign-in mail goes to Resend with the sender from the settings", async () => {
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json({ id: "1" }));
  vi.stubGlobal("fetch", fetch);
  await sendMail(mail, settings);

  const [url, init] = fetch.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(init.headers).toMatchObject({ Authorization: "Bearer re_test", "User-Agent": "Drillstack" });
  const body = JSON.parse(String(init.body));
  expect(body).toMatchObject({ from: settings.from, to: "ann@example.com", subject: "Sign in to Drillstack" });
  expect(body.text).toContain("token=secret&callbackURL=%2Fhome");
  expect(body.html).toContain('href="https://app.example/verify?token=secret&amp;callbackURL=%2Fhome"');
});

test("a refused mail says why, without the link or the key", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ name: "validation_error", message: "only your own address" }, { status: 403 }));
  const error = await sendMail(mail, settings).catch((e: Error) => e);
  expect(String(error)).toContain("Resend answered 403 validation_error");
  expect(String(error)).not.toMatch(/secret|re_test/);
});
