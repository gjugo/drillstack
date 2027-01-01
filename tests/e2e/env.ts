/** A database of its own, so that tests never touch your progress. A feature folder sets its own name and port. */
export const databaseName = process.env.E2E_DATABASE || "drillstack_e2e";
const server = "postgres://drillstack:drillstack@localhost:5432";
export const databaseUrl = `${server}/${databaseName}`;
export const adminDatabaseUrl = `${server}/postgres`;
export const authSecret = "a-secret-that-is-only-used-in-tests";
export const port = Number(process.env.E2E_PORT || 3100);
export const baseURL = `http://localhost:${port}`;
