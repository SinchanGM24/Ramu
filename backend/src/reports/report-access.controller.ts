import { createHash, randomBytes } from "crypto";
import {
  Controller,
  BadRequestException,
  Body,
  Get,
  GoneException,
  NotFoundException,
  Param,
  Post,
  Req,
} from "@nestjs/common";
import { z } from "zod";
import type { FastifyRequest } from "fastify";
import { AuditService } from "../audit/audit.service";
import { AuthService } from "../auth/auth.service";
import { DatabaseService } from "../database/database.service";
import { assertReportAccess } from "./report-authorization";
import { decryptBookToken, encryptBookToken } from "./report-book-token-crypto";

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
      const result = await client.query<{ student_id: string; student_number: string | null; book_id: string | null; token_ciphertext: string | null }>(
        `SELECT student.id AS student_id, student.student_number, book.id AS book_id, book.token_ciphertext
         FROM reports report
         JOIN students student ON student.id=report.student_id AND student.school_id=report.school_id
         LEFT JOIN student_report_books book ON book.student_id=student.id AND book.school_id=student.school_id
         WHERE report.id=$1 AND report.school_id=$2`,
        [reportId, actor.schoolId],
      );
      const row = result.rows[0];
      if (!row) throw new NotFoundException("Raport tidak ditemukan");
      const token = row.token_ciphertext ? decryptBookToken(row.token_ciphertext, actor.schoolId, row.student_id) : null;
      if (token) await this.audit.record({ schoolId: actor.schoolId, actorUserId: actor.userId, action: "report_book.token_viewed", entityType: "student_report_book", entityId: row.book_id! }, client);
      return { studentNumber: row.student_number, hasToken: Boolean(row.book_id), token };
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
        `INSERT INTO student_report_books(school_id,student_id,token_hash,token_ciphertext)
         VALUES($1,$2,$3,$4)
         ON CONFLICT(school_id,student_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,token_ciphertext=EXCLUDED.token_ciphertext,updated_at=now()
         RETURNING id`,
        [actor.schoolId, student.id, hash(token), encryptBookToken(token, actor.schoolId, student.id)],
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

  @Post(":id/book-access/restore")
  async restoreBookToken(@Req() request: FastifyRequest, @Param("id") reportId: string, @Body() body: unknown) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    const input = z.object({ token: z.string().min(22).max(128) }).parse(body);
    return this.db.transaction(async (client) => {
      if (actor.role === "TEACHER") await assertReportAccess(client, actor, reportId);
      const row = (await client.query<{ id: string; student_id: string }>(
        `SELECT book.id,book.student_id FROM student_report_books book
         JOIN reports report ON report.student_id=book.student_id AND report.school_id=book.school_id
         WHERE report.id=$1 AND report.school_id=$2 AND book.token_hash=$3 AND book.token_ciphertext IS NULL
         FOR UPDATE OF book`, [reportId, actor.schoolId, hash(input.token)],
      )).rows[0];
      if (!row) throw new BadRequestException("Token tidak cocok atau sudah dapat ditampilkan. Periksa token aktif dan coba lagi.");
      await client.query("UPDATE student_report_books SET token_ciphertext=$1 WHERE id=$2 AND school_id=$3", [encryptBookToken(input.token, actor.schoolId, row.student_id), row.id, actor.schoolId]);
      await this.audit.record({ schoolId: actor.schoolId, actorUserId: actor.userId, action: "report_book.token_restored", entityType: "student_report_book", entityId: row.id }, client);
      return { token: input.token };
    }, actor.schoolId);
  }

  @Post(":id/access")
  create(@Req() request: FastifyRequest) {
    this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    throw new GoneException("Pembuatan tautan lama sudah tidak tersedia. Gunakan token buku raport murid.");
  }
}
