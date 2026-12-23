import { sql } from "drizzle-orm";
import { check, type AnyPgColumn } from "drizzle-orm/pg-core";

/** CHECK (column IN (...)). Values are constants from our own code. */
export const oneOf = (
  name: string,
  column: AnyPgColumn,
  values: readonly string[],
) =>
  check(
    name,
    sql`${column} in (${sql.raw(values.map((v) => `'${v}'`).join(", "))})`,
  );
