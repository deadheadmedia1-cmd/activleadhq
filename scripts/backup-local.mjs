import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

function envValue(name) {
  const line = readFileSync(".env.local", "utf8")
    .split(/\n/)
    .find((item) => item.startsWith(`${name}=`));
  if (!line) throw new Error(`Missing ${name} in .env.local`);
  return line.slice(name.length + 1);
}

mkdirSync("backups", { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const target = `backups/activlead-${stamp}.sql`;
const result = spawnSync(
  "docker",
  ["exec", "-e", `PGPASSWORD=${envValue("POSTGRES_PASSWORD")}`, "activlead-hq-db", "pg_dump", "-U", "postgres", "--no-owner", "activlead"],
  { encoding: "utf8" },
);
if (result.status !== 0) {
  console.error(result.stderr || "Backup failed");
  process.exit(1);
}
writeFileSync(target, result.stdout);
console.log(`Wrote ${target}`);
