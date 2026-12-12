import { existsSync, readFileSync } from "node:fs";
import pg from "pg";

function envValue(name) {
  if (process.env[name]) return process.env[name];
  if (!existsSync(".env.local")) throw new Error(`Missing ${name}. Set it in the environment or in .env.local.`);
  const line = readFileSync(".env.local", "utf8")
    .split(/\n/)
    .find((item) => item.startsWith(`${name}=`));
  if (!line) throw new Error(`Missing ${name} in .env.local`);
  return line.slice(name.length + 1);
}

const action = process.argv[2];
const email = (process.argv[3] ?? "").trim().toLowerCase();
if ((action !== "allow" && action !== "revoke") || !email.includes("@") || email.length > 200) {
  console.error("Usage: npm run pilot:allow -- <email>");
  console.error("       npm run pilot:revoke -- <email>");
  process.exit(1);
}

const client = new pg.Client({ connectionString: envValue("DATABASE_ADMIN_URL") });
await client.connect();
try {
  if (action === "allow") {
    await client.query(
      "INSERT INTO private.pilot_allow (email) VALUES ($1) ON CONFLICT (email) DO NOTHING",
      [email],
    );
    console.log("Pilot access recorded.");
  } else {
    const removed = await client.query("DELETE FROM private.pilot_allow WHERE email = $1", [email]);
    console.log(removed.rowCount ? "Pilot access removed." : "That email was not on the pilot list.");
  }
} finally {
  await client.end();
}
