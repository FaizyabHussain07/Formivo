/* eslint-disable no-console */
// Applies db/migrations in order to one database. Direct endpoint only.
//
//   MIGRATION_DATABASE_URL=postgresql://... \
//   APP_DB_PASSWORD=... WORKER_DB_PASSWORD=... node db/migrate.mjs
//
// Records each file in public.schema_migrations. Re-running is safe: applied
// files are skipped. Never run this through the pooler.
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { Client } from "pg";

const here = dirname(fileURLToPath(import.meta.url));

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

const url = env("MIGRATION_DATABASE_URL");
const appPassword = env("APP_DB_PASSWORD");
const workerPassword = env("WORKER_DB_PASSWORD");

const files = readdirSync(join(here, "migrations"))
  .filter((name) => name.endsWith(".sql"))
  .sort();

const client = new Client({ connectionString: url });
await client.connect();

try {
  await client.query(`
    create table if not exists public.schema_migrations (
      name        text primary key,
      checksum    text not null,
      applied_at  timestamptz not null default now()
    )`);

  for (const file of files) {
    const raw = readFileSync(join(here, "migrations", file), "utf8");
    const sql = raw
      .replaceAll("__APP_PASSWORD__", appPassword)
      .replaceAll("__WORKER_PASSWORD__", workerPassword);
    const checksum = createHash("sha256").update(raw).digest("hex");

    const { rows } = await client.query(
      "select checksum from public.schema_migrations where name = $1",
      [file],
    );
    if (rows[0]?.checksum === checksum) {
      console.log(`skip    ${file}`);
      continue;
    }

    await client.query("begin");
    try {
      await client.query(sql);
      await client.query(
        `insert into public.schema_migrations (name, checksum) values ($1, $2)
         on conflict (name) do update set checksum = excluded.checksum, applied_at = now()`,
        [file, checksum],
      );
      await client.query("commit");
      console.log(`apply   ${file}`);
    } catch (error) {
      await client.query("rollback");
      throw new Error(`${file}: ${error.message}`);
    }
  }
} finally {
  await client.end();
}

console.log("Migrations complete.");
