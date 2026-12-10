import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

function envValue(name) {
  const line = readFileSync(".env.local", "utf8")
    .split(/\n/)
    .find((item) => item.startsWith(`${name}=`));
  if (!line) throw new Error(`Missing ${name} in .env.local`);
  return line.slice(name.length + 1);
}

const file = process.argv[2];
const confirmed = process.argv.includes("--yes");
const backups = path.resolve("backups");
const target = file ? path.resolve(file) : "";
if (!confirmed || !file || !target.startsWith(`${backups}${path.sep}`) || !target.endsWith(".sql")) {
  console.error("Usage: npm run db:restore -- backups/<file>.sql --yes");
  process.exit(1);
}

const sql = readFileSync(target);
const result = spawnSync(
  "docker",
  ["exec", "-i", "-e", `PGPASSWORD=${envValue("POSTGRES_PASSWORD")}`, "activlead-hq-db", "psql", "-U", "postgres", "-d", "activlead", "-v", "ON_ERROR_STOP=1"],
  { input: sql },
);
if (result.status !== 0) {
  console.error(result.stderr?.toString() || "Restore failed");
  process.exit(1);
}
console.log("Local database restored.");
