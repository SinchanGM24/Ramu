import { Controller, Get, NotFoundException, Param, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { AuthService } from "../auth/auth.service";
import { DatabaseService } from "../database/database.service";
import { assertReportAccess } from "./report-authorization";

const filters = z.object({
  search: z.string().trim().max(100).optional(),
  yearId: z.string().guid().optional(),
  semesterId: z.string().guid().optional(),
  classGroupId: z.string().guid().optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});

@Controller("report-responses")
export class ReportResponsesController {
  constructor(private readonly auth: AuthService, private readonly db: DatabaseService) {}

  @Get("options")
  async options(@Req() request: FastifyRequest) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "PRINCIPAL", "TEACHER"]);
    return this.db.transaction(async (client) => {
      const years = await client.query("SELECT id,name FROM academic_years WHERE school_id=$1 ORDER BY starts_on DESC", [actor.schoolId]);
      const semesters = await client.query("SELECT id,name,academic_year_id FROM semesters WHERE school_id=$1 ORDER BY starts_on", [actor.schoolId]);
      const classes = await client.query("SELECT id,name FROM class_groups WHERE school_id=$1 ORDER BY name", [actor.schoolId]);
      return { years: years.rows, semesters: semesters.rows, classes: classes.rows };
    }, actor.schoolId);
  }

  @Get()
  async list(@Req() request: FastifyRequest, @Query() query: unknown) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "PRINCIPAL", "TEACHER"]);
    const input = filters.parse(query);
    const values = [actor.schoolId, actor.role === "TEACHER" ? actor.userId : null,
      input.search ?? "", input.yearId ?? null, input.semesterId ?? null, input.classGroupId ?? null];
    return this.db.transaction(async (client) => {
      const from = `FROM parent_report_responses response
        JOIN reports report ON report.id=response.report_id AND report.school_id=response.school_id
        JOIN students student ON student.id=report.student_id AND student.school_id=report.school_id
        JOIN semesters semester ON semester.id=report.semester_id AND semester.school_id=report.school_id
        JOIN academic_years year ON year.id=semester.academic_year_id AND year.school_id=report.school_id
        LEFT JOIN student_enrollments enrollment ON enrollment.id=report.student_enrollment_id AND enrollment.school_id=report.school_id
        LEFT JOIN class_periods period ON period.id=enrollment.class_period_id AND period.school_id=report.school_id
        LEFT JOIN class_groups grouping ON grouping.id=period.class_group_id AND grouping.school_id=report.school_id
        LEFT JOIN LATERAL (SELECT current_enrollment.class_period_id FROM student_enrollments current_enrollment
          WHERE current_enrollment.student_id=report.student_id AND current_enrollment.school_id=report.school_id
          AND current_enrollment.academic_year_id=semester.academic_year_id
          AND current_enrollment.effective_start_on<=CURRENT_DATE
          AND (current_enrollment.effective_end_on IS NULL OR current_enrollment.effective_end_on>CURRENT_DATE)
          ORDER BY current_enrollment.effective_start_on DESC LIMIT 1) current_enrollment
          ON report.status IN ('DRAFT','REVISION_REQUIRED')
        WHERE response.school_id=$1 AND ($2::uuid IS NULL OR EXISTS (
          SELECT 1 FROM teacher_class_assignments assignment
          WHERE assignment.school_id=report.school_id AND assignment.teacher_user_id=$2
          AND assignment.ended_at IS NULL AND assignment.class_period_id=COALESCE(current_enrollment.class_period_id,enrollment.class_period_id)))
        AND ($3='' OR student.name ILIKE '%' || $3 || '%')
        AND ($4::uuid IS NULL OR year.id=$4) AND ($5::uuid IS NULL OR semester.id=$5)
        AND ($6::uuid IS NULL OR grouping.id=$6)`;
      const count = await client.query<{ total: number }>(`SELECT count(*)::int AS total ${from}`, values);
      const rows = await client.query(`SELECT report.id AS report_id,student.name AS student_name,
        grouping.name AS class_name,year.name AS academic_year,semester.name AS semester,
        response.content,response.updated_at ${from} ORDER BY response.updated_at DESC,report.id
        LIMIT 20 OFFSET $7`, [...values, (input.page - 1) * 20]);
      return { items: rows.rows, total: count.rows[0].total };
    }, actor.schoolId);
  }

  @Get(":reportId")
  async detail(@Req() request: FastifyRequest, @Param("reportId") id: string) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "PRINCIPAL", "TEACHER"]);
    return this.db.transaction(async (client) => {
      await assertReportAccess(client, actor, id);
      const result = await client.query(`SELECT response.content,response.updated_at
        FROM reports report LEFT JOIN parent_report_responses response
          ON response.report_id=report.id AND response.school_id=report.school_id
        WHERE report.id=$1 AND report.school_id=$2`, [id, actor.schoolId]);
      if (!result.rowCount) throw new NotFoundException("Raport tidak ditemukan.");
      return result.rows[0];
    }, actor.schoolId);
  }
}
