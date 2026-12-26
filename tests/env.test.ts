import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { describe, expect, test } from "vitest";

import { readEnv } from "@/config/env";

import { isLocalDatabase } from "../scripts/env";
import { databaseFor } from "../scripts/target";

const local = "postgres://a:b@localhost:5432/x";
const cloud = "postgres://a:b@db.neon.tech/x";

test("only localhost counts as a local database", () => {
  expect(isLocalDatabase(local)).toBe(true);
  expect(isLocalDatabase("postgres://a:b@127.0.0.1:5433/x")).toBe(true);
  expect(isLocalDatabase("postgres://a:b@db.neon.tech/localhost")).toBe(false);
  expect(isLocalDatabase("postgres://localhost:b@db.neon.tech/x")).toBe(false);
  // the driver connects to the host in the query
  expect(isLocalDatabase("postgres://a:b@localhost/x?host=db.neon.tech")).toBe(false);
  expect(isLocalDatabase("postgres://a:b@localhost/x?sslmode=disable")).toBe(true);
  expect(isLocalDatabase(undefined)).toBe(false);
});

test("an import reaches production only when asked to, and never by mistake", () => {
  expect(databaseFor("local", { DATABASE_URL: local })).toBe(local);
  expect(() => databaseFor("local", { DATABASE_URL: cloud })).toThrow("--target production");
  // the address that is used is the one that is checked
  expect(() => databaseFor("local", { DATABASE_URL: local, DATABASE_URL_UNPOOLED: cloud })).toThrow("--target production");
  expect(databaseFor("production", { DATABASE_URL: "postgres://pooled.neon.tech/x", DATABASE_URL_UNPOOLED: cloud })).toBe(cloud);
  expect(() => databaseFor("production", { DATABASE_URL: local })).toThrow("localhost");
  expect(() => databaseFor("production", {})).toThrow("missing");
  expect(() => databaseFor("prod", { DATABASE_URL: cloud })).toThrow("Unknown target");
});

test("a computer does not migrate a database in the cloud, even if .env.local came from Vercel", () => {
  const dir = mkdtempSync(join(tmpdir(), "drillstack-"));
  try {
    writeFileSync(join(dir, ".env.local"), "VERCEL=1\nDATABASE_URL=postgres://a:b@db.invalid/x\n");
    const { PATH } = process.env;
    const { status, stderr } = spawnSync(resolve("node_modules/.bin/tsx"), [resolve("scripts/migrate.ts")], {
      cwd: dir,
      env: { PATH } as unknown as NodeJS.ProcessEnv,
      encoding: "utf8",
    });
    expect(stderr).toContain("Refused: the database is not on localhost.");
    expect(status).not.toBe(0);
  } finally {
    rmSync(dir, { recursive: true });
  }
}, 20_000);

describe("settings", () => {
  const base = {
    DATABASE_URL: local,
    BETTER_AUTH_URL: "http://localhost:3000",
    BETTER_AUTH_SECRET: "a-secret-that-is-only-used-in-tests",
    ADMIN_EMAIL: "admin@example.com",
  };
  const online = { ...base, BETTER_AUTH_URL: "https://app.example", RESEND_API_KEY: "re_test" };

  test("this computer needs no e-mail service, and empty lines count as not set", () => {
    expect(readEnv({ ...base, RESEND_API_KEY: "", EMAIL_FROM: "", GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "" })).toMatchObject({
      mail: undefined,
      google: undefined,
      REGISTRATION: "closed",
    });
  });

  test("a public address needs https and an e-mail service", () => {
    expect(readEnv(online)).toMatchObject({
      BETTER_AUTH_URL: "https://app.example",
      mail: { apiKey: "re_test", from: "Drillstack <onboarding@resend.dev>" },
    });
    expect(() => readEnv({ ...online, RESEND_API_KEY: "" })).toThrow("RESEND_API_KEY");
    expect(() => readEnv({ ...online, BETTER_AUTH_URL: "http://app.example" })).toThrow("https");
  });

  test("Google needs both values", () => {
    expect(() => readEnv({ ...base, GOOGLE_CLIENT_ID: "id" })).toThrow("together");
    expect(readEnv({ ...base, GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "s" }).google).toEqual({ clientId: "id", clientSecret: "s" });
  });

  test("guests at a public address need the check for bots and somebody who answers for the data", () => {
    expect(readEnv(base)).toMatchObject({ GUESTS: "closed", turnstile: undefined });
    expect(readEnv({ ...base, GUESTS: "open" }).GUESTS).toBe("open");
    const ready = { ...online, GUESTS: "open", TURNSTILE_SITE_KEY: "site", TURNSTILE_SECRET_KEY: "secret", PRIVACY_CONTACT: "Ann" };
    expect(readEnv(ready).turnstile).toEqual({ siteKey: "site", secretKey: "secret" });
    expect(() => readEnv({ ...ready, TURNSTILE_SITE_KEY: "", TURNSTILE_SECRET_KEY: "" })).toThrow("TURNSTILE_SECRET_KEY");
    expect(() => readEnv({ ...ready, PRIVACY_CONTACT: "" })).toThrow("PRIVACY_CONTACT");
    expect(() => readEnv({ ...base, TURNSTILE_SITE_KEY: "site" })).toThrow("together");
  });

  test("a preview uses the address of its branch, production never does", () => {
    const branch = { ...online, VERCEL_BRANCH_URL: "branch.vercel.app" };
    expect(readEnv({ ...branch, VERCEL_ENV: "preview" }).BETTER_AUTH_URL).toBe("https://branch.vercel.app");
    expect(readEnv({ ...branch, VERCEL_ENV: "production" }).BETTER_AUTH_URL).toBe("https://app.example");
  });
});
