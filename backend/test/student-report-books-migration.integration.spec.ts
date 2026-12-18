import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { config } from "dotenv";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { ReportResponsesController } from "../src/reports/report-responses.controller";
import { ReportsController } from "../src/reports/reports.controller";

config({ path: resolve(process.cwd(), ".env") });

describe.skipIf(process.env.DATABASE_TENANT_INTEGRATION_TEST !== "1")(
  "student report book migration",
  () => {
    it("creates a tenant-isolated book table without modifying existing data", async () => {
      const connectionString = process.env.DATABASE_MIGRATION_URL;
      if (!connectionString) throw new Error("DATABASE_MIGRATION_URL wajib diatur");
      const pool = new Pool({ connectionString });
      const client = await pool.connect();
      const runtimeRole = process.env.RAMU_INTEGRATION_ROLE === "ramu_runtime_permissions" ? "ramu_runtime_permissions" : "ramu_app";
      try {
        await client.query("BEGIN");
        if (runtimeRole === "ramu_runtime_permissions") await client.query("GRANT ramu_runtime_permissions TO neondb_owner");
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
        await client.query(await readFile(
          resolve(process.cwd(), "src/database/migrations/064_parent_latest_report_only.sql"),
          "utf8",
        ));
        await client.query(await readFile(resolve(process.cwd(), "src/database/migrations/071_parent_suspended_tenant_access.sql"), "utf8"));
        await client.query(await readFile(resolve(process.cwd(), "src/database/migrations/074_parent_current_report_media.sql"), "utf8"));
        const result = await client.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
          "SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE oid='public.student_report_books'::regclass",
        );
        expect(result.rows[0]).toEqual({ relrowsecurity: true, relforcerowsecurity: true });
        const privileges = await client.query<{ session_select: boolean; public_execute: boolean }>(
          `SELECT has_table_privilege($1,'public.student_report_book_sessions','SELECT') AS session_select,
            has_function_privilege('public','public.get_student_book_version(text,uuid)','EXECUTE') AS public_execute`,
          [runtimeRole],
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
        await client.query("UPDATE schools SET logo_storage_key='current/logo.png' WHERE id=$1", [school]);
        await client.query("UPDATE students SET photo_storage_key='current/photo.jpg' WHERE id=$1 AND school_id=$2", [student, school]);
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
        const group = (await client.query<{ id: string }>("INSERT INTO class_groups(school_id,name) VALUES($1,'Kelompok uji') RETURNING id", [school])).rows[0].id;
        const period = (await client.query<{ id: string }>("INSERT INTO class_periods(school_id,class_group_id,academic_year_id) VALUES($1,$2,$3) RETURNING id", [school, group, year])).rows[0].id;
        const enrollment = (await client.query<{ id: string }>("INSERT INTO student_enrollments(school_id,student_id,academic_year_id,class_period_id,effective_start_on) VALUES($1,$2,$3,$4,'2090-01-01') RETURNING id", [school, student, year, period])).rows[0].id;
        await client.query("INSERT INTO teacher_class_assignments(school_id,class_period_id,teacher_user_id) VALUES($1,$2,$3)", [school, period, user]);
        const reports = await client.query<{ id: string; student_id: string }>(
          "INSERT INTO reports(school_id,student_id,semester_id,status) VALUES($1,$2,$4,'PUBLISHED'),($1,$3,$4,'PUBLISHED') RETURNING id,student_id", [school, student, otherStudent, semester],
        );
        await client.query("UPDATE reports SET student_enrollment_id=$1 WHERE id=$2", [enrollment, reports.rows[0].id]);
        const versions: string[] = [];
        for (const report of reports.rows) {
          const version = await client.query<{ id: string }>(
            "INSERT INTO report_versions(school_id,report_id,version_number,snapshot,published_by) VALUES($1,$2,1,$3,$4) RETURNING id", [school, report.id, { studentId: report.student_id }, user],
          );
          versions.push(version.rows[0].id);
        }
        const secondSemester = (await client.query<{ id: string }>(
          "INSERT INTO semesters(school_id,academic_year_id,name,starts_on,ends_on) VALUES($1,$2,'Semester II','2090-07-01','2090-12-31') RETURNING id", [school, year],
        )).rows[0].id;
        const secondReport = (await client.query<{ id: string }>(
          "INSERT INTO reports(school_id,student_id,semester_id,status) VALUES($1,$2,$3,'PUBLISHED') RETURNING id", [school, student, secondSemester],
        )).rows[0].id;
        const secondVersion = (await client.query<{ id: string }>(
          "INSERT INTO report_versions(school_id,report_id,version_number,snapshot,published_by) VALUES($1,$2,1,$3,$4) RETURNING id", [school, secondReport, { semester: 2 }, user],
        )).rows[0].id;
        const digest = (value: string) => createHash("sha256").update(value).digest("hex");
        await client.query("INSERT INTO report_access(school_id,report_version_id,token_hash,pin_hash) VALUES($1,$2,$3,$4)", [school, versions[0], digest("legacy-token"), digest("123456")]);
        await client.query(
          "INSERT INTO student_report_books(school_id,student_id,token_hash) VALUES($1,$2,$3)",
          [school, student, digest("token-one")],
        );
        await client.query(
          "INSERT INTO student_report_books(school_id,student_id,token_hash) VALUES($1,$2,$3)",
          [otherSchool, otherSchoolStudent, digest("token-other-school")],
        );
        await client.query(`SET LOCAL ROLE ${runtimeRole}`);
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
        expect(before.rows[0].book).toMatchObject({ studentName: "Murid uji" });
        const own = await client.query<{ version: unknown }>("SELECT get_student_book_version($1,$2) AS version", [digest("session-one"), versions[0]]);
        const other = await client.query<{ version: unknown }>("SELECT get_student_book_version($1,$2) AS version", [digest("session-one"), versions[1]]);
        expect(own.rows[0].version).toMatchObject({ snapshot: { studentId: student } });
        expect(other.rows[0].version).toBeNull();
        expect((await client.query<{ media: unknown }>("SELECT public.get_student_book_current_media($1,$2) AS media", [digest("session-one"), versions[0]])).rows[0].media).toEqual({ photoKey: "current/photo.jpg", logoKey: "current/logo.png" });
        for (const [session, version] of [["session-one", versions[1]], ["session-other-school", versions[0]], ["invalid-session", versions[0]]]) {
          expect((await client.query<{ media: unknown }>("SELECT public.get_student_book_current_media($1,$2) AS media", [digest(session), version])).rows[0].media).toBeNull();
        }
        await client.query("RESET ROLE");
        await client.query("SELECT set_config('app.school_id',$1,true)", [school]);
        await client.query("UPDATE students SET photo_storage_key='current/new-photo.jpg' WHERE id=$1 AND school_id=$2", [student, school]);
        await client.query(`SET LOCAL ROLE ${runtimeRole}`);
        expect((await client.query<{ media: unknown }>("SELECT public.get_student_book_current_media($1,$2) AS media", [digest("session-one"), versions[0]])).rows[0].media).toEqual({ photoKey: "current/new-photo.jpg", logoKey: "current/logo.png" });
        expect((await client.query<{ version: unknown }>("SELECT get_student_book_version($1,$2) AS version", [digest("session-one"), versions[0]])).rows[0].version).toMatchObject({ snapshot: { studentId: student } });
        const saved = await client.query<{ response: unknown }>("SELECT student_book_response($1,$2,$3) AS response", [digest("session-one"), versions[0], "Terima kasih"]);
        expect(saved.rows[0].response).toMatchObject({ content: "Terima kasih" });
        expect((await client.query<{ response: unknown }>("SELECT student_book_response($1,$2,$3) AS response", [digest("session-one"), secondVersion, null])).rows[0].response).toMatchObject({ content: null });
        await client.query("SELECT student_book_response($1,$2,$3)", [digest("session-one"), secondVersion, "Semester kedua"]);
        const responseController = new ReportResponsesController(new AuthService({} as never), { transaction: async (fn: (c: typeof client) => Promise<unknown>, selectedSchool: string) => { await client.query("SELECT set_config('app.school_id',$1,true)", [selectedSchool]); return fn(client); } } as never);
        const staff = (role: string, userId = user, schoolId = school) => ({ auth: { role, userId, schoolId, email: "test@example.test", sessionId: "test" } }) as never;
        for (const role of ["TEACHER", "SCHOOL_ADMIN", "PRINCIPAL"]) {
          const result = await responseController.list(staff(role), {});
          expect(result.items.some((item) => item.report_id === reports.rows[0].id)).toBe(true);
        }
        expect((await responseController.list(staff("TEACHER", randomUUID()), {})).items).toHaveLength(0);
        await expect(responseController.detail(staff("TEACHER", randomUUID()), reports.rows[0].id)).rejects.toThrow();
        expect((await responseController.list(staff("SCHOOL_ADMIN", user, otherSchool), {})).items).toHaveLength(0);
        await expect(responseController.detail(staff("PRINCIPAL", user, otherSchool), reports.rows[0].id)).rejects.toThrow();
        expect((await client.query<{ response: unknown }>("SELECT student_book_response($1,$2,$3) AS response", [digest("session-one"), versions[0], "Pesan diperbarui"])).rows[0].response).toMatchObject({ content: "Pesan diperbarui" });
        expect((await client.query<{ response: unknown }>("SELECT student_book_response($1,$2,$3) AS response", [digest("session-one"), versions[1], "Tidak boleh"])).rows[0].response).toBeNull();
        expect((await client.query<{ response: unknown }>("SELECT student_book_response($1,$2,$3) AS response", [digest("session-other-school"), versions[0], null])).rows[0].response).toBeNull();
        expect((await client.query<{ result: unknown }>("SELECT verify_parent_report($1,$2) AS result", ["legacy-token", "123456"])).rows[0].result).toMatchObject({ reportVersionId: versions[0] });
        await client.query("RESET ROLE");
        await client.query("SELECT set_config('app.school_id',$1,true)", [school]);
        await client.query("INSERT INTO parent_report_sessions(report_version_id,token_hash,expires_at) VALUES($1,$2,now()+interval '30 minutes')", [versions[0], digest("legacy-session")]);
        await client.query("UPDATE reports SET status='DRAFT' WHERE id=$1 AND school_id=$2", [reports.rows[0].id, school]);
        await client.query(`SET LOCAL ROLE ${runtimeRole}`);
        expect((await client.query<{ media: unknown }>("SELECT public.get_parent_current_media($1) AS media", ["legacy-session"])).rows[0].media).toEqual({ photoKey: "current/new-photo.jpg", logoKey: "current/logo.png" });
        expect((await client.query<{ media: unknown }>("SELECT public.get_parent_current_media($1) AS media", ["invalid-session"])).rows[0].media).toBeNull();
        const reportController = new ReportsController(new AuthService({} as never), { transaction: async (fn: (c: typeof client) => Promise<unknown>, selectedSchool: string) => { await client.query("SELECT set_config('app.school_id',$1,true)", [selectedSchool]); return fn(client); } } as never, {} as never, {} as never);
        for (const role of ["TEACHER", "SCHOOL_ADMIN", "PRINCIPAL"]) {
          expect(await reportController.publishedVersion(staff(role), reports.rows[0].id)).toMatchObject({ id: versions[0], current_status: "DRAFT", snapshot: { studentId: student } });
          expect(await responseController.detail(staff(role), reports.rows[0].id)).toMatchObject({ content: "Pesan diperbarui" });
        }
        expect((await client.query<{ version: unknown }>("SELECT get_student_book_version($1,$2) AS version", [digest("session-one"), versions[0]])).rows[0].version).toMatchObject({ snapshot: { studentId: student } });
        await expect(reportController.publishedVersion(staff("TEACHER", randomUUID()), reports.rows[0].id)).rejects.toThrow();
        expect(await reportController.publishedVersion(staff("SCHOOL_ADMIN", user, otherSchool), reports.rows[0].id)).toBeNull();
        await client.query("RESET ROLE");
        await client.query("SELECT set_config('app.school_id',$1,true)", [school]);
        await client.query("UPDATE reports SET status='PUBLISHED' WHERE id=$1 AND school_id=$2", [reports.rows[0].id, school]);
        const correction = await client.query<{ id: string }>(
          "INSERT INTO report_versions(school_id,report_id,version_number,snapshot,published_by) VALUES($1,$2,2,$3,$4) RETURNING id", [school, reports.rows[0].id, { studentId: student, corrected: true }, user],
        );
        await client.query(`SET LOCAL ROLE ${runtimeRole}`);
        expect(await reportController.publishedVersion(staff("TEACHER"), reports.rows[0].id)).toMatchObject({ id: correction.rows[0].id, current_status: "PUBLISHED", snapshot: { corrected: true } });
        expect(await responseController.detail(staff("TEACHER"), reports.rows[0].id)).toMatchObject({ content: "Pesan diperbarui" });
        expect((await client.query<{ response: unknown }>("SELECT student_book_response($1,$2,$3) AS response", [digest("session-one"), secondVersion, null])).rows[0].response).toMatchObject({ content: "Semester kedua" });
        const updatedBook = await client.query<{ book: { reports: Array<{ id: string; version?: number }> } }>("SELECT get_student_report_book($1) AS book", [digest("session-one")]);
        expect(updatedBook.rows[0].book.reports).toHaveLength(2);
        expect(updatedBook.rows[0].book.reports).toContainEqual(expect.objectContaining({ id: correction.rows[0].id }));
        expect(updatedBook.rows[0].book.reports[0]).not.toHaveProperty("version");
        expect((await client.query<{ version: unknown }>("SELECT get_student_book_version($1,$2) AS version", [digest("session-one"), versions[0]])).rows[0].version).toBeNull();
        expect((await client.query<{ version: unknown }>("SELECT get_student_book_version($1,$2) AS version", [digest("session-one"), correction.rows[0].id])).rows[0].version).toMatchObject({ snapshot: { corrected: true } });
        expect((await client.query<{ response: unknown }>("SELECT student_book_response($1,$2,$3) AS response", [digest("session-one"), correction.rows[0].id, null])).rows[0].response).toMatchObject({ content: "Pesan diperbarui" });
        expect((await client.query<{ response: unknown }>("SELECT student_book_response($1,$2,$3) AS response", [digest("session-one"), versions[0], null])).rows[0].response).toBeNull();
        expect((await client.query<{ version: unknown }>("SELECT get_student_book_version($1,$2) AS version", [digest("session-other-school"), correction.rows[0].id])).rows[0].version).toBeNull();
        expect((await client.query<{ report: unknown }>("SELECT get_parent_report($1) AS report", ["legacy-session"])).rows[0].report).toBeNull();
        expect((await client.query<{ media: unknown }>("SELECT public.get_parent_current_media($1) AS media", ["legacy-session"])).rows[0].media).toBeNull();
        expect((await client.query<{ media: unknown }>("SELECT public.get_student_book_current_media($1,$2) AS media", [digest("session-one"), versions[0]])).rows[0].media).toBeNull();
        expect((await client.query<{ key: unknown }>("SELECT get_parent_report_pdf_key($1) AS key", ["legacy-session"])).rows[0].key).toBeNull();
        expect((await client.query<{ result: unknown }>("SELECT verify_parent_report($1,$2) AS result", ["legacy-token", "123456"])).rows[0].result).toBeNull();
        await client.query("SELECT set_config('app.school_id',$1,true)", [school]);
        await client.query("UPDATE student_report_books SET token_hash=$1 WHERE student_id=$2", [digest("token-two"), student]);
        const after = await client.query<{ book: unknown }>(
          "SELECT get_student_report_book($1) AS book", [digest("session-one")],
        );
        expect(after.rows[0].book).toBeNull();
        expect((await client.query<{ media: unknown }>("SELECT public.get_student_book_current_media($1,$2) AS media", [digest("session-one"), correction.rows[0].id])).rows[0].media).toBeNull();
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
    }, 30000);
  },
);
