import {
  BadRequestException,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  Body,
} from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { ensureAgeTemplate, templateNameForAge } from "../assessment/age-template";
import { seedAgeNarrativeMetadata } from "../assessment/seed-age-narrative-metadata";
import { AuditService } from "../audit/audit.service";
import { AuthService } from "../auth/auth.service";
import { DatabaseService } from "../database/database.service";
import { assertReportAccess } from "./report-authorization";
import {
  completenessError,
  getReportCompleteness,
} from "./report-completeness";
import {
  buildNarrativeDraft,
  SMART_NARRATIVE_ENGINE_VERSION,
} from "./narrative-generator";

const narrativeSchema = z.object({ content: z.string().max(5000) });
const areaAssessmentsSchema = z.object({
  assessments: z.array(z.object({ indicatorId: z.string().guid(), scaleOptionId: z.string().guid(), expectedScaleOptionId: z.string().guid().nullable() })).min(1).max(200),
}).refine((input) => new Set(input.assessments.map((item) => item.indicatorId)).size === input.assessments.length, "Indikator tidak boleh berulang.");
const resetTemplateSchema = z.object({
  confirmed: z.literal(true),
  expectedCurrentAge: z.number().int().min(3).max(5),
  expectedTemplateAge: z.number().int().min(3).max(5),
});
const narrativeEngineVersion = (age: number) =>
  age === 3 || age === 5
    ? `${SMART_NARRATIVE_ENGINE_VERSION}-usia-v2`
    : SMART_NARRATIVE_ENGINE_VERSION;

@Controller("reports")
export class ReportWorkspaceController {
  constructor(
    private readonly auth: AuthService,
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  @Put(":id/workspace/areas/:areaId/assessments")
  async saveAreaAssessments(@Req() request: FastifyRequest, @Param("id") id: string, @Param("areaId") areaId: string, @Body() body: unknown) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    const input = areaAssessmentsSchema.parse(body);
    return this.db.transaction(async (client) => {
      const report = (await client.query<{ student_id: string; semester_id: string; status: string; template_age_min: number }>(
        "SELECT student_id,semester_id,status,template_age_min FROM reports WHERE id=$1 AND school_id=$2 FOR UPDATE", [id, actor.schoolId],
      )).rows[0];
      if (!report) throw new NotFoundException("Raport tidak ditemukan.");
      await assertReportAccess(client, actor, id);
      if (!["DRAFT", "REVISION_REQUIRED"].includes(report.status)) throw new ConflictException("Raport tidak dapat diubah pada status saat ini.");
      const template = templateNameForAge(report.template_age_min);
      const indicators = await client.query<{ id: string; scale_option_id: string | null }>(`SELECT indicator.id,assessment.scale_option_id FROM indicators indicator
        JOIN sub_areas subarea ON subarea.id=indicator.sub_area_id AND subarea.school_id=$2
        JOIN development_areas area ON area.id=subarea.development_area_id AND area.school_id=$2
        JOIN assessment_frameworks framework ON framework.id=area.framework_id AND framework.school_id=$2
        LEFT JOIN student_assessments assessment ON assessment.indicator_id=indicator.id AND assessment.school_id=$2 AND assessment.student_id=$4 AND assessment.semester_id=$5
        WHERE area.id=$1 AND indicator.school_id=$2 AND framework.name=$3 AND framework.is_active`, [areaId, actor.schoolId, template, report.student_id, report.semester_id]);
      const allowed = new Set(indicators.rows.map((row) => row.id));
      if (!allowed.size || allowed.size !== input.assessments.length || input.assessments.some((item) => !allowed.has(item.indicatorId)))
        throw new BadRequestException("Lengkapi seluruh indikator pada aspek yang sesuai dengan raport.");
      const current = new Map(indicators.rows.map((row) => [row.id, row.scale_option_id ?? null]));
      if (input.assessments.some((item) => current.get(item.indicatorId) !== item.expectedScaleOptionId))
        throw new ConflictException("Penilaian aspek berubah di perangkat lain. Muat ulang untuk meninjau pilihan sementara.");
      const scales = await client.query<{ id: string }>(`SELECT option.id FROM assessment_scale_options option
        JOIN assessment_frameworks framework ON framework.scale_id=option.scale_id AND framework.school_id=$1
        WHERE option.school_id=$1 AND framework.name=$2 AND framework.is_active`, [actor.schoolId, template]);
      const allowedScales = new Set(scales.rows.map((row) => row.id));
      if (input.assessments.some((item) => !allowedScales.has(item.scaleOptionId))) throw new BadRequestException("Skala penilaian tidak valid.");
      const saved = await client.query(`INSERT INTO student_assessments(school_id,student_id,semester_id,indicator_id,scale_option_id,assessed_by)
        SELECT $1,$2,$3,item."indicatorId",item."scaleOptionId",$4
        FROM jsonb_to_recordset($5::jsonb) AS item("indicatorId" uuid,"scaleOptionId" uuid)
        ON CONFLICT(student_id,semester_id,indicator_id) DO UPDATE SET scale_option_id=EXCLUDED.scale_option_id,assessed_by=EXCLUDED.assessed_by,assessed_at=now()
        WHERE student_assessments.scale_option_id IS DISTINCT FROM EXCLUDED.scale_option_id RETURNING id`,
        [actor.schoolId, report.student_id, report.semester_id, actor.userId, JSON.stringify(input.assessments)]);
      if (saved.rowCount) await this.audit.record({ schoolId: actor.schoolId, actorUserId: actor.userId, action: "report_assessment.area_saved", entityType: "report", entityId: id, metadata: { areaId, changed: saved.rowCount } }, client);
      return { ok: true };
    }, actor.schoolId);
  }

