import "dotenv/config";
import { readdir, readFile } from "fs/promises";
import { join } from "path";
import { Pool } from "pg";

async function migrate() {
  if (process.env.NODE_ENV === "production" && !process.env.DATABASE_MIGRATION_URL)
    throw new Error(
      "DATABASE_MIGRATION_URL wajib diatur untuk migrasi production dan tidak boleh memakai DATABASE_URL aplikasi.",
    );
  const connectionString =
    process.env.DATABASE_MIGRATION_URL || process.env.DATABASE_URL;
  if (!connectionString)
    throw new Error("DATABASE_MIGRATION_URL atau DATABASE_URL harus diatur");
  const pool = new Pool({ connectionString });
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(hashtext('ramu-schema-migrations'))");
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const directory = join(__dirname, "migrations");
    for (const name of (await readdir(directory))
      .filter((file) => file.endsWith(".sql"))
      .sort()) {
      if (
        (
          await client.query("SELECT 1 FROM schema_migrations WHERE name=$1", [
            name,
          ])
        ).rowCount
      )
        continue;
      const sql = await readFile(join(directory, name), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [
          name,
        ]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
      console.log(`Applied ${name}`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}
migrate().catch((error) => {
  console.error(error);
  process.exit(1);
});
