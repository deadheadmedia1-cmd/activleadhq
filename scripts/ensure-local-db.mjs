import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (!existsSync(".env.local")) {
  const postgresPassword = randomBytes(24).toString("base64url");
  const appPassword = randomBytes(24).toString("base64url");
  const authSecret = randomBytes(32).toString("base64url");
  const lines = [
    `POSTGRES_PASSWORD=${postgresPassword}`,
    `APP_DB_PASSWORD=${appPassword}`,
    `DATABASE_URL=postgres://activlead_app:${appPassword}@127.0.0.1:54329/activlead`,
    `DATABASE_ADMIN_URL=postgres://postgres:${postgresPassword}@127.0.0.1:54329/activlead`,
    `AUTH_SECRET=${authSecret}`,
    "APP_ORIGIN=http://127.0.0.1:3000",
    "",
  ];
  writeFileSync(".env.local", lines.join("\n"), { flag: "wx" });
}

const up = spawnSync(
  "docker",
  ["compose", "--env-file", ".env.local", "up", "-d", "--wait"],
  { stdio: "inherit" },
);
if (up.status !== 0) process.exit(up.status ?? 1);

const migrated = spawnSync("node", ["scripts/migrate.mjs"], { stdio: "inherit" });
if (migrated.status !== 0) process.exit(migrated.status ?? 1);

const env = readFileSync(".env.local", "utf8");
if (!env.includes("DATABASE_URL=") || !env.includes("APP_ORIGIN=")) {
  console.error("Local database env file is incomplete.");
  process.exit(1);
}
console.log("Local database is ready on 127.0.0.1:54329. Credentials stay in .env.local.");
