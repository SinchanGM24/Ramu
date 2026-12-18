import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { AuditService } from "../src/audit/audit.service";
import { ReportsController } from "../src/reports/reports.controller";
import { ReportWorkspaceController } from "../src/reports/report-workspace.controller";
import { getReportCompleteness } from "../src/reports/report-completeness";
import { AcademicController } from "../src/academic/academic.controller";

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
      const academic = new AcademicController(auth, db as never, audit);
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
      const nextYear = (await client.query<{ id: string }>("INSERT INTO academic_years(school_id,name,starts_on,ends_on) VALUES($1,'2095','2095-01-01','2095-12-31') RETURNING id", [school])).rows[0].id;
      await expect(academic.createClassPeriod(request, { name: "Kelompok 3", academicYearId: nextYear, ageMin: 5, ageMax: 6 })).rejects.toThrow("kategori usia berbeda");
      expect((await client.query("SELECT age_min,age_max FROM class_groups WHERE id=$1", [students[0].group])).rows[0]).toEqual({ age_min: 3, age_max: 4 });
      await expect(academic.createClassPeriod(request, { name: "Kelompok 3", academicYearId: nextYear, ageMin: 3, ageMax: 4 })).resolves.toMatchObject({ class_group_id: students[0].group });
      await expect(academic.updateClassGroup(request, students[0].group, { ageMin: 5, ageMax: 6 })).rejects.toThrow("Kategori usia tidak dapat diubah");
      const teacherRequest = { auth: { schoolId: school, userId: teacher, role: "TEACHER" } } as never;
      expect((await workspace.workspace(teacherRequest, created[0].id))?.report.id).toBe(created[0].id);
      await expect(workspace.workspace(teacherRequest, created[2].id)).rejects.toThrow();
      const firstArea = first.areas[0];
      const firstIndicators = firstArea.subAreas.flatMap((sub: any) => sub.indicators);
      const otherIndicator = other.areas[0].subAreas[0].indicators[0].id;
      const scaleOptionId = first.scales[0].id;
      await expect(reports.saveAssessment(request, created[0].id, otherIndicator, { scaleOptionId })).rejects.toThrow("Indikator atau skala tidak valid");
      const firstBatch = firstIndicators.map((indicator: any) => ({ indicatorId: indicator.id, scaleOptionId, expectedScaleOptionId: null }));
      await workspace.saveAreaAssessments(teacherRequest, created[0].id, firstArea.id, { assessments: firstBatch });
      await expect(workspace.saveAreaAssessments(teacherRequest, created[0].id, firstArea.id, { assessments: firstBatch })).rejects.toThrow("Penilaian aspek berubah di perangkat lain");
      // A school may already have the older age template without curated metadata.
      await client.query(`DELETE FROM indicator_narrative_metadata WHERE school_id=$1 AND indicator_id IN (
        SELECT i.id FROM indicators i JOIN sub_areas s ON s.id=i.sub_area_id
        JOIN development_areas a ON a.id=s.development_area_id JOIN assessment_frameworks f ON f.id=a.framework_id
        WHERE f.school_id=$1 AND f.name='DEFAULT_TK_REPORT_TEMPLATE_3_4_V1')`, [school]);
      const narrative = await workspace.generateNarrative(request, created[0].id, firstArea.id);
      expect(narrative.content).toBeTruthy();
      expect(narrative.generation.warnings.some((warning: string) => warning.includes("metadata narasi"))).toBe(false);
      expect((await client.query(`SELECT count(*)::int AS count FROM indicator_narrative_metadata m JOIN indicators i ON i.id=m.indicator_id JOIN sub_areas s ON s.id=i.sub_area_id JOIN development_areas a ON a.id=s.development_area_id JOIN assessment_frameworks f ON f.id=a.framework_id WHERE m.school_id=$1 AND f.name='DEFAULT_TK_REPORT_TEMPLATE_3_4_V1'`, [school])).rows[0].count).toBe(66);
      await client.query("UPDATE report_narrative_generations SET engine_version='1.5.4' WHERE report_id=$1 AND development_area_id=$2", [created[0].id, firstArea.id]);
      expect((await workspace.workspace(request, created[0].id))!.areas[0].narrativeStale).toBe(true);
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
        for (const area of data.areas) {
          await workspace.saveAreaAssessments(request, entry.id, area.id, { assessments: area.subAreas.flatMap((sub: any) => sub.indicators.map((indicator: any) => ({ indicatorId: indicator.id, scaleOptionId, expectedScaleOptionId: indicator.scaleOptionId ?? null }))) });
          if (entry.age === 4) await workspace.saveNarrative(request, entry.id, area.id, { content: "Narasi perkembangan." });
          else {
            const generated = await workspace.generateNarrative(request, entry.id, area.id);
            expect(generated.content).toContain(`Ananda Murid`);
            expect(generated.generation.warnings.some((warning: string) => warning.includes("metadata narasi"))).toBe(false);
          }
        }
        // Extra assessments from another age must never affect this report's review.
        const otherTemplate = ({ 3: "DEFAULT_TK_REPORT_TEMPLATE", 4: "DEFAULT_TK_REPORT_TEMPLATE_5_6_V1", 5: "DEFAULT_TK_REPORT_TEMPLATE_3_4_V1" } as Record<number, string>)[entry.age];
        await client.query(`INSERT INTO student_assessments(school_id,student_id,semester_id,indicator_id,scale_option_id,assessed_by)
          SELECT $1,$2,$3,indicator.id,$4,$5 FROM indicators indicator
          JOIN sub_areas subarea ON subarea.id=indicator.sub_area_id AND subarea.school_id=$1
          JOIN development_areas area ON area.id=subarea.development_area_id AND area.school_id=$1
          JOIN assessment_frameworks framework ON framework.id=area.framework_id AND framework.school_id=$1
          WHERE indicator.school_id=$1 AND framework.name=$6 LIMIT 1
          ON CONFLICT(student_id,semester_id,indicator_id) DO NOTHING`,
          [school, students[index].id, semester, scaleOptionId, user, otherTemplate]);
        await client.query("INSERT INTO attendance_summaries(school_id,student_id,semester_id) VALUES($1,$2,$3)", [school, students[index].id, semester]);
        await workspace.submit(request, entry.id);
        const preview = await reports.editor(request, entry.id);
        expect(preview!.report.age_min).toBe(entry.age);
        expect(preview!.assessments).toHaveLength(entry.count);
        const summary = await reports.reviewSummary(request, entry.id);
        expect(summary.areas).toHaveLength(data.areas.length);
        for (const [areaIndex, area] of data.areas.entries()) {
          const count = area.subAreas.flatMap((sub: any) => sub.indicators).length;
          const reviewed = summary.areas[areaIndex];
          expect(reviewed.name).toBe(area.name);
          expect(reviewed.unfilled).toBe(0);
          expect(reviewed.bb + reviewed.mb + reviewed.bsh + reviewed.bsb).toBe(count);
          expect(reviewed[data.scales[0].code.toLowerCase()]).toBe(count);
        }
        await reports.move(request, entry.id, { action: "review" });
        expect((await reports.reviewSummary(request, entry.id)).areas).toEqual(summary.areas);
        await reports.move(request, entry.id, { action: "approve" });
        await reports.publish(request, entry.id);
        expect(pdfSnapshot.assessments).toHaveLength(entry.count);
        expect(pdfSnapshot.student.age_min).toBe(entry.age);
        expect((await client.query("SELECT snapshot FROM report_versions WHERE report_id=$1 AND school_id=$2", [entry.id, school])).rows[0].snapshot.assessments).toHaveLength(entry.count);
      }
      // A mistakenly created 4–5 draft can be reset after transfer to a 5–6 group.
      const extraStudent = (await client.query<{ id: string }>("INSERT INTO students(school_id,name) VALUES($1,'Murid Pindah') RETURNING id", [school])).rows[0].id;
      const periods = await client.query<{ id: string; class_group_id: string }>("SELECT id,class_group_id FROM class_periods WHERE school_id=$1 AND academic_year_id=$2 AND class_group_id=ANY($3::uuid[])", [school, year, [students[1].group, students[2].group]]);
      const fromPeriod = periods.rows.find((period) => period.class_group_id === students[1].group)!.id;
      const toPeriod = periods.rows.find((period) => period.class_group_id === students[2].group)!.id;
      await client.query("INSERT INTO teacher_class_assignments(school_id,class_period_id,teacher_user_id) VALUES($1,$2,$3)", [school, toPeriod, teacher]);
      const oldEnrollment = (await client.query<{ id: string }>("INSERT INTO student_enrollments(school_id,student_id,academic_year_id,class_period_id,effective_start_on) VALUES($1,$2,$3,$4,CURRENT_DATE-1) RETURNING id", [school, extraStudent, year, fromPeriod])).rows[0].id;
      const mistaken = await reports.draft(request, extraStudent, { semesterId: semester });
      const oldWorkspace = (await workspace.workspace(request, mistaken.id))!;
      const oldIndicator = oldWorkspace.areas[0].subAreas[0].indicators[0].id;
      await reports.saveAssessment(request, mistaken.id, oldIndicator, { scaleOptionId });
      await workspace.saveNarrative(request, mistaken.id, oldWorkspace.areas[0].id, { content: "Narasi lama" });
      await client.query("UPDATE reports SET status='IN_REVIEW',submitted_at=now() WHERE id=$1 AND school_id=$2", [mistaken.id, school]);
      await reports.move(request, mistaken.id, { action: "revision", note: "Indikator perlu disesuaikan" });
      await client.query("INSERT INTO student_assessments(school_id,student_id,semester_id,indicator_id,scale_option_id,assessed_by) VALUES($1,$2,$3,$4,$5,$6)", [school, extraStudent, semester, otherIndicator, scaleOptionId, user]);
      await client.query("INSERT INTO attendance_summaries(school_id,student_id,semester_id,sick_days) VALUES($1,$2,$3,2)", [school, extraStudent, semester]);
      await client.query("INSERT INTO growth_records(school_id,student_id,semester_id,weight_kg) VALUES($1,$2,$3,15)", [school, extraStudent, semester]);
      await client.query("UPDATE student_enrollments SET effective_end_on=CURRENT_DATE,status='TRANSFERRED' WHERE id=$1", [oldEnrollment]);
      await client.query("INSERT INTO student_enrollments(school_id,student_id,academic_year_id,class_period_id,effective_start_on) VALUES($1,$2,$3,$4,CURRENT_DATE)", [school, extraStudent, year, toPeriod]);
      const beforeReset = await reports.progress(request, semester);
      expect(beforeReset.items.find((item: any) => item.id === extraStudent)).toMatchObject({ status: "REVISION_REQUIRED", template_age_min: 4, current_age_min: 5, current_age_max: 6 });
      await workspace.resetTemplate(teacherRequest, mistaken.id, { confirmed: true, expectedTemplateAge: 4, expectedCurrentAge: 5 });
      const newWorkspace = (await workspace.workspace(teacherRequest, mistaken.id))!;
      expect(newWorkspace.report.template_age_min).toBe(5);
      expect(newWorkspace.report.status).toBe("REVISION_REQUIRED");
      expect(newWorkspace.areas.flatMap((area: any) => area.subAreas.flatMap((sub: any) => sub.indicators))).toHaveLength(86);
      expect((await client.query("SELECT count(*)::int AS count FROM student_assessments WHERE school_id=$1 AND student_id=$2 AND semester_id=$3", [school, extraStudent, semester])).rows[0].count).toBe(0);
      expect((await client.query("SELECT count(*)::int AS count FROM report_narratives WHERE school_id=$1 AND report_id=$2", [school, mistaken.id])).rows[0].count).toBe(0);
      expect((await client.query("SELECT sick_days FROM attendance_summaries WHERE school_id=$1 AND student_id=$2 AND semester_id=$3", [school, extraStudent, semester])).rows[0].sick_days).toBe(2);
      expect((await client.query("SELECT weight_kg::numeric AS weight FROM growth_records WHERE school_id=$1 AND student_id=$2 AND semester_id=$3", [school, extraStudent, semester])).rows[0].weight).toBe("15.00");
      await expect(workspace.resetTemplate(request, created[1].id, { confirmed: true, expectedTemplateAge: 4, expectedCurrentAge: 5 })).rejects.toThrow("Hanya draf");
      await client.query("SELECT set_config('app.school_id',$1,true)", [otherSchool]);
      expect(await workspace.workspace({ auth: { schoolId: otherSchool, userId: user, role: "SCHOOL_ADMIN" } } as never, created[0].id)).toBeNull();
      await expect(workspace.saveAreaAssessments({ auth: { schoolId: otherSchool, userId: user, role: "SCHOOL_ADMIN" } } as never, created[0].id, firstArea.id, { assessments: firstBatch })).rejects.toThrow("Raport tidak ditemukan");
      await expect(reports.reviewSummary({ auth: { schoolId: otherSchool, userId: user, role: "SCHOOL_ADMIN" } } as never, created[0].id)).rejects.toThrow("Raport untuk ditinjau tidak ditemukan.");
    } finally {
      await client.query("ROLLBACK");
      client.release();
      await pool.end();
    }
  }, 120000);
});
