import {
  BadRequestException,
  GoneException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Body,
} from "@nestjs/common";
import { createHash } from "crypto";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { AuditService } from "../audit/audit.service";
import { AuthService } from "../auth/auth.service";
import { DatabaseService } from "../database/database.service";
import { assertReportAccess } from "../reports/report-authorization";
import { periodFilterSchema } from "../common/period-filter";

const deliveryRequestSchema = z.object({
  guardianContactIds: z.array(z.string().guid()).min(1).max(20).optional(),
});

const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");

function whatsappPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;

  if (normalized.length < 10 || normalized.length > 15) {
    throw new BadRequestException("Nomor WhatsApp wali tidak valid");
  }

  return normalized;
}

function guardianGreeting(
  relationship: string | null | undefined,
  guardianName: string,
) {
  const name = guardianName.trim().replace(/\s+/g, " ");
  const relation = relationship?.trim().replace(/\s+/g, " ") || "Wali";
  const title =
    relation.charAt(0).toLocaleUpperCase("id-ID") + relation.slice(1);
  const normalizedName = name.toLocaleLowerCase("id-ID");
  const normalizedTitle = title.toLocaleLowerCase("id-ID");
  const alreadyNamed =
    normalizedName === normalizedTitle ||
    normalizedName.startsWith(`${normalizedTitle} `);
  const relationWords: Record<string, string[]> = {
    ibu: ["ibu", "bu"],
    bunda: ["bunda", "ibu", "bu"],
    mama: ["mama", "ibu", "bu"],
    ayah: ["ayah", "bapak", "pak"],
    bapak: ["bapak", "pak", "ayah"],
  };
  const alreadyAddressed = (
    relationWords[normalizedTitle] ??
    relationWords[normalizedTitle.split(" ")[0]] ??
    []
  ).some(
    (word) => normalizedName === word || normalizedName.startsWith(`${word} `),
  );
  return alreadyNamed || alreadyAddressed ? name : `${title} ${name}`;
}

@Controller()
export class ReportDeliveriesController {
  constructor(
    private readonly auth: AuthService,
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  @Post("reports/:reportId/book-share")
  async shareBook(
    @Req() request: FastifyRequest,
    @Param("reportId") reportId: string,
    @Body() body: unknown,
  ) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    const input = z
      .object({
        guardianContactId: z.string().guid(),
        token: z.string().min(22).max(128),
      })
      .parse(body);
    return this.db.transaction(async (client) => {
      if (actor.role === "TEACHER")
        await assertReportAccess(client, actor, reportId);
      const row = (
        await client.query<{
          student_name: string;
          student_number: string;
          school_name: string;
          guardian_name: string;
          relationship: string;
          phone: string;
          version_id: string;
        }>(
          `SELECT student.name AS student_name,student.student_number,school.name AS school_name,
                guardian.name AS guardian_name,guardian.relationship,guardian.phone,version.id AS version_id
         FROM reports report
         JOIN students student ON student.id=report.student_id AND student.school_id=report.school_id
         JOIN schools school ON school.id=report.school_id
         JOIN student_report_books book ON book.student_id=student.id AND book.school_id=student.school_id
         JOIN guardian_contacts guardian ON guardian.student_id=student.id AND guardian.school_id=student.school_id
         JOIN LATERAL (SELECT id FROM report_versions WHERE report_id=report.id AND school_id=report.school_id ORDER BY version_number DESC LIMIT 1) version ON true
         WHERE report.id=$1 AND report.school_id=$2 AND guardian.id=$3
           AND guardian.is_active AND guardian.is_delivery_recipient AND book.token_hash=$4`,
          [
            reportId,
            actor.schoolId,
            input.guardianContactId,
            hash(input.token),
          ],
        )
      ).rows[0];
      if (!row)
        throw new BadRequestException(
          "Token buku atau kontak wali tidak valid, atau raport belum diterbitkan.",
        );
      const phone = whatsappPhone(row.phone);
      const origin = (process.env.FRONTEND_ORIGIN || "http://localhost:3001")
        .split(",")[0]
        .trim()
        .replace(/\/$/, "");
      const delivery = (
        await client.query<{ id: string }>(
          `INSERT INTO report_deliveries(school_id,report_version_id,guardian_contact_id,recipient_phone,whatsapp_opened_at,attempt_count)
         VALUES($1,$2,$3,$4,now(),1)
         ON CONFLICT(report_version_id,guardian_contact_id) DO UPDATE SET recipient_phone=EXCLUDED.recipient_phone,whatsapp_opened_at=now(),attempt_count=report_deliveries.attempt_count+1,updated_at=now()
         RETURNING id`,
          [actor.schoolId, row.version_id, input.guardianContactId, row.phone],
        )
      ).rows[0];
      await this.audit.record(
        {
          schoolId: actor.schoolId,
          actorUserId: actor.userId,
          action: "report_book.whatsapp_opened",
          entityType: "report_delivery",
          entityId: delivery.id,
        },
        client,
      );
      const message = [
        `Assalamu'alaikum ${guardianGreeting(row.relationship, row.guardian_name)},`,
        "",
        `Berikut buku raport ${row.student_name} dari ${row.school_name}:`,
        "",
        `Halaman raport: ${origin}/raport`,
        `Nomor induk: ${row.student_number}`,
        `Token akses: ${input.token}`,
        "",
        "Simpan informasi ini untuk membuka buku raport.",
      ].join("\n");
      return {
        whatsAppUrl: `https://wa.me/${phone}?text=${encodeURIComponent(message)}`,
      };
    }, actor.schoolId);
  }

