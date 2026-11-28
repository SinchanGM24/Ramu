import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { config } from "dotenv";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";

config({ path: resolve(process.cwd(), ".env") });

describe.skipIf(process.env.DATABASE_TENANT_INTEGRATION_TEST !== "1")(
  "student report book migration",
  () => {
    it("creates a tenant-isolated book table without modifying existing data", async () => {
      const connectionString = process.env.DATABASE_MIGRATION_URL;
      if (!connectionString) throw new Error("DATABASE_MIGRATION_URL wajib diatur");
      const pool = new Pool({ connectionString });
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const exists = await client.query<{ name: string | null }>(
          "SELECT to_regclass('public.student_report_books')::text AS name",
        );
        if (!exists.rows[0].name) {
          const migration = await readFile(
            resolve(process.cwd(), "src/database/migrations/050_student_report_books.sql"),
            "utf8",
          );
          await client.query(migration);
          const sessionMigration = await readFile(
            resolve(process.cwd(), "src/database/migrations/051_report_book_sessions.sql"),
            "utf8",
          );
          await client.query(sessionMigration);
        }
        const result = await client.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
          "SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE oid='public.student_report_books'::regclass",
        );
        expect(result.rows[0]).toEqual({ relrowsecurity: true, relforcerowsecurity: true });
        const privileges = await client.query<{ session_select: boolean; public_execute: boolean }>(
          `SELECT has_table_privilege('ramu_app','public.student_report_book_sessions','SELECT') AS session_select,
            has_function_privilege('public','public.get_student_book_version(text,uuid)','EXECUTE') AS public_execute`,
        );
        expect(privileges.rows[0]).toEqual({ session_select: false, public_execute: false });
        const constraints = await client.query<{ conname: string }>(
          "SELECT conname FROM pg_constraint WHERE conrelid='public.student_report_books'::regclass",
        );
        expect(constraints.rows.map((row) => row.conname)).toContain(
          "student_report_books_student_same_school_fkey",
        );
        const suffix = randomUUID();
        const school = (await client.query<{ id: string }>(
          "INSERT INTO schools(name,slug) VALUES('Sekolah uji',$1) RETURNING id",
          [`book-test-${suffix}`],
        )).rows[0].id;
        const student = (await client.query<{ id: string }>(
          "INSERT INTO students(school_id,name,student_number) VALUES($1,'Murid uji','123') RETURNING id",
          [school],
        )).rows[0].id;
        const otherStudent = (await client.query<{ id: string }>(
          "INSERT INTO students(school_id,name,student_number) VALUES($1,'Murid lain','456') RETURNING id", [school],
        )).rows[0].id;
        const otherSchool = (await client.query<{ id: string }>(
          "INSERT INTO schools(name,slug) VALUES('Sekolah lain',$1) RETURNING id", [`book-other-${suffix}`],
        )).rows[0].id;
        const otherSchoolStudent = (await client.query<{ id: string }>(
          "INSERT INTO students(school_id,name,student_number) VALUES($1,'Murid sekolah lain','123') RETURNING id", [otherSchool],
        )).rows[0].id;
        const user = (await client.query<{ id: string }>(
          "INSERT INTO users(name,email,password_hash) VALUES('Akun uji',$1,'test') RETURNING id", [`book-${suffix}@example.test`],
        )).rows[0].id;
        const year = (await client.query<{ id: string }>(
          "INSERT INTO academic_years(school_id,name,starts_on,ends_on) VALUES($1,'2090','2090-01-01','2090-12-31') RETURNING id", [school],
        )).rows[0].id;
        const semester = (await client.query<{ id: string }>(
          "INSERT INTO semesters(school_id,academic_year_id,name,starts_on,ends_on) VALUES($1,$2,'Semester I','2090-01-01','2090-06-30') RETURNING id", [school, year],
        )).rows[0].id;
        const reports = await client.query<{ id: string; student_id: string }>(
          "INSERT INTO reports(school_id,student_id,semester_id,status) VALUES($1,$2,$4,'PUBLISHED'),($1,$3,$4,'PUBLISHED') RETURNING id,student_id", [school, student, otherStudent, semester],
        );
        const versions: string[] = [];
        for (const report of reports.rows) {
          const version = await client.query<{ id: string }>(
            "INSERT INTO report_versions(school_id,report_id,version_number,snapshot,published_by) VALUES($1,$2,1,$3,$4) RETURNING id", [school, report.id, { studentId: report.student_id }, user],
          );
          versions.push(version.rows[0].id);
        }
        const digest = (value: string) => createHash("sha256").update(value).digest("hex");
        await client.query(
          "INSERT INTO student_report_books(school_id,student_id,token_hash) VALUES($1,$2,$3)",
          [school, student, digest("token-one")],
        );
        await client.query(
          "INSERT INTO student_report_books(school_id,student_id,token_hash) VALUES($1,$2,$3)",
          [otherSchool, otherSchoolStudent, digest("token-other-school")],
        );
        await client.query("SET LOCAL ROLE ramu_app");
        const wrong = await client.query<{ opened: boolean }>(
          "SELECT open_student_report_book($1,$2,$3) AS opened",
          ["wrong", "token-one", digest("session-wrong")],
        );
        expect(wrong.rows[0].opened).toBe(false);
        const opened = await client.query<{ opened: boolean }>(
          "SELECT open_student_report_book($1,$2,$3) AS opened",
          ["123", "token-one", digest("session-one")],
        );
        expect(opened.rows[0].opened).toBe(true);
        const otherSchoolOpened = await client.query<{ opened: boolean }>(
          "SELECT open_student_report_book($1,$2,$3) AS opened",
          ["123", "token-other-school", digest("session-other-school")],
        );
        expect(otherSchoolOpened.rows[0].opened).toBe(true);
        const otherSchoolBook = await client.query<{ book: unknown }>(
          "SELECT get_student_report_book($1) AS book", [digest("session-other-school")],
        );
        expect(otherSchoolBook.rows[0].book).toMatchObject({ studentName: "Murid sekolah lain", reports: [] });
        const crossSchoolVersion = await client.query<{ version: unknown }>(
          "SELECT get_student_book_version($1,$2) AS version", [digest("session-other-school"), versions[0]],
        );
        expect(crossSchoolVersion.rows[0].version).toBeNull();
        const before = await client.query<{ book: unknown }>(
          "SELECT get_student_report_book($1) AS book", [digest("session-one")],
        );
        expect(before.rows[0].book).toMatchObject({ studentName: "Murid uji", reports: [{ id: versions[0] }] });
        const own = await client.query<{ version: unknown }>("SELECT get_student_book_version($1,$2) AS version", [digest("session-one"), versions[0]]);
        const other = await client.query<{ version: unknown }>("SELECT get_student_book_version($1,$2) AS version", [digest("session-one"), versions[1]]);
        expect(own.rows[0].version).toMatchObject({ snapshot: { studentId: student } });
        expect(other.rows[0].version).toBeNull();
        await client.query("SELECT set_config('app.school_id',$1,true)", [school]);
        await client.query("UPDATE student_report_books SET token_hash=$1 WHERE student_id=$2", [digest("token-two"), student]);
        const after = await client.query<{ book: unknown }>(
          "SELECT get_student_report_book($1) AS book", [digest("session-one")],
        );
        expect(after.rows[0].book).toBeNull();
        const oldToken = await client.query<{ opened: boolean }>(
          "SELECT open_student_report_book($1,$2,$3) AS opened", ["123", "token-one", digest("session-old")],
        );
        expect(oldToken.rows[0].opened).toBe(false);
        const newToken = await client.query<{ opened: boolean }>(
          "SELECT open_student_report_book($1,$2,$3) AS opened", ["123", "token-two", digest("session-new")],
        );
        expect(newToken.rows[0].opened).toBe(true);
        const unaffected = await client.query<{ book: unknown }>(
          "SELECT get_student_report_book($1) AS book", [digest("session-other-school")],
        );
        expect(unaffected.rows[0].book).toMatchObject({ studentName: "Murid sekolah lain" });
      } finally {
        await client.query("ROLLBACK");
        client.release();
        await pool.end();
      }
    });
  },
);
