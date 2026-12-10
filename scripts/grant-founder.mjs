import { readFileSync } from "node:fs";
import pg from "pg";

function envValue(name) {
  const line = readFileSync(".env.local", "utf8")
    .split(/\n/)
    .find((item) => item.startsWith(`${name}=`));
  if (!line) throw new Error(`Missing ${name} in .env.local`);
  return line.slice(name.length + 1);
}

const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!email.includes("@") || email.length > 200) {
  console.error("Usage: npm run founder:grant -- <email>");
  process.exit(1);
}

const client = new pg.Client({ connectionString: envValue("DATABASE_ADMIN_URL") });
await client.connect();
try {
  const updated = await client.query(
    "UPDATE app_user SET platform_role = 'founder' WHERE email = $1",
    [email],
  );
  if (!updated.rowCount) {
    console.error("No account uses that email.");
    process.exitCode = 1;
  } else {
    console.log("Founder access recorded.");
  }
} finally {
  await client.end();
}
