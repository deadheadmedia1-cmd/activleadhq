import { readFileSync } from "node:fs";
import pg from "pg";

const adminUrl = process.env.DATABASE_ADMIN_URL;
const appPassword = process.env.APP_DB_PASSWORD;
if (!adminUrl || !appPassword) {
  console.error("Set DATABASE_ADMIN_URL and APP_DB_PASSWORD in the server environment. Do not pass them on the command line.");
  process.exit(1);
}

const client = new pg.Client({ connectionString: adminUrl });
await client.connect();

const existing = await client.query("SELECT 1 FROM pg_roles WHERE rolname = 'activlead_app'");
const statement = existing.rowCount
  ? "SELECT format('ALTER ROLE activlead_app WITH LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS', $1::text) AS q"
  : "SELECT format('CREATE ROLE activlead_app LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS', $1::text) AS q";
const formatted = await client.query(statement, [appPassword]);
await client.query(formatted.rows[0].q);

const files = ["sql/001_phase_b.sql", "sql/002_phase_c.sql", "sql/003_violet_palette.sql", "sql/004_violet_default.sql", "sql/005_pilot_allow.sql", "sql/006_pipeline.sql", "sql/007_expansion.sql", "sql/008_remaining.sql"];
try {
  await client.query("BEGIN");
  for (const file of files) {
    await client.query(readFileSync(file, "utf8"));
  }
  await client.query("COMMIT");
  console.log("Schema applied.");
} catch (error) {
  await client.query("ROLLBACK");
  console.error(error instanceof Error ? error.message : "Migration failed");
  process.exitCode = 1;
} finally {
  await client.end();
}
