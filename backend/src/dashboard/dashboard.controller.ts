import { Controller, Get, Query, Req } from "@nestjs/common";
import { z } from "zod";
import { periodFilterSchema } from "../common/period-filter";
import type { FastifyRequest } from "fastify";
import { AuthService, type AuthContext } from "../auth/auth.service";
import { DatabaseService } from "../database/database.service";

type DashboardStat = {
  id: string;
  label: string;
  value: number;
  description: string;
  href: string;
};

type QueryClient = {
  query: <T>(query: string, values?: unknown[]) => Promise<{ rows: T[] }>;
};

@Controller("dashboard")
export class DashboardController {
  constructor(
    private readonly auth: AuthService,
    private readonly db: DatabaseService,
  ) {}

  @Get("onboarding")
  async onboarding(@Req() request: FastifyRequest) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN"]);
    return this.db.transaction(async (client) => {
      const result = await client.query<{
        school_profile: boolean; academic_year: boolean; active_semester: boolean;
        class_group: boolean; teacher_assignment: boolean; placed_student: boolean;
      }>(
        `SELECT
          EXISTS(SELECT 1 FROM schools s WHERE s.id=$1 AND btrim(s.name)<>'' AND COALESCE(btrim(s.address),'')<>'') AS school_profile,
          EXISTS(SELECT 1 FROM academic_years y WHERE y.school_id=$1 AND y.is_active) AS academic_year,
          EXISTS(SELECT 1 FROM semesters s JOIN academic_years y ON y.id=s.academic_year_id AND y.school_id=s.school_id WHERE s.school_id=$1 AND y.is_active AND s.is_active) AS active_semester,
          EXISTS(SELECT 1 FROM class_groups g WHERE g.school_id=$1 AND g.is_active) AS class_group,
          EXISTS(SELECT 1 FROM teacher_class_assignments a JOIN class_periods p ON p.id=a.class_period_id AND p.school_id=a.school_id JOIN academic_years y ON y.id=p.academic_year_id AND y.school_id=p.school_id JOIN school_memberships m ON m.user_id=a.teacher_user_id AND m.school_id=a.school_id JOIN users u ON u.id=m.user_id AND u.is_active WHERE a.school_id=$1 AND a.ended_at IS NULL AND y.is_active AND m.is_active AND m.role='TEACHER') AS teacher_assignment,
          EXISTS(SELECT 1 FROM student_enrollments e JOIN students s ON s.id=e.student_id AND s.school_id=e.school_id JOIN academic_years y ON y.id=e.academic_year_id AND y.school_id=e.school_id WHERE e.school_id=$1 AND y.is_active AND s.lifecycle_status='ACTIVE' AND e.effective_start_on<=CURRENT_DATE AND (e.effective_end_on IS NULL OR e.effective_end_on>CURRENT_DATE)) AS placed_student`,
        [actor.schoolId],
      );
      const row = result.rows[0];
      return {
        schoolProfile: row.school_profile,
        academicYear: row.academic_year,
        activeSemester: row.active_semester,
        classGroup: row.class_group,
        teacherAssignment: row.teacher_assignment,
        placedStudent: row.placed_student,
      };
    }, actor.schoolId);
  }

  @Get("analytics")
  async analytics(@Req() request: FastifyRequest) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "PRINCIPAL"]);
    return this.db.transaction(async (client) => {
      const semester = (await client.query<{ id: string; semester_name: string; year_name: string }>(
        `SELECT s.id,s.name AS semester_name,y.name AS year_name FROM semesters s
         JOIN academic_years y ON y.id=s.academic_year_id AND y.school_id=s.school_id
         WHERE s.school_id=$1 AND s.is_active AND y.is_active LIMIT 1`, [actor.schoolId],
      )).rows[0];
      if (!semester) return { semester: null, classes: [], areas: [] };
      const classes = await client.query(
        `SELECT g.id,g.name,count(DISTINCT s.id)::int AS students,
          count(DISTINCT s.id) FILTER (WHERE r.id IS NULL)::int AS not_created,
          count(DISTINCT r.id) FILTER (WHERE r.status IN ('DRAFT','REVISION_REQUIRED'))::int AS draft,
          count(DISTINCT r.id) FILTER (WHERE r.status IN ('SUBMITTED','IN_REVIEW'))::int AS review,
          count(DISTINCT r.id) FILTER (WHERE r.status='APPROVED')::int AS approved,
          count(DISTINCT r.id) FILTER (WHERE r.status='PUBLISHED')::int AS published
         FROM class_periods p JOIN class_groups g ON g.id=p.class_group_id AND g.school_id=p.school_id
         JOIN semesters sem ON sem.academic_year_id=p.academic_year_id AND sem.school_id=p.school_id AND sem.id=$2
         LEFT JOIN student_enrollments e ON e.class_period_id=p.id AND e.school_id=p.school_id AND e.effective_start_on<=CURRENT_DATE AND (e.effective_end_on IS NULL OR e.effective_end_on>CURRENT_DATE)
         LEFT JOIN students s ON s.id=e.student_id AND s.school_id=e.school_id AND s.lifecycle_status='ACTIVE'
         LEFT JOIN reports r ON r.student_id=s.id AND r.school_id=s.school_id AND r.semester_id=sem.id
         WHERE p.school_id=$1 AND g.is_active GROUP BY g.id,g.name ORDER BY g.name`,
        [actor.schoolId, semester.id],
      );
      const areas = await client.query(
        `SELECT a.name, option.code, count(*)::int AS total
         FROM student_assessments assessment
         JOIN students student ON student.id=assessment.student_id AND student.school_id=assessment.school_id AND student.lifecycle_status='ACTIVE'
         JOIN indicators indicator ON indicator.id=assessment.indicator_id AND indicator.school_id=assessment.school_id
         JOIN sub_areas subarea ON subarea.id=indicator.sub_area_id AND subarea.school_id=assessment.school_id
         JOIN development_areas a ON a.id=subarea.development_area_id AND a.school_id=assessment.school_id
         JOIN assessment_frameworks framework ON framework.id=a.framework_id AND framework.school_id=assessment.school_id
         LEFT JOIN reports report ON report.student_id=assessment.student_id AND report.semester_id=assessment.semester_id AND report.school_id=assessment.school_id
         JOIN assessment_scale_options option ON option.id=assessment.scale_option_id AND option.school_id=assessment.school_id
         WHERE assessment.school_id=$1 AND assessment.semester_id=$2 AND framework.name=CASE report.template_age_min WHEN 3 THEN 'DEFAULT_TK_REPORT_TEMPLATE_3_4_V1' WHEN 5 THEN 'DEFAULT_TK_REPORT_TEMPLATE_5_6_V1' ELSE 'DEFAULT_TK_REPORT_TEMPLATE' END
         GROUP BY a.name,a.position,option.code,option.position ORDER BY a.position,option.position`,
        [actor.schoolId, semester.id],
      );
      return { semester: { name: semester.semester_name, year: semester.year_name }, classes: classes.rows, areas: areas.rows };
    }, actor.schoolId);
  }

  @Get("activity")
  async activity(@Req() request: FastifyRequest, @Query("page") page = "1", @Query("month") month?: string, @Query("year") year?: string, @Query("search") search?: string) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "PRINCIPAL"]);
    const safePage = z.coerce.number().int().min(1).max(100000).parse(page);
    const period = periodFilterSchema.parse({ month, year });
    const term = z.string().trim().max(100).optional().parse(search);
    const limit = 10;
    return this.db.transaction(async (client) => {
      const source = `FROM (
        SELECT log.id,log.action,log.created_at,actor.name AS actor_name,student.name AS student_name,NULL::text AS reason
        FROM audit_logs log LEFT JOIN users actor ON actor.id=log.actor_user_id
        LEFT JOIN report_versions version ON log.action='report.published' AND version.id=log.entity_id AND version.school_id=log.school_id
        LEFT JOIN reports report ON report.id=version.report_id AND report.school_id=version.school_id
        LEFT JOIN student_report_books book ON log.action='report_book.token_changed' AND book.id=log.entity_id AND book.school_id=log.school_id
        LEFT JOIN students student ON student.school_id=log.school_id AND student.id=CASE WHEN log.action='student.created' THEN log.entity_id ELSE COALESCE(report.student_id,book.student_id) END
        WHERE log.school_id=$1 AND log.action IN ('student.created','teacher_class_assignment.created','teacher_class_assignment.ended','report.published','report_book.token_changed')
        UNION ALL
        SELECT event.id,event.action,event.created_at,actor.name,student.name,event.reason
        FROM student_lifecycle_events event
        JOIN students student ON student.id=event.student_id AND student.school_id=event.school_id
        JOIN lifecycle_operations operation ON operation.id=event.operation_id AND operation.school_id=event.school_id
        LEFT JOIN users actor ON actor.id=operation.actor_user_id
        WHERE event.school_id=$1
      ) activity WHERE ($3::int IS NULL OR (
          created_at >= make_timestamptz($3,COALESCE($2,1),1,0,0,0,current_setting('TimeZone'))
          AND created_at < (make_date($3,COALESCE($2,1),1) + CASE WHEN $2::int IS NULL THEN interval '1 year' ELSE interval '1 month' END) AT TIME ZONE current_setting('TimeZone')
        )) AND ($2::int IS NULL OR $3::int IS NOT NULL OR EXTRACT(MONTH FROM created_at AT TIME ZONE current_setting('TimeZone'))=$2)
        AND ($4::text IS NULL OR strpos(lower(concat_ws(' ', actor_name, student_name, reason, action,
          CASE action
            WHEN 'student.created' THEN 'Murid ditambahkan'
            WHEN 'teacher_class_assignment.created' THEN 'Guru ditugaskan ke kelas kelompok'
            WHEN 'teacher_class_assignment.ended' THEN 'Penugasan guru diakhiri'
            WHEN 'report.published' THEN 'Raport diterbitkan'
            WHEN 'report_book.token_changed' THEN 'Token buku raport dibuat atau diperbarui'
            WHEN 'GRADUATED' THEN 'Murid dinyatakan lulus'
            WHEN 'GRADUATION_REVERSED' THEN 'Kelulusan dibatalkan'
            WHEN 'TRANSFERRED' THEN 'Murid dipindahkan'
            WHEN 'TRANSFER' THEN 'Murid dipindahkan'
            ELSE 'Perubahan administrasi murid' END,
          to_char(created_at AT TIME ZONE current_setting('TimeZone'), 'YYYY-MM-DD DD/MM/YYYY DD-MM-YYYY'),
          extract(day FROM created_at AT TIME ZONE current_setting('TimeZone'))::int || ' ' ||
            (ARRAY['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'])[extract(month FROM created_at AT TIME ZONE current_setting('TimeZone'))::int] || ' ' ||
            extract(year FROM created_at AT TIME ZONE current_setting('TimeZone'))::int,
          extract(day FROM created_at AT TIME ZONE current_setting('TimeZone'))::int || ' ' ||
            (ARRAY['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'])[extract(month FROM created_at AT TIME ZONE current_setting('TimeZone'))::int] || ' ' ||
            extract(year FROM created_at AT TIME ZONE current_setting('TimeZone'))::int,
          to_char(created_at AT TIME ZONE current_setting('TimeZone'), 'HH24.MI')
        )), lower($4)) > 0)`;
      const values = [actor.schoolId, period.month ?? null, period.year ?? null, term || null];
      const [items,total] = await Promise.all([
        client.query(`SELECT id,action,created_at,actor_name,student_name,reason ${source} ORDER BY created_at DESC,id DESC LIMIT $5 OFFSET $6`, [...values,limit,(safePage-1)*limit]),
        client.query<{ count: number }>(`SELECT count(*)::int AS count ${source}`, values),
      ]);
      return { items: items.rows, total: total.rows[0]?.count ?? 0, page: safePage, limit };
    }, actor.schoolId);
  }

  @Get("summary")
  async summary(@Req() request: FastifyRequest) {
    const actor = this.auth.require(request, [
      "SCHOOL_ADMIN",
      "TEACHER",
      "PRINCIPAL",
    ]);
    return this.db.transaction(async (client) => {
      const context = (
        await client.query<{
          school_name: string;
          academic_year_name: string | null;
          semester_name: string | null;
        }>(
          `SELECT school.name AS school_name,year.name AS academic_year_name,semester.name AS semester_name
					FROM schools school
					LEFT JOIN academic_years year ON year.school_id=school.id AND year.is_active
					LEFT JOIN LATERAL (
						SELECT name FROM semesters
						WHERE academic_year_id=year.id AND is_active
						LIMIT 1
					) semester ON true
					WHERE school.id=$1`,
          [actor.schoolId],
        )
      ).rows[0];

      const stats = await this.statsForRole(client, actor);
      return {
        role: actor.role,
        schoolName: context?.school_name ?? "Sekolah",
        academicYearName: context?.academic_year_name,
        semesterName: context?.semester_name,
        stats,
      };
    }, actor.schoolId);
  }

  private async statsForRole(
    client: QueryClient,
    actor: AuthContext,
  ): Promise<DashboardStat[]> {
    if (actor.role === "TEACHER") return this.teacherStats(client, actor);
    if (actor.role === "PRINCIPAL") return this.principalStats(client, actor);
    return this.adminStats(client, actor);
  }

  private async teacherStats(
    client: QueryClient,
    actor: AuthContext,
  ): Promise<DashboardStat[]> {
    const row = (
      await client.query<{
        active_students: number;
        reports_not_created: number;
        reports_created: number;
        revisions: number;
      }>(
        `WITH active_semester AS (
					SELECT semester.id
					FROM semesters semester
					JOIN academic_years year ON year.id=semester.academic_year_id AND year.school_id=semester.school_id
					WHERE year.school_id=$1 AND year.is_active AND semester.is_active
					LIMIT 1
				), students_in_scope AS (
					SELECT DISTINCT enrollment.student_id
					FROM student_enrollments enrollment
					JOIN students student ON student.id=enrollment.student_id AND student.school_id=enrollment.school_id
					JOIN academic_years year ON year.id=enrollment.academic_year_id AND year.school_id=enrollment.school_id AND year.is_active
					JOIN teacher_class_assignments assignment ON assignment.class_period_id=enrollment.class_period_id AND assignment.school_id=enrollment.school_id AND assignment.ended_at IS NULL
					WHERE enrollment.school_id=$1 AND assignment.teacher_user_id=$2 AND student.lifecycle_status='ACTIVE'
						AND enrollment.effective_start_on<=CURRENT_DATE AND (enrollment.effective_end_on IS NULL OR enrollment.effective_end_on>CURRENT_DATE)
				)
				SELECT count(DISTINCT scope.student_id)::int AS active_students,
					count(DISTINCT scope.student_id) FILTER (WHERE report.id IS NULL)::int AS reports_not_created,
					count(DISTINCT report.id)::int AS reports_created,
					count(DISTINCT report.id) FILTER (WHERE report.status='REVISION_REQUIRED')::int AS revisions
				FROM students_in_scope scope
				LEFT JOIN reports report ON report.student_id=scope.student_id AND report.school_id=$1
					AND report.semester_id=(SELECT id FROM active_semester)`,
        [actor.schoolId, actor.userId],
      )
    ).rows[0];

    return [
      {
        id: "students",
        label: "Murid aktif",
        value: Number(row?.active_students ?? 0),
        description: "Pada kelas penugasan Anda",
        href: "/app/academic/students",
      },
      {
        id: "missing-reports",
        label: "Raport belum dibuat",
        value: Number(row?.reports_not_created ?? 0),
        description: "Untuk semester aktif",
        href: "/app/reports/progress",
      },
      {
        id: "reports",
        label: "Raport sudah dibuat",
        value: Number(row?.reports_created ?? 0),
        description: "Untuk semester aktif",
        href: "/app/reports/progress",
      },
      {
        id: "revisions",
        label: "Perlu revisi",
        value: Number(row?.revisions ?? 0),
        description: "Raport yang dikembalikan",
        href: "/app/reports/progress",
      },
    ];
  }

  private async principalStats(
    client: QueryClient,
    actor: AuthContext,
  ): Promise<DashboardStat[]> {
    const row = (
      await client.query<{
        reports_to_review: number;
        transfer_requests: number;
        graduation_requests: number;
      }>(
        `SELECT
					(SELECT count(*)::int FROM reports WHERE school_id=$1 AND status IN ('SUBMITTED','IN_REVIEW')) AS reports_to_review,
					(SELECT count(*)::int FROM lifecycle_requests WHERE school_id=$1 AND status='PENDING' AND request_type IN ('TRANSFER','CONTINUATION')) AS transfer_requests,
					(SELECT count(*)::int FROM lifecycle_requests WHERE school_id=$1 AND status='PENDING' AND request_type='GRADUATION') AS graduation_requests`,
        [actor.schoolId],
      )
    ).rows[0];

    return [
      {
        id: "reports-to-review",
        label: "Raport perlu ditinjau",
        value: Number(row?.reports_to_review ?? 0),
        description: "Menunggu keputusan Anda",
        href: "/app/reports/review",
      },
      {
        id: "transfer-requests",
        label: "Pengajuan perpindahan",
        value: Number(row?.transfer_requests ?? 0),
        description: "Menunggu persetujuan",
        href: "/app/academic/lifecycle",
      },
      {
        id: "graduation-requests",
        label: "Pengajuan kelulusan",
        value: Number(row?.graduation_requests ?? 0),
        description: "Menunggu persetujuan",
        href: "/app/academic/lifecycle",
      },
    ];
  }

  private async adminStats(
    client: QueryClient,
    actor: AuthContext,
  ): Promise<DashboardStat[]> {
    const row = (
      await client.query<{
        active_students: number;
        active_reports: number;
        active_classes: number;
      }>(
        `SELECT
					(SELECT count(*)::int FROM students WHERE school_id=$1 AND lifecycle_status='ACTIVE') AS active_students,
					(SELECT count(*)::int FROM reports report JOIN semesters semester ON semester.id=report.semester_id JOIN academic_years year ON year.id=semester.academic_year_id WHERE report.school_id=$1 AND year.is_active AND report.status<>'PUBLISHED') AS active_reports,
					(SELECT count(DISTINCT period.class_group_id)::int FROM class_periods period JOIN class_groups grouping ON grouping.id=period.class_group_id AND grouping.school_id=period.school_id JOIN academic_years year ON year.id=period.academic_year_id AND year.school_id=period.school_id WHERE period.school_id=$1 AND year.is_active AND grouping.is_active) AS active_classes`,
        [actor.schoolId],
      )
    ).rows[0];

    return [
      {
        id: "students",
        label: "Murid aktif",
        value: Number(row?.active_students ?? 0),
        description: "Belum masuk Arsip",
        href: "/app/academic/students",
      },
      {
        id: "active-reports",
        label: "Raport berjalan",
        value: Number(row?.active_reports ?? 0),
        description: "Belum diterbitkan",
        href: "/app/reports/progress",
      },
      {
        id: "active-classes",
        label: "Kelas aktif",
        value: Number(row?.active_classes ?? 0),
        description: "Pada tahun ajaran aktif",
        href: "/app/academic",
      },
    ];
  }
}
