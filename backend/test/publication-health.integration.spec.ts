import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { config } from "dotenv";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";

config({ path: resolve(process.cwd(), ".env") });

describe.skipIf(process.env.DATABASE_TENANT_INTEGRATION_TEST !== "1")("publication health migration", () => {
  it("exposes aggregate counters to the runtime role without public execution", async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_MIGRATION_URL });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const migration = await readFile(resolve(process.cwd(), "src/database/migrations/059_publication_queue_health.sql"), "utf8");
      await client.query(migration);
      const privileges = await client.query(`SELECT
        has_function_privilege('public','public.publication_queue_health()','EXECUTE') AS public_execute,
        has_function_privilege('ramu_app','public.publication_queue_health()','EXECUTE') AS runtime_execute`);
      expect(privileges.rows[0]).toEqual({ public_execute: false, runtime_execute: true });
      await client.query("SET LOCAL ROLE ramu_app");
      const result = await client.query("SELECT * FROM public.publication_queue_health()");
      expect(result.rows).toHaveLength(1);
      expect(Object.keys(result.rows[0]).sort()).toEqual(["failed_items", "stale_items"]);
    } finally {
      await client.query("ROLLBACK");
      client.release();
      await pool.end();
    }
  });
});
