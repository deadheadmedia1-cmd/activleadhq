import { readFileSync } from "node:fs";
import pg from "pg";

const mode = process.argv[2];
if (mode !== "pilot" && mode !== "open") {
  console.error("Usage: node scripts/signup-mode.mjs pilot|open");
  process.exit(1);
}

function envValue(name) {
  const line = readFileSync(".env.local", "utf8").split(/\n/).find((item) => item.startsWith(`${name}=`));
  if (!line) throw new Error(`Missing ${name} in .env.local`);
  return line.slice(name.length + 1);
}

const client = new pg.Client({ connectionString: envValue("DATABASE_ADMIN_URL") });
await client.connect();
try {
  await client.query("UPDATE private.signup_policy SET mode = $1 WHERE singleton", [mode]);
  console.log(`Signup mode is ${mode}.`);
} finally {
  await client.end();
}