  @Get("reports/:reportId/deliveries")
  async list(
    @Req() request: FastifyRequest,
    @Param("reportId") reportId: string,
    @Query("page") page = "1",
    @Query("month") month?: string,
    @Query("year") year?: string,
  ) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    const safePage = z.coerce.number().int().min(1).max(100000).parse(page);
    const period = periodFilterSchema.parse({ month, year });
    const limit = 10;
    return this.db.transaction(async (client) => {
      if (actor.role === "TEACHER")
        await assertReportAccess(client, actor, reportId);
      const source = `FROM report_deliveries d
         JOIN report_versions rv ON rv.id = d.report_version_id AND rv.school_id = d.school_id
         JOIN reports r ON r.id = rv.report_id AND r.school_id = d.school_id
         JOIN guardian_contacts g ON g.id = d.guardian_contact_id AND g.school_id = d.school_id
         WHERE rv.report_id = $1 AND d.school_id = $2
           AND ($4::int IS NULL OR (
             d.created_at >= make_timestamptz($4,COALESCE($3,1),1,0,0,0,current_setting('TimeZone'))
             AND d.created_at < (make_date($4,COALESCE($3,1),1) + CASE WHEN $3::int IS NULL THEN interval '1 year' ELSE interval '1 month' END) AT TIME ZONE current_setting('TimeZone')
           )) AND ($3::int IS NULL OR $4::int IS NOT NULL OR EXTRACT(MONTH FROM d.created_at AT TIME ZONE current_setting('TimeZone'))=$3)`;
      const values = [
        reportId,
        actor.schoolId,
        period.month ?? null,
        period.year ?? null,
      ];
      const [result, count] = await Promise.all([
        client.query(
          `SELECT d.id, d.channel, d.recipient_phone, d.status, d.attempt_count, d.failure_reason,
                d.queued_at, d.sent_at, d.delivered_at, d.read_at, d.failed_at, d.whatsapp_opened_at, d.created_at,
                g.name AS guardian_name, g.relationship, rv.version_number
           ${source} ORDER BY d.created_at DESC,d.id DESC LIMIT $5 OFFSET $6`,
          [...values, limit, (safePage - 1) * limit],
        ),
        client.query<{ total: number }>(
          `SELECT count(*)::int AS total ${source}`,
          values,
        ),
      ]);
      return {
        items: result.rows,
        total: count.rows[0]?.total ?? 0,
        page: safePage,
        limit,
      };
    }, actor.schoolId);
  }

  @Get("reports/:reportId/delivery-recipients")
  async recipients(
    @Req() request: FastifyRequest,
    @Param("reportId") reportId: string,
  ) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    return this.db.transaction(async (client) => {
      if (actor.role === "TEACHER")
        await assertReportAccess(client, actor, reportId);
      const report = (
        await client.query<{
          student_id: string;
          lifecycle_status: "ACTIVE" | "GRADUATED";
        }>(
          `SELECT r.student_id, student.lifecycle_status
        FROM reports r JOIN report_versions version ON version.report_id=r.id AND version.school_id=$2
        JOIN students student ON student.id=r.student_id AND student.school_id=r.school_id
        WHERE r.id=$1 AND r.school_id=$2
        ORDER BY version.version_number DESC LIMIT 1`,
          [reportId, actor.schoolId],
        )
      ).rows[0];
      if (!report) throw new NotFoundException("Raport terbit tidak ditemukan");
      return (
        await client.query(
          `SELECT id,name,relationship,phone,is_primary,$3::text AS student_lifecycle_status
        FROM guardian_contacts
        WHERE student_id=$1 AND school_id=$2 AND is_active AND is_delivery_recipient
        ORDER BY is_primary DESC,name`,
          [report.student_id, actor.schoolId, report.lifecycle_status],
        )
      ).rows;
    }, actor.schoolId);
  }

  @Get("reports/:reportId/delivery-context")
  async deliveryContext(
    @Req() request: FastifyRequest,
    @Param("reportId") reportId: string,
  ) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    return this.db.transaction(async (client) => {
      if (actor.role === "TEACHER")
        await assertReportAccess(client, actor, reportId);
      const report = (
        await client.query<{ student_id: string }>(
          "SELECT student_id FROM reports WHERE id=$1 AND school_id=$2 AND status='PUBLISHED'",
          [reportId, actor.schoolId],
        )
      ).rows[0];
      if (!report) throw new NotFoundException("Raport terbit tidak ditemukan");
      return { studentId: report.student_id };
    }, actor.schoolId);
  }

  @Post("reports/:reportId/deliveries")
  async queue(
    @Req() request: FastifyRequest,
    @Param("reportId") reportId: string,
    @Body() body: unknown,
  ) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    const input = deliveryRequestSchema.parse(body ?? {});

    return this.db.transaction(async (client) => {
      if (actor.role === "TEACHER")
        await assertReportAccess(client, actor, reportId);
      const version = (
        await client.query<{ id: string; student_id: string }>(
          `SELECT rv.id, r.student_id
         FROM report_versions rv
         JOIN reports r ON r.id = rv.report_id
         WHERE rv.report_id = $1 AND rv.school_id = $2 AND r.school_id = $2
         ORDER BY rv.version_number DESC
         LIMIT 1`,
          [reportId, actor.schoolId],
        )
      ).rows[0];

      if (!version)
        throw new NotFoundException("Raport terbit tidak ditemukan");

      const guardians = await client.query<{ id: string; phone: string }>(
        `SELECT id, phone
         FROM guardian_contacts
         WHERE student_id = $1 AND school_id = $2 AND is_active AND is_delivery_recipient
           AND ($3::uuid[] IS NULL OR id = ANY($3::uuid[]))
         ORDER BY is_primary DESC, name`,
        [version.student_id, actor.schoolId, input.guardianContactIds ?? null],
      );

      if (!guardians.rowCount) {
        throw new BadRequestException("Kontak wali penerima tidak ditemukan");
      }
      if (
        input.guardianContactIds &&
        guardians.rowCount !== input.guardianContactIds.length
      ) {
        throw new BadRequestException(
          "Satu atau lebih kontak wali tidak terkait dengan siswa pada raport ini",
        );
      }

      const queued = [];
      for (const guardian of guardians.rows) {
        const delivery = (
          await client.query(
            `INSERT INTO report_deliveries
             (school_id, report_version_id, guardian_contact_id, recipient_phone, status, queued_at)
           VALUES ($1, $2, $3, $4, 'QUEUED', now())
           ON CONFLICT (report_version_id, guardian_contact_id) DO UPDATE
             SET recipient_phone = EXCLUDED.recipient_phone,
                 status = CASE WHEN report_deliveries.status = 'FAILED' THEN 'QUEUED'::report_delivery_status ELSE report_deliveries.status END,
                 failure_reason = CASE WHEN report_deliveries.status = 'FAILED' THEN NULL ELSE report_deliveries.failure_reason END,
                 queued_at = CASE WHEN report_deliveries.status = 'FAILED' THEN now() ELSE report_deliveries.queued_at END,
                 updated_at = now()
           RETURNING *`,
            [actor.schoolId, version.id, guardian.id, guardian.phone],
          )
        ).rows[0];
        queued.push(delivery);
      }

      await this.audit.record(
        {
          schoolId: actor.schoolId,
          actorUserId: actor.userId,
          action: "report_delivery.queued",
          entityType: "report_version",
          entityId: version.id,
          metadata: {
            deliveryCount: queued.length,
            guardianContactIds: guardians.rows.map((guardian) => guardian.id),
          },
        },
        client,
      );

      return queued;
    }, actor.schoolId);
  }

  @Post("deliveries/:deliveryId/retry")
  async retry(
    @Req() request: FastifyRequest,
    @Param("deliveryId") deliveryId: string,
  ) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    return this.db.transaction(async (client) => {
      if (actor.role === "TEACHER") {
        const report = (
          await client.query<{ report_id: string }>(
            `SELECT version.report_id FROM report_deliveries delivery JOIN report_versions version ON version.id=delivery.report_version_id WHERE delivery.id=$1 AND delivery.school_id=$2`,
            [deliveryId, actor.schoolId],
          )
        ).rows[0];
        if (!report)
          throw new NotFoundException("Pengiriman gagal tidak ditemukan");
        await assertReportAccess(client, actor, report.report_id);
      }
      const delivery = (
        await client.query<{ id: string; report_version_id: string }>(
          `UPDATE report_deliveries
         SET status = 'QUEUED', failure_reason = NULL, queued_at = now(), updated_at = now()
         WHERE id = $1 AND school_id = $2 AND status = 'FAILED'
         RETURNING id, report_version_id`,
          [deliveryId, actor.schoolId],
        )
      ).rows[0];

      if (!delivery)
        throw new NotFoundException("Pengiriman gagal tidak ditemukan");
      await this.audit.record(
        {
          schoolId: actor.schoolId,
          actorUserId: actor.userId,
          action: "report_delivery.retry_queued",
          entityType: "report_delivery",
          entityId: delivery.id,
          metadata: { reportVersionId: delivery.report_version_id },
        },
        client,
      );
      return delivery;
    }, actor.schoolId);
  }

  @Post("deliveries/:deliveryId/regenerate-access")
  regenerateAccess(@Req() request: FastifyRequest) {
    this.auth.require(request, ["SCHOOL_ADMIN"]);
    throw new GoneException(
      "Gunakan token buku raport murid untuk membagikan akses.",
    );
  }

  @Post("deliveries/:deliveryId/open-whatsapp")
  openWhatsApp(@Req() request: FastifyRequest) {
    this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    throw new GoneException(
      "Gunakan token buku raport murid untuk membagikan akses.",
    );
  }
}
