import { BadRequestException, Controller, ForbiddenException, Get, NotFoundException, Param, Post, Req, Res } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { AuditService } from "../audit/audit.service";
import { AuthService, type AuthContext } from "../auth/auth.service";
import { RequestRateLimiter, rateLimitFingerprint } from "../common/request-rate-limiter";
import { UploadConcurrencyLimiter } from "../common/upload-concurrency-limiter";
import { DatabaseService } from "../database/database.service";
import { ImageValidationService } from "../files/image-validation.service";
import { ReportPdfService } from "../files/report-pdf.service";

@Controller("students")
export class StudentPhotoController {
  constructor(
    private readonly auth: AuthService,
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly files: ReportPdfService,
    private readonly images: ImageValidationService,
    private readonly limiter: RequestRateLimiter = new RequestRateLimiter(),
    private readonly uploads: UploadConcurrencyLimiter = new UploadConcurrencyLimiter(),
  ) {}

  private async authorizedPhoto(actor: AuthContext, studentId: string) {
    return this.db.transaction(async (client) => {
      const student = (await client.query<{ photo_storage_key: string | null }>(
        "SELECT photo_storage_key FROM students WHERE id=$1 AND school_id=$2", [studentId, actor.schoolId],
      )).rows[0];
      if (!student) throw new NotFoundException("Murid tidak ditemukan.");
      if (actor.role === "TEACHER") {
        const assigned = await client.query(
          `SELECT 1 FROM student_enrollments enrollment JOIN teacher_class_assignments assignment
           ON assignment.class_period_id=enrollment.class_period_id AND assignment.school_id=enrollment.school_id AND assignment.ended_at IS NULL
           WHERE enrollment.school_id=$1 AND enrollment.student_id=$2 AND assignment.teacher_user_id=$3
           AND enrollment.effective_start_on<=CURRENT_DATE AND (enrollment.effective_end_on IS NULL OR enrollment.effective_end_on>CURRENT_DATE)`,
          [actor.schoolId, studentId, actor.userId],
        );
        if (!assigned.rowCount) throw new ForbiddenException("Murid ini bukan bagian dari kelas penugasan Anda.");
      }
      return student.photo_storage_key;
    }, actor.schoolId);
  }

  @Get(":id/photo")
  async get(@Req() request: FastifyRequest, @Param("id") id: string, @Res() reply: FastifyReply) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER", "PRINCIPAL"]);
    const key = await this.authorizedPhoto(actor, id);
    if (!key) throw new NotFoundException("Foto murid belum diunggah.");
    return reply.header("Content-Type", "image/jpeg").header("Cache-Control", "private, no-store").send(await this.files.readStoredImage(key));
  }

  @Post(":id/photo")
  async upload(@Req() request: FastifyRequest, @Param("id") id: string) {
    const actor = this.auth.require(request, ["SCHOOL_ADMIN", "TEACHER"]);
    await this.authorizedPhoto(actor, id);
    await this.limiter.assert({ key: `upload:student-photo:${rateLimitFingerprint(`${actor.schoolId}:${actor.userId}`)}`, limit: 30, windowMs: 15 * 60_000 });
    return this.uploads.run(actor.schoolId, async () => {
      const file = await request.file();
      if (!file) throw new BadRequestException("Pilih foto JPG, PNG, atau WebP.");
      const image = await this.images.validateAndNormalize({ body: await file.toBuffer(), declaredContentType: file.mimetype, purpose: "STUDENT_PHOTO" });
      const key = await this.files.storeStudentPhoto({ schoolId: actor.schoolId, studentId: id, body: image.body });
      try {
        // Recheck authorization after upload before committing the new pointer.
        await this.authorizedPhoto(actor, id);
        await this.db.transaction(async (client) => {
          const updated = await client.query("UPDATE students SET photo_storage_key=$3,photo_byte_size=$4,updated_at=now() WHERE id=$1 AND school_id=$2 RETURNING id", [id, actor.schoolId, key, image.body.length]);
          if (!updated.rowCount) throw new NotFoundException("Murid tidak ditemukan.");
          await this.audit.record({ schoolId: actor.schoolId, actorUserId: actor.userId, action: "student.photo_uploaded", entityType: "student", entityId: id, metadata: { byteSize: image.body.length } }, client);
        }, actor.schoolId);
      } catch (error) {
        await this.files.deleteStoredObject(key).catch(() => undefined);
        throw error;
      }
      return { hasPhoto: true };
    });
  }
}
