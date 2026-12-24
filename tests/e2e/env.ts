/** A database of its own, so that tests never touch your progress. */
export const databaseName = "drillstack_e2e";
const server = "postgres://drillstack:drillstack@localhost:5432";
export const databaseUrl = `${server}/${databaseName}`;
export const adminDatabaseUrl = `${server}/postgres`;
export const authSecret = "a-secret-that-is-only-used-in-tests";
export const port = 3100;
export const baseURL = `http://localhost:${port}`;
