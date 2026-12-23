import { expect, test } from "vitest";

import { isLocalDatabase } from "../scripts/env";

test("only localhost counts as a local database", () => {
  expect(isLocalDatabase("postgres://a:b@localhost:5432/x")).toBe(true);
  expect(isLocalDatabase("postgres://a:b@127.0.0.1:5433/x")).toBe(true);
  expect(isLocalDatabase("postgres://a:b@db.neon.tech/localhost")).toBe(false);
  expect(isLocalDatabase("postgres://localhost:b@db.neon.tech/x")).toBe(false);
  // the driver connects to the host in the query
  expect(isLocalDatabase("postgres://a:b@localhost/x?host=db.neon.tech")).toBe(false);
  expect(isLocalDatabase("postgres://a:b@localhost/x?sslmode=disable")).toBe(true);
  expect(isLocalDatabase(undefined)).toBe(false);
});
