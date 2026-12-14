import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { config } from "dotenv";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";
import { UnauthorizedException } from "@nestjs/common";
import { AuditService } from "../src/audit/audit.service";
import { AuthService } from "../src/auth/auth.service";
import { RequestRateLimiter } from "../src/common/request-rate-limiter";
import { ReportDeliveriesController } from "../src/messaging/report-deliveries.controller";
import { ParentController } from "../src/parent/parent.controller";
import { ReportAccessController } from "../src/reports/report-access.controller";

config({ path: resolve(process.cwd(), ".env") });

describe.skipIf(process.env.DATABASE_TENANT_INTEGRATION_TEST !== "1")("report book flow", () => {
  it("shares a student book, serves its published PDF, and invalidates the old token and session", async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_MIGRATION_URL });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const suffix = randomUUID();
      const school = (await client.query<{ id: string }>("INSERT INTO schools(name,slug) VALUES('Sekolah Uji',$1) RETURNING id", [`book-flow-${suffix}`])).rows[0].id;
      const user = (await client.query<{ id: string }>("INSERT INTO users(name,email,password_hash) VALUES('Admin Uji',$1,'fixture') RETURNING id", [`book-flow-${suffix}@example.test`])).rows[0].id;
      const student = (await client.query<{ id: string }>("INSERT INTO students(school_id,name,student_number) VALUES($1,'Murid Uji','123') RETURNING id", [school])).rows[0].id;
      const guardian = (await client.query<{ id: string }>("INSERT INTO guardian_contacts(school_id,student_id,name,relationship,phone,is_delivery_recipient) VALUES($1,$2,'Wali Uji','Ibu','081234567890',true) RETURNING id", [school,student])).rows[0].id;
      const year = (await client.query<{ id: string }>("INSERT INTO academic_years(school_id,name,starts_on,ends_on) VALUES($1,'2090','2090-01-01','2090-12-31') RETURNING id", [school])).rows[0].id;
      const semester = (await client.query<{ id: string }>("INSERT INTO semesters(school_id,academic_year_id,name,starts_on,ends_on) VALUES($1,$2,'Semester I','2090-01-01','2090-06-30') RETURNING id", [school,year])).rows[0].id;
      const report = (await client.query<{ id: string }>("INSERT INTO reports(school_id,student_id,semester_id,status) VALUES($1,$2,$3,'PUBLISHED') RETURNING id", [school,student,semester])).rows[0].id;
      const version = (await client.query<{ id: string }>("INSERT INTO report_versions(school_id,report_id,version_number,snapshot,pdf_storage_key,published_by) VALUES($1,$2,1,$3,'test/report.pdf',$4) RETURNING id", [school,report,{ student: { name: "Murid Uji" } },user])).rows[0].id;
      const semesterTwo = (await client.query<{ id: string }>("INSERT INTO semesters(school_id,academic_year_id,name,starts_on,ends_on) VALUES($1,$2,'Semester II','2090-07-01','2090-12-30') RETURNING id", [school,year])).rows[0].id;
      const reportTwo = (await client.query<{ id: string }>("INSERT INTO reports(school_id,student_id,semester_id,status) VALUES($1,$2,$3,'PUBLISHED') RETURNING id", [school,student,semesterTwo])).rows[0].id;
      const versionTwo = (await client.query<{ id: string }>("INSERT INTO report_versions(school_id,report_id,version_number,snapshot,pdf_storage_key,published_by) VALUES($1,$2,1,$3,'test/report-2.pdf',$4) RETURNING id", [school,reportTwo,{ student: { name: "Murid Uji" }, semester: { name: "Semester II" } },user])).rows[0].id;

      await client.query("SET LOCAL ROLE ramu_app");
      await client.query("SELECT set_config('app.school_id',$1,true)", [school]);
      const db = {
        transaction: async (fn: (input: typeof client) => Promise<unknown>) => fn(client),
        query: client.query.bind(client),
      };
      const auth = new AuthService({} as never);
      const audit = new AuditService({} as never);
      const access = new ReportAccessController(auth, db as never, audit);
      const delivery = new ReportDeliveriesController(auth, db as never, audit);
      const parent = new ParentController(db as never, { readPublishedReport: async (key: string) => key === "test/report.pdf" ? Buffer.from("pdf-uji") : null } as never, new RequestRateLimiter());
      const staffRequest = { auth: { role: "SCHOOL_ADMIN", schoolId: school, userId: user } } as never;
      const issued = await access.createBookAccess(staffRequest, report);
      expect(await access.bookAccess(staffRequest, report)).toMatchObject({ hasToken: true, token: issued.token });
      const shared = await delivery.shareBook(staffRequest, report, { guardianContactId: guardian, token: issued.token });
      const message = decodeURIComponent(shared.whatsAppUrl);
      expect(message).toContain("/raport");
      expect(message).toContain(issued.token);
      expect(message).not.toContain("PIN:");

      let cookie = "";
      const reply = { setCookie: (_name: string, value: string) => { cookie = value; } };
      await parent.verifyBook({ studentNumber: "123", token: issued.token }, reply as never, { ip: "203.0.113.8" } as never);
      const parentRequest = { cookies: { ramu_book_session: cookie } } as never;
      expect(await parent.book(parentRequest)).toMatchObject({ studentName: "Murid Uji", reports: expect.arrayContaining([{ id: version, semester: "Semester I" }, { id: versionTwo, semester: "Semester II" }].map((item) => expect.objectContaining(item))) });
      expect(await parent.bookVersion(parentRequest, version)).toMatchObject({ report: { student: { name: "Murid Uji" } } });
      const pdfReply = { header: () => pdfReply, send: (value: Buffer) => value };
      expect(await parent.bookVersionPdf(parentRequest, version, pdfReply as never)).toEqual(Buffer.from("pdf-uji"));

      await client.query("RESET ROLE");
      await client.query("UPDATE schools SET tenant_status='SUSPENDED' WHERE id=$1", [school]);
      await client.query("SET LOCAL ROLE ramu_app");
      await expect(parent.book(parentRequest)).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(parent.bookVersion(parentRequest, version)).rejects.toThrow();
      await expect(parent.bookVersionPdf(parentRequest, version, pdfReply as never)).rejects.toThrow();
      await expect(parent.saveBookResponse(parentRequest, version, { content: "Pesan" })).rejects.toThrow();
      await expect(parent.verifyBook({ studentNumber: "123", token: issued.token }, reply as never, { ip: "203.0.113.8" } as never)).rejects.toBeInstanceOf(UnauthorizedException);
      await client.query("RESET ROLE");
      await client.query("UPDATE schools SET tenant_status='ACTIVE' WHERE id=$1", [school]);
      await client.query("SET LOCAL ROLE ramu_app");
      expect(await parent.book(parentRequest)).toMatchObject({ studentName: "Murid Uji" });

      // A pre-migration hash-only token can be saved again without rotating it.
      await client.query("UPDATE student_report_books SET token_ciphertext=NULL WHERE school_id=$1 AND student_id=$2", [school, student]);
      expect(await access.bookAccess(staffRequest, report)).toMatchObject({ hasToken: true, token: null });
      await access.restoreBookToken(staffRequest, report, { token: issued.token });
      expect(await access.bookAccess(staffRequest, report)).toMatchObject({ token: issued.token });
      expect(await parent.book(parentRequest)).toMatchObject({ studentName: "Murid Uji" });

      const replacement = await access.createBookAccess(staffRequest, report);
      expect(replacement.token).not.toBe(issued.token);
      await expect(parent.book(parentRequest)).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(parent.verifyBook({ studentNumber: "123", token: issued.token }, reply as never, { ip: "203.0.113.8" } as never)).rejects.toBeInstanceOf(UnauthorizedException);
      await parent.verifyBook({ studentNumber: "123", token: replacement.token }, reply as never, { ip: "203.0.113.8" } as never);
      expect(await parent.book({ cookies: { ramu_book_session: cookie } } as never)).toMatchObject({ reports: expect.arrayContaining([expect.objectContaining({ id: version }), expect.objectContaining({ id: versionTwo })]) });
    } finally {
      await client.query("ROLLBACK");
      client.release();
      await pool.end();
    }
  });
});