  @Post(":id/workspace/reset-template")
  async resetTemplate(@Req() request: FastifyRequest, @Param("id") id: string, @Body() body: unknown) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    const input = resetTemplateSchema.parse(body);
    return this.db.transaction(async (client) => {
      const report = (await client.query<{ id: string; student_id: string; semester_id: string; status: string; template_age_min: number }>(
        "SELECT id,student_id,semester_id,status,template_age_min FROM reports WHERE id=$1 AND school_id=$2 FOR UPDATE",
        [id, actor.schoolId],
      )).rows[0];
      if (!report) throw new NotFoundException("Raport tidak ditemukan");
      await assertReportAccess(client, actor, id);
      if (!["DRAFT", "REVISION_REQUIRED"].includes(report.status)) throw new ConflictException("Hanya draf atau raport yang perlu direvisi yang dapat dimulai ulang.");
      const published = await client.query("SELECT 1 FROM report_versions WHERE report_id=$1 AND school_id=$2 LIMIT 1", [id, actor.schoolId]);
      if (published.rowCount) throw new ConflictException("Raport yang pernah diterbitkan tidak dapat dimulai ulang dengan template lain.");
      const enrollment = (await client.query<{ id: string; age_min: number | null; age_max: number | null }>(
        `SELECT enrollment.id, grouping.age_min, grouping.age_max FROM student_enrollments enrollment
         JOIN semesters semester ON semester.id=$2 AND semester.school_id=$3 AND semester.academic_year_id=enrollment.academic_year_id
         JOIN class_periods period ON period.id=enrollment.class_period_id AND period.school_id=$3
         JOIN class_groups grouping ON grouping.id=period.class_group_id AND grouping.school_id=$3
         WHERE enrollment.student_id=$1 AND enrollment.school_id=$3 AND enrollment.effective_start_on<=CURRENT_DATE
           AND (enrollment.effective_end_on IS NULL OR enrollment.effective_end_on>CURRENT_DATE)
         ORDER BY enrollment.effective_start_on DESC LIMIT 1 FOR UPDATE OF enrollment`,
        [report.student_id, report.semester_id, actor.schoolId],
      )).rows[0];
      const age = enrollment?.age_min;
      if (age == null || ![3, 4, 5].includes(age) || enrollment.age_max !== age + 1)
        throw new BadRequestException("Penempatan aktif belum memiliki kategori usia yang sesuai.");
      if (age === report.template_age_min || age !== input.expectedCurrentAge || report.template_age_min !== input.expectedTemplateAge)
        throw new ConflictException("Kategori usia sudah berubah. Muat ulang raport sebelum mencoba lagi.");
      await ensureAgeTemplate(client, actor.schoolId, age);
      const assessments = await client.query(`DELETE FROM student_assessments assessment USING indicators indicator,sub_areas subarea,development_areas area,assessment_frameworks framework
        WHERE assessment.school_id=$1 AND assessment.student_id=$2 AND assessment.semester_id=$3
          AND indicator.id=assessment.indicator_id AND indicator.school_id=$1 AND subarea.id=indicator.sub_area_id AND subarea.school_id=$1
          AND area.id=subarea.development_area_id AND area.school_id=$1 AND framework.id=area.framework_id AND framework.school_id=$1
          AND framework.name=ANY($4::text[])`,
        [actor.schoolId, report.student_id, report.semester_id, [templateNameForAge(report.template_age_min), templateNameForAge(age)]]);
      const narratives = await client.query("DELETE FROM report_narratives WHERE report_id=$1 AND school_id=$2", [id, actor.schoolId]);
      await client.query("UPDATE reports SET student_enrollment_id=$3,template_age_min=$4,template_age_max=$5,updated_at=now() WHERE id=$1 AND school_id=$2", [id, actor.schoolId, enrollment.id, age, age + 1]);
      await this.audit.record({ schoolId: actor.schoolId, actorUserId: actor.userId, action: "report.template_reset", entityType: "report", entityId: id,
        metadata: { previousAge: report.template_age_min, newAge: age, status: report.status, assessmentsRemoved: assessments.rowCount, narrativesRemoved: narratives.rowCount } }, client);
      return { ok: true };
    }, actor.schoolId);
  }

  @Get(":id/workspace")
  async workspace(@Req() request: FastifyRequest, @Param("id") id: string) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    return this.db.transaction(async (client) => {
      const report = (
        await client.query(
          `SELECT r.id,r.status,r.template_age_min,s.id AS student_id,s.name AS student_name,s.nickname,s.student_number,s.birth_date,s.birth_place,s.gender,s.religion,s.child_order,s.address,grouping.name AS class_name,sem.id AS semester_id,sem.name AS semester_name,ay.name AS academic_year_name,
            (SELECT log.id::text FROM audit_logs log WHERE log.school_id=r.school_id AND log.entity_type='report' AND log.entity_id=r.id AND log.action='report.template_reset' ORDER BY log.created_at DESC,log.id DESC LIMIT 1) AS template_reset_id
        FROM reports r JOIN students s ON s.id=r.student_id LEFT JOIN student_enrollments enrollment ON enrollment.id=r.student_enrollment_id LEFT JOIN class_periods period ON period.id=enrollment.class_period_id LEFT JOIN class_groups grouping ON grouping.id=period.class_group_id JOIN semesters sem ON sem.id=r.semester_id JOIN academic_years ay ON ay.id=sem.academic_year_id WHERE r.id=$1 AND r.school_id=$2`,
          [id, actor.schoolId],
        )
      ).rows[0];
      if (!report) return null;
      await assertReportAccess(client, actor, id);
      const scales = (
        await client.query(
          `SELECT o.id,o.code,o.label,o.position FROM assessment_scale_options o JOIN assessment_frameworks f ON f.scale_id=o.scale_id AND f.school_id=o.school_id WHERE f.name=$1 AND f.school_id=$2 AND f.is_active ORDER BY o.position`,
          [templateNameForAge(report.template_age_min), actor.schoolId],
        )
      ).rows;
      const rows = (
        await client.query(
          `SELECT da.id AS area_id,da.name AS area_name,da.position AS area_position,rn.content AS narrative,sa.id AS sub_area_id,sa.name AS sub_area_name,sa.position AS sub_area_position,i.id AS indicator_id,i.description,i.position AS indicator_position,assessment.scale_option_id,assessment.assessed_at,option.code AS scale_code
        FROM development_areas da JOIN assessment_frameworks f ON f.id=da.framework_id JOIN sub_areas sa ON sa.development_area_id=da.id JOIN indicators i ON i.sub_area_id=sa.id
        LEFT JOIN report_narratives rn ON rn.report_id=$1 AND rn.development_area_id=da.id
        LEFT JOIN student_assessments assessment ON assessment.indicator_id=i.id AND assessment.student_id=$2 AND assessment.semester_id=$3
        LEFT JOIN assessment_scale_options option ON option.id=assessment.scale_option_id
        WHERE f.name=$4 AND f.school_id=$5 AND da.school_id=$5 AND sa.school_id=$5 AND i.school_id=$5 AND f.is_active ORDER BY da.position,sa.position,i.position`,
          [
            id,
            report.student_id,
            report.semester_id,
            templateNameForAge(report.template_age_min),
            actor.schoolId,
          ],
        )
      ).rows;
      const latestGenerations = (
        await client.query<{
          development_area_id: string;
          content: string;
          created_at: string;
          engine_version: string;
        }>(
          `SELECT DISTINCT ON (development_area_id) development_area_id,content,created_at,engine_version
        FROM report_narrative_generations WHERE report_id=$1 ORDER BY development_area_id,created_at DESC`,
          [id],
        )
      ).rows;
      const generationsByArea = new Map(
        latestGenerations.map((generation) => [
          generation.development_area_id,
          generation,
        ]),
      );
      const areas = new Map<string, any>();
      for (const row of rows) {
        if (!areas.has(row.area_id))
          areas.set(row.area_id, {
            id: row.area_id,
            name: row.area_name,
            narrative: row.narrative ?? "",
            latestAssessmentAt: row.assessed_at ?? null,
            subAreas: new Map<string, any>(),
          });
        const area = areas.get(row.area_id);
        if (
          row.assessed_at &&
          (!area.latestAssessmentAt ||
            new Date(row.assessed_at) > new Date(area.latestAssessmentAt))
        )
          area.latestAssessmentAt = row.assessed_at;
        if (!area.subAreas.has(row.sub_area_id))
          area.subAreas.set(row.sub_area_id, {
            id: row.sub_area_id,
            name: row.sub_area_name,
            indicators: [],
          });
        area.subAreas.get(row.sub_area_id).indicators.push({
          id: row.indicator_id,
          description: row.description,
          scaleOptionId: row.scale_option_id,
          scaleCode: row.scale_code,
        });
      }
      const structuredAreas = [...areas.values()].map((area) => {
        const generation = generationsByArea.get(area.id);
        const narrativeIsGenerated = generation?.content === area.narrative;
        const narrativeStale = Boolean(
          narrativeIsGenerated &&
            generation &&
            (generation.engine_version !==
              narrativeEngineVersion(report.template_age_min) ||
              (area.latestAssessmentAt &&
                new Date(area.latestAssessmentAt) >
                  new Date(generation.created_at))),
        );
        return {
          ...area,
          latestAssessmentAt: undefined,
          narrativeStale,
          subAreas: [...area.subAreas.values()],
        };
      });
      const growth =
        (
          await client.query(
            "SELECT weight_kg,height_cm,head_circumference_cm FROM growth_records WHERE student_id=$1 AND semester_id=$2",
            [report.student_id, report.semester_id],
          )
        ).rows[0] ?? null;
      const attendance =
        (
          await client.query(
            "SELECT sick_days,permission_days,unexcused_days FROM attendance_summaries WHERE student_id=$1 AND semester_id=$2",
            [report.student_id, report.semester_id],
          )
        ).rows[0] ?? null;
      const guardians = (
        await client.query(
          "SELECT name,relationship,phone,occupation,is_primary FROM guardian_contacts WHERE student_id=$1 ORDER BY is_primary DESC,name",
          [report.student_id],
        )
      ).rows;
      return {
        report,
        scales,
        areas: structuredAreas,
        growth,
        attendance,
        guardians,
      };
    }, actor.schoolId);
  }

  @Put(":id/workspace/narratives/:areaId")
  async saveNarrative(
    @Req() request: FastifyRequest,
    @Param("id") id: string,
    @Param("areaId") areaId: string,
    @Body() body: unknown,
  ) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    const input = narrativeSchema.parse(body);
    return this.db.transaction(async (client) => {
      const report = (
        await client.query<{ status: string; template_age_min: number }>(
          "SELECT status,template_age_min FROM reports WHERE id=$1 AND school_id=$2 FOR UPDATE",
          [id, actor.schoolId],
        )
      ).rows[0];
      if (!report) throw new NotFoundException("Raport tidak ditemukan");
      await assertReportAccess(client, actor, id);
      if (!["DRAFT", "REVISION_REQUIRED"].includes(report.status))
        throw new ConflictException(
          "Raport tidak dapat diubah pada status saat ini",
        );
      const validArea = await client.query(
        `SELECT 1 FROM development_areas da JOIN assessment_frameworks f ON f.id=da.framework_id AND f.school_id=da.school_id WHERE da.id=$1 AND f.name=$2 AND f.school_id=$3 AND f.is_active`,
        [areaId, templateNameForAge(report.template_age_min), actor.schoolId],
      );
      if (!validArea.rowCount)
        throw new BadRequestException("Area perkembangan tidak valid");
      const content = input.content.trim();
      if (!content) {
        await client.query(
          "DELETE FROM report_narratives WHERE report_id=$1 AND development_area_id=$2",
          [id, areaId],
        );
        await this.audit.record(
          {
            schoolId: actor.schoolId,
            actorUserId: actor.userId,
            action: "report_narrative.cleared",
            entityType: "report",
            entityId: id,
            metadata: { areaId },
          },
          client,
        );
        return { content: "" };
      }
      const saved = (
        await client.query(
          `INSERT INTO report_narratives(school_id,report_id,development_area_id,content,updated_by) VALUES($1,$2,$3,$4,$5)
        ON CONFLICT(report_id,development_area_id) DO UPDATE SET content=EXCLUDED.content,updated_by=EXCLUDED.updated_by,updated_at=now() RETURNING *`,
          [actor.schoolId, id, areaId, content, actor.userId],
        )
      ).rows[0];
      await this.audit.record(
        {
          schoolId: actor.schoolId,
          actorUserId: actor.userId,
          action: "report_narrative.saved",
          entityType: "report_narrative",
          entityId: saved.id,
        },
        client,
      );
      return saved;
    }, actor.schoolId);
  }

  @Post(":id/workspace/narratives/:areaId/generate")
  async generateNarrative(
    @Req() request: FastifyRequest,
    @Param("id") id: string,
    @Param("areaId") areaId: string,
  ) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    return this.db.transaction(async (client) => {
      const report = (
        await client.query<{
          student_id: string;
          semester_id: string;
          status: string;
          student_name: string;
          nickname: string | null;
          template_age_min: number;
        }>(
          `SELECT r.student_id,r.semester_id,r.status,r.template_age_min,s.name AS student_name,s.nickname FROM reports r JOIN students s ON s.id=r.student_id AND s.school_id=r.school_id WHERE r.id=$1 AND r.school_id=$2 FOR UPDATE OF r`,
          [id, actor.schoolId],
        )
      ).rows[0];
      if (!report) throw new NotFoundException("Raport tidak ditemukan");
      await assertReportAccess(client, actor, id);
      if (!["DRAFT", "REVISION_REQUIRED"].includes(report.status))
        throw new ConflictException(
          "Raport tidak dapat diubah pada status saat ini",
        );
      const area = (
        await client.query<{ name: string }>(
          `SELECT da.name FROM development_areas da JOIN assessment_frameworks f ON f.id=da.framework_id AND f.school_id=da.school_id WHERE da.id=$1 AND f.name=$2 AND f.school_id=$3 AND f.is_active`,
          [areaId, templateNameForAge(report.template_age_min), actor.schoolId],
        )
      ).rows[0];
      if (!area) throw new BadRequestException("Area perkembangan tidak valid");
      await seedAgeNarrativeMetadata(
        client,
        actor.schoolId,
        report.template_age_min,
        templateNameForAge(report.template_age_min),
      );
      const rows = (
        await client.query<{
          id: string;
          description: string;
          code: string | null;
          semantic_group: string | null;
          narrative_label: string | null;
          observation_type: "SKILL" | "SAFETY" | "MEASUREMENT" | null;
          narrative_mode: "DEVELOPMENTAL" | "INTEREST" | null;
          recommendation_tags: string[] | null;
          metadata_version: number | null;
        }>(
          `SELECT i.id,i.description,option.code,metadata.semantic_group,metadata.narrative_label,metadata.observation_type,metadata.narrative_mode,metadata.recommendation_tags,metadata.metadata_version
        FROM development_areas da JOIN assessment_frameworks f ON f.id=da.framework_id JOIN sub_areas sa ON sa.development_area_id=da.id JOIN indicators i ON i.sub_area_id=sa.id
        LEFT JOIN student_assessments assessment ON assessment.indicator_id=i.id AND assessment.student_id=$1 AND assessment.semester_id=$2
        LEFT JOIN assessment_scale_options option ON option.id=assessment.scale_option_id
        LEFT JOIN indicator_narrative_metadata metadata ON metadata.indicator_id=i.id
        WHERE da.id=$3 AND f.name=$4 AND f.school_id=$5 AND da.school_id=$5 AND sa.school_id=$5 AND i.school_id=$5 AND f.is_active ORDER BY sa.position,i.position`,
          [
            report.student_id,
            report.semester_id,
            areaId,
            templateNameForAge(report.template_age_min),
            actor.schoolId,
          ],
        )
      ).rows;
      if (!rows.length)
        throw new BadRequestException(
          "Area perkembangan tidak memiliki indikator",
        );
      if (rows.some((row) => !row.code))
        throw new BadRequestException(
          "Lengkapi semua indikator pada area ini sebelum membuat draf narasi",
        );
      const draft = buildNarrativeDraft({
        studentId: report.student_id,
        semesterId: report.semester_id,
        areaId,
        engineVersion: narrativeEngineVersion(report.template_age_min),
        studentName: report.student_name,
        nickname: report.nickname,
        areaName: area.name,
        assessments: rows.map((row) => ({
          indicatorId: row.id,
          description: row.description,
          rating: row.code! as "BB" | "MB" | "BSH" | "BSB",
          semanticGroup: row.semantic_group,
          narrativeLabel: row.narrative_label,
          observationType: row.observation_type,
          narrativeMode: row.narrative_mode,
          recommendationTags: row.recommendation_tags,
          metadataVersion: row.metadata_version,
        })),
      });
      if (!draft.content)
        throw new BadRequestException(
          "Draf narasi tidak dapat dibuat dari data saat ini",
        );
      const content = draft.content;
      const saved = (
        await client.query(
          `INSERT INTO report_narratives(school_id,report_id,development_area_id,content,updated_by) VALUES($1,$2,$3,$4,$5)
        ON CONFLICT(report_id,development_area_id) DO UPDATE SET content=EXCLUDED.content,updated_by=EXCLUDED.updated_by,updated_at=now() RETURNING *`,
          [actor.schoolId, id, areaId, content, actor.userId],
        )
      ).rows[0];
      const generation = (
        await client.query(
          `INSERT INTO report_narrative_generations(school_id,report_id,development_area_id,generated_by,engine_version,generation_signature,content,covered_indicator_ids,omitted_indicator_ids,validation_warnings) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
          [
            actor.schoolId,
            id,
            areaId,
            actor.userId,
            narrativeEngineVersion(report.template_age_min),
            draft.signature,
            content,
            draft.coveredIndicatorIds,
            draft.omittedIndicatorIds,
            JSON.stringify(draft.validationWarnings),
          ],
        )
      ).rows[0];
      await this.audit.record(
        {
          schoolId: actor.schoolId,
          actorUserId: actor.userId,
          action: "report_narrative.generated",
          entityType: "report_narrative",
          entityId: saved.id,
          metadata: {
            areaId,
            generationId: generation.id,
            warnings: draft.validationWarnings,
          },
        },
        client,
      );
      return {
        content,
        generation: {
          id: generation.id,
          signature: draft.signature,
          warnings: draft.validationWarnings,
        },
      };
    }, actor.schoolId);
  }

  @Post(":id/workspace/submit")
  async submit(@Req() request: FastifyRequest, @Param("id") id: string) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    return this.db.transaction(async (client) => {
      const report = (
        await client.query<{
          id: string;
          student_id: string;
          semester_id: string;
          status: string;
        }>(
          "SELECT id,student_id,semester_id,status FROM reports WHERE id=$1 AND school_id=$2 FOR UPDATE",
          [id, actor.schoolId],
        )
      ).rows[0];
      if (!report) throw new NotFoundException("Raport tidak ditemukan");
      await assertReportAccess(client, actor, id);
      if (report.status !== "DRAFT")
        throw new ConflictException("Hanya raport draf yang dapat dikirim");
      const completeness = await getReportCompleteness(client, {
        id: report.id,
        studentId: report.student_id,
        semesterId: report.semester_id,
        schoolId: actor.schoolId,
      });
      if (!completeness.complete)
        throw new BadRequestException(completenessError(completeness));
      const saved = (
        await client.query(
          "UPDATE reports SET status='SUBMITTED',submitted_at=now(),updated_at=now() WHERE id=$1 AND school_id=$2 RETURNING *",
          [id, actor.schoolId],
        )
      ).rows[0];
      await this.audit.record(
        {
          schoolId: actor.schoolId,
          actorUserId: actor.userId,
          action: "report.submitted",
          entityType: "report",
          entityId: id,
        },
        client,
      );
      return saved;
    }, actor.schoolId);
  }
}
