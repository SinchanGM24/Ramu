import { createHash, randomBytes } from "crypto";
import {
  Controller,
  BadRequestException,
  Get,
  GoneException,
  NotFoundException,
  Param,
  Post,
  Req,
} from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AuditService } from "../audit/audit.service";
import { AuthService } from "../auth/auth.service";
import { DatabaseService } from "../database/database.service";
import { assertReportAccess } from "./report-authorization";

const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");

@Controller("reports")
export class ReportAccessController {
  constructor(
    private readonly auth: AuthService,
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  @Get(":id/book-access")
  async bookAccess(@Req() request: FastifyRequest, @Param("id") reportId: string) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    return this.db.transaction(async (client) => {
      if (actor.role === "TEACHER") await assertReportAccess(client, actor, reportId);
      const result = await client.query<{ student_number: string | null; has_token: boolean }>(
        `SELECT student.student_number, book.id IS NOT NULL AS has_token
         FROM reports report
         JOIN students student ON student.id=report.student_id AND student.school_id=report.school_id
         LEFT JOIN student_report_books book ON book.student_id=student.id AND book.school_id=student.school_id
         WHERE report.id=$1 AND report.school_id=$2`,
        [reportId, actor.schoolId],
      );
      const row = result.rows[0];
      if (!row) throw new NotFoundException("Raport tidak ditemukan");
      return { studentNumber: row.student_number, hasToken: row.has_token };
    }, actor.schoolId);
  }

  @Post(":id/book-access")
  async createBookAccess(@Req() request: FastifyRequest, @Param("id") reportId: string) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    return this.db.transaction(async (client) => {
      if (actor.role === "TEACHER") await assertReportAccess(client, actor, reportId);
      const student = (await client.query<{ id: string; student_number: string | null }>(
        `SELECT student.id, student.student_number FROM reports report
         JOIN students student ON student.id=report.student_id AND student.school_id=report.school_id
         WHERE report.id=$1 AND report.school_id=$2 FOR UPDATE OF student`,
        [reportId, actor.schoolId],
      )).rows[0];
      if (!student) throw new NotFoundException("Raport tidak ditemukan");
      if (!student.student_number?.trim())
        throw new BadRequestException("Isi nomor induk murid sebelum membuat token buku raport.");
      // 128 bits of cryptographic randomness, encoded as 22 URL-safe characters.
      const token = randomBytes(16).toString("base64url");
      const book = (await client.query<{ id: string }>(
        `INSERT INTO student_report_books(school_id,student_id,token_hash)
         VALUES($1,$2,$3)
         ON CONFLICT(school_id,student_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,updated_at=now()
         RETURNING id`,
        [actor.schoolId, student.id, hash(token)],
      )).rows[0];
      await this.audit.record({
        schoolId: actor.schoolId,
        actorUserId: actor.userId,
        action: "report_book.token_changed",
        entityType: "student_report_book",
        entityId: book.id,
        metadata: { studentId: student.id },
      }, client);
      return { studentNumber: student.student_number, token };
    }, actor.schoolId);
  }

  @Post(":id/access")
  create(@Req() request: FastifyRequest) {
    this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    throw new GoneException("Pembuatan tautan lama sudah tidak tersedia. Gunakan token buku raport murid.");
  }
}
