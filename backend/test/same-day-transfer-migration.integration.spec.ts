import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";

const integration = process.env.DATABASE_TENANT_INTEGRATION_TEST === "1" ? describe : describe.skip;

integration("same-day transfer migration", () => {
  it("keeps same-day transferred history without allowing invalid or overlapping placements", async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_MIGRATION_URL || process.env.DATABASE_URL });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(`CREATE TEMP TABLE student_enrollments (student_id uuid NOT NULL, academic_year_id uuid NOT NULL, class_period_id uuid, status text NOT NULL, effective_start_on date NOT NULL, effective_end_on date, CONSTRAINT student_enrollments_effective_dates_check CHECK (effective_end_on IS NULL OR effective_end_on > effective_start_on), EXCLUDE USING gist (student_id WITH =, academic_year_id WITH =, daterange(effective_start_on, COALESCE(effective_end_on, 'infinity'::date), '[)') WITH &&) WHERE (class_period_id IS NOT NULL))`);
      await client.query(await readFile(resolve(process.cwd(), "src/database/migrations/068_same_day_transfers.sql"), "utf8"));
      const ids = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002", "00000000-0000-4000-8000-000000000003"];
      await client.query("INSERT INTO student_enrollments VALUES ($1,$2,$3,'TRANSFERRED','2026-10-12','2026-10-12'),($1,$2,$3,'ACTIVE','2026-10-12',NULL)", ids);
      await client.query("SAVEPOINT invalid_dates");
      await expect(client.query("INSERT INTO student_enrollments VALUES ($1,$2,NULL,'ACTIVE','2026-10-12','2026-10-12')", ids.slice(0, 2))).rejects.toMatchObject({ code: "23514" });
      await client.query("ROLLBACK TO SAVEPOINT invalid_dates");
      await client.query("SAVEPOINT overlap");
      await expect(client.query("INSERT INTO student_enrollments VALUES ($1,$2,$3,'ACTIVE','2026-10-13',NULL)", ids)).rejects.toMatchObject({ code: "23P01" });
      await client.query("ROLLBACK TO SAVEPOINT overlap");
    } finally {
      await client.query("ROLLBACK");
      client.release();
      await pool.end();
    }
  });
});
