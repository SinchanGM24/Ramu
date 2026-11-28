import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { config } from "dotenv";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { DashboardController } from "../src/dashboard/dashboard.controller";
import { ReportsController } from "../src/reports/reports.controller";

config({ path: resolve(process.cwd(), ".env") });

describe.skipIf(process.env.DATABASE_TENANT_INTEGRATION_TEST !== "1")("dashboard onboarding", () => {
  it("reports only the selected school's setup without modifying existing data", async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_MIGRATION_URL });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const school = (await client.query<{ id: string }>(
        "INSERT INTO schools(name,slug,address) VALUES('Sekolah Uji',$1,'Alamat uji') RETURNING id",
        [`onboarding-${randomUUID()}`],
      )).rows[0].id;
      const otherSchool = (await client.query<{ id: string }>(
        "INSERT INTO schools(name,slug,address) VALUES('Sekolah Lain',$1,'Alamat lain') RETURNING id",
        [`onboarding-other-${randomUUID()}`],
      )).rows[0].id;
      await client.query("SET LOCAL ROLE ramu_app");
      await client.query("SELECT set_config('app.school_id',$1,true)", [school]);
      const controller = new DashboardController(
        new AuthService({} as never),
        { transaction: async (fn: (input: typeof client) => Promise<unknown>) => fn(client) } as never,
      );
      const result = await controller.onboarding({ auth: { role: "SCHOOL_ADMIN", schoolId: school } } as never);
      expect(result).toEqual({ schoolProfile: true, academicYear: false, activeSemester: false, classGroup: false, teacherAssignment: false, placedStudent: false });
      const year = (await client.query<{ id: string }>(
        "INSERT INTO academic_years(school_id,name,starts_on,ends_on,is_active) VALUES($1,'2090','2090-01-01','2090-12-31',true) RETURNING id", [school],
      )).rows[0].id;
      await client.query("INSERT INTO semesters(school_id,academic_year_id,name,starts_on,ends_on,is_active) VALUES($1,$2,'Semester I','2090-01-01','2090-06-30',true)", [school,year]);
      const analytics = await controller.analytics({ auth: { role: "SCHOOL_ADMIN", schoolId: school } } as never);
      expect(analytics).toEqual({ semester: { name: "Semester I", year: "2090" }, classes: [], areas: [] });
      const activity = await controller.activity({ auth: { role: "SCHOOL_ADMIN", schoolId: school } } as never);
      expect(activity).toEqual({ items: [], total: 0, page: 1, limit: 10 });
      const group = (await client.query<{ id: string }>("INSERT INTO class_groups(school_id,name) VALUES($1,'Kelas Uji') RETURNING id", [school])).rows[0].id;
      const period = (await client.query<{ id: string }>("INSERT INTO class_periods(school_id,class_group_id,academic_year_id) VALUES($1,$2,$3) RETURNING id", [school,group,year])).rows[0].id;
      const student = (await client.query<{ id: string }>("INSERT INTO students(school_id,name) VALUES($1,'Murid Uji') RETURNING id", [school])).rows[0].id;
      const enrollment = (await client.query<{ id: string }>("INSERT INTO student_enrollments(school_id,student_id,academic_year_id,class_period_id,effective_start_on) VALUES($1,$2,$3,$4,CURRENT_DATE) RETURNING id", [school,student,year,period])).rows[0].id;
      const activeSemester = (await client.query<{ id: string }>("SELECT id FROM semesters WHERE school_id=$1 AND is_active", [school])).rows[0].id;
      await client.query("INSERT INTO reports(school_id,student_id,semester_id,student_enrollment_id,status) VALUES($1,$2,$3,$4,'DRAFT')", [school,student,activeSemester,enrollment]);
      await client.query("INSERT INTO audit_logs(school_id,action,entity_type,entity_id) VALUES($1,'student.created','student',$2)", [school,student]);
      const populatedAnalytics = await controller.analytics({ auth: { role: "SCHOOL_ADMIN", schoolId: school } } as never);
      expect(populatedAnalytics.classes).toEqual([expect.objectContaining({ name: "Kelas Uji", students: 1, draft: 1, published: 0 })]);
      const populatedActivity = await controller.activity({ auth: { role: "SCHOOL_ADMIN", schoolId: school } } as never);
      expect(populatedActivity.items).toEqual([expect.objectContaining({ action: "student.created", student_name: "Murid Uji" })]);
      const reportsController = new ReportsController(
        new AuthService({} as never),
        { transaction: async (fn: (input: typeof client) => Promise<unknown>) => fn(client) } as never,
        {} as never,
        {} as never,
      );
      const progress = await reportsController.progress({ auth: { role: "SCHOOL_ADMIN", schoolId: school } } as never, activeSemester, "1", "10", "", "EDITOR", "ALL", group);
      expect(progress.items).toEqual([expect.objectContaining({ id: student, class_name: "Kelas Uji" })]);
      const otherClass = await reportsController.progress({ auth: { role: "SCHOOL_ADMIN", schoolId: school } } as never, activeSemester, "1", "10", "", "EDITOR", "ALL", randomUUID());
      expect(otherClass.items).toEqual([]);
      const teacher = (await client.query<{ id: string }>("INSERT INTO users(name,email,password_hash) VALUES('Guru Uji',$1,'test') RETURNING id", [`teacher-${randomUUID()}@example.test`])).rows[0].id;
      await client.query("INSERT INTO school_memberships(school_id,user_id,role) VALUES($1,$2,'TEACHER')", [school,teacher]);
      await client.query("INSERT INTO teacher_class_assignments(school_id,class_period_id,teacher_user_id) VALUES($1,$2,$3)", [school,period,teacher]);
      expect(await controller.onboarding({ auth: { role: "SCHOOL_ADMIN", schoolId: school } } as never)).toEqual({ schoolProfile: true, academicYear: true, activeSemester: true, classGroup: true, teacherAssignment: true, placedStudent: true });
      const otherGroup = (await client.query<{ id: string }>("INSERT INTO class_groups(school_id,name) VALUES($1,'Kelas Lain') RETURNING id", [school])).rows[0].id;
      const otherPeriod = (await client.query<{ id: string }>("INSERT INTO class_periods(school_id,class_group_id,academic_year_id) VALUES($1,$2,$3) RETURNING id", [school,otherGroup,year])).rows[0].id;
      const otherStudent = (await client.query<{ id: string }>("INSERT INTO students(school_id,name) VALUES($1,'Murid Lain') RETURNING id", [school])).rows[0].id;
      await client.query("INSERT INTO student_enrollments(school_id,student_id,academic_year_id,class_period_id,effective_start_on) VALUES($1,$2,$3,$4,CURRENT_DATE)", [school,otherStudent,year,otherPeriod]);
      const teacherRequest = { auth: { role: "TEACHER", schoolId: school, userId: teacher } } as never;
      expect((await reportsController.progress(teacherRequest, activeSemester, "1", "10", "", "EDITOR", "ALL", group)).items).toEqual([expect.objectContaining({ id: student })]);
      expect((await reportsController.progress(teacherRequest, activeSemester, "1", "10", "", "EDITOR", "ALL", otherGroup)).items).toEqual([]);
      await client.query("SELECT set_config('app.school_id',$1,true)", [otherSchool]);
      expect(await controller.analytics({ auth: { role: "SCHOOL_ADMIN", schoolId: otherSchool } } as never)).toEqual({ semester: null, classes: [], areas: [] });
      expect(await controller.activity({ auth: { role: "SCHOOL_ADMIN", schoolId: otherSchool } } as never)).toEqual({ items: [], total: 0, page: 1, limit: 10 });
    } finally {
      await client.query("ROLLBACK");
      client.release();
      await pool.end();
    }
  });
});
