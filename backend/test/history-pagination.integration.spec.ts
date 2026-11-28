import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { config } from "dotenv";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { DashboardController } from "../src/dashboard/dashboard.controller";
import { LifecycleController } from "../src/lifecycle/lifecycle.controller";
import { ReportDeliveriesController } from "../src/messaging/report-deliveries.controller";

config({ path: resolve(process.cwd(), ".env") });

describe.skipIf(process.env.DATABASE_TENANT_INTEGRATION_TEST !== "1")("history pagination and periods", () => {
  it("filters and paginates inside the school boundary, including Jakarta month boundaries", async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_MIGRATION_URL });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const suffix = randomUUID();
      const school = (await client.query("INSERT INTO schools(name,slug) VALUES('Uji',$1) RETURNING id", [`period-${suffix}`])).rows[0].id;
      const other = (await client.query("INSERT INTO schools(name,slug) VALUES('Lain',$1) RETURNING id", [`period-other-${suffix}`])).rows[0].id;
      const user = (await client.query("INSERT INTO users(name,email,password_hash) VALUES('Uji',$1,'test') RETURNING id", [`period-${suffix}@example.test`])).rows[0].id;
      const student = (await client.query("INSERT INTO students(school_id,name,student_number) VALUES($1,'Murid Uji','123') RETURNING id", [school])).rows[0].id;
      const year = (await client.query("INSERT INTO academic_years(school_id,name,starts_on,ends_on) VALUES($1,'2026','2026-01-01','2026-12-31') RETURNING id", [school])).rows[0].id;
      const semester = (await client.query("INSERT INTO semesters(school_id,academic_year_id,name,starts_on,ends_on) VALUES($1,$2,'Semester I','2026-01-01','2026-06-30') RETURNING id", [school, year])).rows[0].id;
      const report = (await client.query("INSERT INTO reports(school_id,student_id,semester_id,status) VALUES($1,$2,$3,'PUBLISHED') RETURNING id", [school, student, semester])).rows[0].id;
      const version = (await client.query("INSERT INTO report_versions(school_id,report_id,version_number,snapshot,published_by) VALUES($1,$2,1,'{}',$3) RETURNING id", [school, report, user])).rows[0].id;
      const operation = (await client.query("INSERT INTO lifecycle_operations(school_id,operation_type,actor_user_id) VALUES($1,'GRADUATION',$2) RETURNING id", [school, user])).rows[0].id;
      await client.query("INSERT INTO student_lifecycle_events(school_id,student_id,operation_id,action,effective_on,created_at) VALUES($1,$2,$3,'GRADUATED','2026-06-01','2025-12-01 00:00:00+00')", [school, student, operation]);
      await client.query("INSERT INTO audit_logs(school_id,actor_user_id,action,entity_type,entity_id,created_at) SELECT $1,$2,'student.created','student',$3,'2026-05-31 18:00:00+00'::timestamptz + n * interval '1 minute' FROM generate_series(1,12) n", [school, user, student]);
      await client.query("INSERT INTO audit_logs(school_id,actor_user_id,action,entity_type,entity_id,created_at) VALUES($1,$2,'student.created','student',$3,'2026-05-30 18:00:00+00'),($4,$2,'student.created','student',$3,'2026-06-01 00:00:00+00')", [school, user, student, other]);
      const guardians = (await client.query("INSERT INTO guardian_contacts(school_id,student_id,name,relationship,phone,is_delivery_recipient) SELECT $1,$2,'Wali '||n,'Ibu','081234567890',false FROM generate_series(1,12) n RETURNING id", [school, student])).rows;
      for (const guardian of guardians) await client.query("INSERT INTO report_deliveries(school_id,report_version_id,guardian_contact_id,recipient_phone,created_at) VALUES($1,$2,$3,'081234567890','2026-05-31 18:00:00+00')", [school, version, guardian.id]);
      await client.query("SET LOCAL ROLE ramu_app");
      const db = { transaction: async (fn: (value: typeof client) => Promise<unknown>, schoolId: string) => { await client.query("SELECT set_config('app.school_id',$1,true)", [schoolId]); return fn(client); } };
      const auth = new AuthService({} as never);
      const request = (role: string) => ({ auth: { userId: user, schoolId: school, role, email: "test@example.test", sessionId: "test" } }) as never;
      const dashboard = new DashboardController(auth, db as never);
      const activity = await dashboard.activity(request("SCHOOL_ADMIN"), "2", "6", "2026");
      expect(activity.total).toBe(12);
      expect(activity.items).toHaveLength(2);
      expect((await dashboard.activity(request("SCHOOL_ADMIN"), "1", "5", "2026")).total).toBe(1);
      expect((await dashboard.activity(request("SCHOOL_ADMIN"), "1", "6")).total).toBe(12);
      expect((await dashboard.activity(request("SCHOOL_ADMIN"), "1", undefined, "2026")).total).toBe(13);
      await expect(dashboard.activity(request("TEACHER"), "1", "6", "2026")).rejects.toThrow();
      await expect(dashboard.activity(request("SCHOOL_ADMIN"), "1", "13", "2026")).rejects.toThrow();
      const deliveries = new ReportDeliveriesController(auth, db as never, {} as never);
      const second = await deliveries.list(request("SCHOOL_ADMIN"), report, "2", "6", "2026");
      expect(second.total).toBe(12);
      expect(second.items).toHaveLength(2);
      expect((await deliveries.list(request("SCHOOL_ADMIN"), report, "1", "5", "2026")).total).toBe(0);
      expect((await deliveries.list(request("SCHOOL_ADMIN"), report, "1", undefined, "2026")).total).toBe(12);
      await expect(deliveries.list(request("TEACHER"), report, "1", "6", "2026")).rejects.toThrow();
      const otherRequest = { auth: { userId: user, schoolId: other, role: "SCHOOL_ADMIN", email: "test@example.test", sessionId: "test" } } as never;
      expect((await deliveries.list(otherRequest, report, "1", "6", "2026")).total).toBe(0);
      const lifecycle = new LifecycleController(auth, db as never, {} as never);
      expect((await lifecycle.history(request("SCHOOL_ADMIN"), "1", "10", "", "GRADUATED", "6", "2026")).total).toBe(1);
      expect((await lifecycle.history(request("SCHOOL_ADMIN"), "1", "10", "", "GRADUATED", "5", "2026")).total).toBe(0);
    } finally {
      await client.query("ROLLBACK");
      client.release();
      await pool.end();
    }
  });
});
