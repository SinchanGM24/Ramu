import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { AuditService } from "../src/audit/audit.service";
import { ReportsController } from "../src/reports/reports.controller";
import { ReportWorkspaceController } from "../src/reports/report-workspace.controller";
import { getReportCompleteness } from "../src/reports/report-completeness";

describe.skipIf(process.env.AGE_REPORT_TEST_DATABASE_URL === undefined)("age-specific report flow in PostgreSQL", () => {
  it("freezes each age, scopes indicators and computes progress without mixing templates", async () => {
    const pool = new Pool({ connectionString: process.env.AGE_REPORT_TEST_DATABASE_URL });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const suffix = randomUUID();
      const school = randomUUID();
      const otherSchool = randomUUID();
      await client.query("SELECT set_config('app.school_id',$1,true)", [school]);
      await client.query("INSERT INTO schools(id,name,slug) VALUES($1,'Sekolah Uji',$2)", [school, `age-${suffix}`]);
      await client.query("SELECT set_config('app.school_id',$1,true)", [otherSchool]);
      await client.query("INSERT INTO schools(id,name,slug) VALUES($1,'Sekolah Lain',$2)", [otherSchool, `age-other-${suffix}`]);
      await client.query("SELECT set_config('app.school_id',$1,true)", [school]);
      const user = (await client.query<{ id: string }>("INSERT INTO users(name,email,password_hash) VALUES('Admin Uji',$1,'fixture') RETURNING id", [`age-${suffix}@example.test`])).rows[0].id;
      const teacher = (await client.query<{ id: string }>("INSERT INTO users(name,email,password_hash) VALUES('Guru Uji',$1,'fixture') RETURNING id", [`age-teacher-${suffix}@example.test`])).rows[0].id;
      await client.query("INSERT INTO school_memberships(user_id,school_id,role) VALUES($1,$2,'SCHOOL_ADMIN')", [user, school]);
      await client.query("INSERT INTO school_memberships(user_id,school_id,role) VALUES($1,$2,'TEACHER')", [teacher, school]);
      const year = (await client.query<{ id: string }>("INSERT INTO academic_years(school_id,name,starts_on,ends_on,is_active) VALUES($1,'2026','2020-01-01','2100-12-31',true) RETURNING id", [school])).rows[0].id;
      const semester = (await client.query<{ id: string }>("INSERT INTO semesters(school_id,academic_year_id,name,starts_on,ends_on,is_active) VALUES($1,$2,'Semester I','2020-01-01','2100-12-31',true) RETURNING id", [school, year])).rows[0].id;
      const students: Array<{ id: string; group: string; age: number }> = [];
      for (const age of [3, 4, 5]) {
        const group = (await client.query<{ id: string }>("INSERT INTO class_groups(school_id,name,age_min,age_max) VALUES($1,$2,$3,$4) RETURNING id", [school, `Kelompok ${age}`, age, age + 1])).rows[0].id;
        const period = (await client.query<{ id: string }>("INSERT INTO class_periods(school_id,class_group_id,academic_year_id) VALUES($1,$2,$3) RETURNING id", [school, group, year])).rows[0].id;
        if (age === 3) await client.query("INSERT INTO teacher_class_assignments(school_id,class_period_id,teacher_user_id) VALUES($1,$2,$3)", [school, period, teacher]);
        const student = (await client.query<{ id: string }>("INSERT INTO students(school_id,name) VALUES($1,$2) RETURNING id", [school, `Murid ${age}`])).rows[0].id;
        await client.query("INSERT INTO student_enrollments(school_id,student_id,academic_year_id,class_period_id,effective_start_on) VALUES($1,$2,$3,$4,CURRENT_DATE)", [school, student, year, period]);
        students.push({ id: student, group, age });
      }
      const role = (await client.query<{ current_user: string }>("SELECT current_user")).rows[0].current_user;
      if (role !== "ramu_app" && role !== "ramu_runtime") await client.query("SET LOCAL ROLE ramu_app");
      await client.query("SELECT set_config('app.school_id',$1,true)", [school]);
      const db = { transaction: async (fn: (client: any) => Promise<unknown>) => fn(client) };
      const auth = new AuthService({} as never);
      const audit = new AuditService({} as never);
      let pdfSnapshot: any;
      const pdf = { storePublishedReport: async (input: any) => { pdfSnapshot = input.snapshot; return "test/report.pdf"; }, deleteStoredObject: async () => undefined };
      const reports = new ReportsController(auth, db as never, audit, pdf as never);
      const workspace = new ReportWorkspaceController(auth, db as never, audit);
      const request = { auth: { schoolId: school, userId: user, role: "SCHOOL_ADMIN" } } as never;
      const created: Array<{ id: string; age: number; count: number }> = [];
      for (const student of students) {
        const report = await reports.draft(request, student.id, { semesterId: semester });
        expect(report.template_age_min).toBe(student.age);
        const data = await workspace.workspace(request, report.id);
        const count = data!.areas.flatMap((area: any) => area.subAreas.flatMap((sub: any) => sub.indicators)).length;
        expect(count).toBe(({ 3: 66, 4: 88, 5: 86 } as Record<number, number>)[student.age]);
        const incomplete = await getReportCompleteness(client, { id: report.id, studentId: student.id, semesterId: semester, schoolId: school });
        expect(incomplete.missingAssessments).toHaveLength(count);
        created.push({ id: report.id, age: student.age, count });
      }
      const first = (await workspace.workspace(request, created[0].id))!;
      const other = (await workspace.workspace(request, created[2].id))!;
      const teacherRequest = { auth: { schoolId: school, userId: teacher, role: "TEACHER" } } as never;
      expect((await workspace.workspace(teacherRequest, created[0].id))?.report.id).toBe(created[0].id);
      await expect(workspace.workspace(teacherRequest, created[2].id)).rejects.toThrow();
      const firstArea = first.areas[0];
      const firstIndicators = firstArea.subAreas.flatMap((sub: any) => sub.indicators);
      const otherIndicator = other.areas[0].subAreas[0].indicators[0].id;
      const scaleOptionId = first.scales[0].id;
      await expect(reports.saveAssessment(request, created[0].id, otherIndicator, { scaleOptionId })).rejects.toThrow("Indikator atau skala tidak valid");
      for (const indicator of firstIndicators) await reports.saveAssessment(request, created[0].id, indicator.id, { scaleOptionId });
      const narrative = await workspace.generateNarrative(request, created[0].id, firstArea.id);
      expect(narrative.content).toBeTruthy();
      const incompleteAfterSave = await getReportCompleteness(client, { id: created[0].id, studentId: students[0].id, semesterId: semester, schoolId: school });
      expect(incompleteAfterSave.missingAssessments).toHaveLength(66 - firstIndicators.length);
      expect(incompleteAfterSave.missingNarratives).toHaveLength(5);
      const progress = await reports.progress(request, semester);
      expect(progress.items).toHaveLength(3);
      expect(progress.items.find((item: any) => item.id === students[0].id)?.completion_percent).toBeGreaterThan(0);
      await client.query("UPDATE class_groups SET age_min=5,age_max=6 WHERE id=$1 AND school_id=$2", [students[0].group, school]);
      const reopened = await reports.draft(request, students[0].id, { semesterId: semester });
      expect(reopened.template_age_min).toBe(3);
      expect((await workspace.workspace(request, reopened.id))!.areas.flatMap((area: any) => area.subAreas.flatMap((sub: any) => sub.indicators))).toHaveLength(66);
      for (const [index, entry] of created.entries()) {
        const data = (await workspace.workspace(request, entry.id))!;
        await reports.saveAssessment(request, entry.id, data.areas[0].subAreas[0].indicators[0].id, { scaleOptionId });
        await client.query(`INSERT INTO student_assessments(school_id,student_id,semester_id,indicator_id,scale_option_id,assessed_by)
          SELECT $1,$2,$3,indicator.id,$4,$5 FROM indicators indicator
          JOIN sub_areas subarea ON subarea.id=indicator.sub_area_id AND subarea.school_id=$1
          JOIN development_areas area ON area.id=subarea.development_area_id AND area.school_id=$1
          JOIN assessment_frameworks framework ON framework.id=area.framework_id AND framework.school_id=$1
          WHERE indicator.school_id=$1 AND framework.name=$6
          ON CONFLICT(student_id,semester_id,indicator_id) DO NOTHING`,
          [school, students[index].id, semester, scaleOptionId, user, ({ 3: "DEFAULT_TK_REPORT_TEMPLATE_3_4_V1", 4: "DEFAULT_TK_REPORT_TEMPLATE", 5: "DEFAULT_TK_REPORT_TEMPLATE_5_6_V1" } as Record<number, string>)[entry.age]]);
        for (const area of data.areas) {
          await workspace.saveNarrative(request, entry.id, area.id, { content: "Narasi perkembangan." });
        }
        await client.query("INSERT INTO attendance_summaries(school_id,student_id,semester_id) VALUES($1,$2,$3)", [school, students[index].id, semester]);
        await workspace.submit(request, entry.id);
        await reports.move(request, entry.id, { action: "review" });
        await reports.move(request, entry.id, { action: "approve" });
        await reports.publish(request, entry.id);
        expect(pdfSnapshot.assessments).toHaveLength(entry.count);
        expect(pdfSnapshot.student.age_min).toBe(entry.age);
        expect((await client.query("SELECT snapshot FROM report_versions WHERE report_id=$1 AND school_id=$2", [entry.id, school])).rows[0].snapshot.assessments).toHaveLength(entry.count);
      }
      await client.query("SELECT set_config('app.school_id',$1,true)", [otherSchool]);
      expect(await workspace.workspace({ auth: { schoolId: otherSchool, userId: user, role: "SCHOOL_ADMIN" } } as never, created[0].id)).toBeNull();
    } finally {
      await client.query("ROLLBACK");
      client.release();
      await pool.end();
    }
  }, 120000);
});
