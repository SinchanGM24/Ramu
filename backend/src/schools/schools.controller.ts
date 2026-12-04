import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Patch,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { AuditService } from "../audit/audit.service";
import { AuthService } from "../auth/auth.service";
import { DatabaseService } from "../database/database.service";
import {
  rateLimitFingerprint,
  RequestRateLimiter,
} from "../common/request-rate-limiter";
import { UploadConcurrencyLimiter } from "../common/upload-concurrency-limiter";
import { ImageValidationService } from "../files/image-validation.service";
import { ReportPdfService } from "../files/report-pdf.service";
import { assertTimeZone } from "../common/local-date";

@Controller("schools/current")
export class SchoolsController {
  constructor(
    private readonly auth: AuthService,
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly files: ReportPdfService,
    private readonly images: ImageValidationService,
    private readonly rateLimiter: RequestRateLimiter = new RequestRateLimiter(),
    private readonly uploadLimiter: UploadConcurrencyLimiter = new UploadConcurrencyLimiter(),
  ) {}
  @Get() async current(@Req() request: FastifyRequest) {
    const session = this.auth.require(request);
    return this.db.transaction(
      async (client) =>
        (
          await client.query(
            "SELECT id,name,slug,address,phone,time_zone,logo_storage_key IS NOT NULL AS has_logo,updated_at FROM schools WHERE id=$1",
            [session.schoolId],
          )
        ).rows[0],
      session.schoolId,
    );
  }
  @Patch() async update(@Req() request: FastifyRequest, @Body() body: unknown) {
    const session = this.auth.require(request, ["SCHOOL_ADMIN"]);
    const input = z
      .object({
        name: z.string().min(2).max(160),
        address: z.string().max(500).optional(),
        phone: z.string().max(40).optional(),
        timeZone: z.string().trim().min(1).max(100).optional(),
      })
      .parse(body);
    return this.db.transaction(async (client) => {
      if (input.timeZone) await assertTimeZone(client, input.timeZone);
      const { rows } = await client.query(
        "UPDATE schools SET name=$1,address=$2,phone=$3,time_zone=COALESCE($5,time_zone),updated_at=now() WHERE id=$4 RETURNING id,name,slug,address,phone,time_zone,logo_storage_key IS NOT NULL AS has_logo",
        [
          input.name,
          input.address ?? null,
          input.phone ?? null,
          session.schoolId,
          input.timeZone ?? null,
        ],
      );
      await this.audit.record(
        {
          schoolId: session.schoolId,
          actorUserId: session.userId,
          action: "school.updated",
          entityType: "school",
          entityId: session.schoolId,
          metadata: { timeZone: rows[0]?.time_zone },
        },
        client,
      );
      return rows[0];
    }, session.schoolId);
  }
  @Post("logo") async uploadLogo(@Req() request: FastifyRequest) {
    const session = this.auth.require(request, ["SCHOOL_ADMIN"]);
    await this.rateLimiter.assert({
      key: `upload:school-logo:${rateLimitFingerprint(`${session.schoolId}:${session.userId}`)}`,
      limit: 10,
      windowMs: 15 * 60_000,
    });
    return this.uploadLimiter.run(session.schoolId, async () => {
      const file = await request.file();
      if (!file)
        throw new BadRequestException("Pilih logo berformat JPG atau PNG.");
      const image = await this.images.validateAndNormalize({
        body: await file.toBuffer(),
        declaredContentType: file.mimetype,
        purpose: "SCHOOL_LOGO",
      });
      const storageKey = await this.files.storeSchoolLogo({
        schoolId: session.schoolId,
        contentType: image.contentType,
        extension: image.extension,
        body: image.body,
      });
      return this.db.transaction(async (client) => {
        const saved = (
          await client.query(
            "UPDATE schools SET logo_storage_key=$1,logo_content_type=$2,updated_at=now() WHERE id=$3 RETURNING id,name,slug,address,phone,time_zone,logo_storage_key IS NOT NULL AS has_logo",
            [storageKey, image.contentType, session.schoolId],
          )
        ).rows[0];
        await this.audit.record(
          {
            schoolId: session.schoolId,
            actorUserId: session.userId,
            action: "school.logo_uploaded",
            entityType: "school",
            entityId: session.schoolId,
          },
          client,
        );
        return saved;
      }, session.schoolId);
    });
  }
  @Get("logo") async logo(
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const session = this.auth.require(request);
    const logo = await this.db.transaction(
      async (client) =>
        (
          await client.query<{
            logo_storage_key: string;
            logo_content_type: string;
          }>(
            "SELECT logo_storage_key,logo_content_type FROM schools WHERE id=$1",
            [session.schoolId],
          )
        ).rows[0],
      session.schoolId,
    );
    if (!logo?.logo_storage_key || !logo.logo_content_type)
      throw new NotFoundException("Logo sekolah belum diunggah.");
    const body = await this.files.readStoredImage(logo.logo_storage_key);
    reply
      .header("Content-Type", logo.logo_content_type)
      .header("Cache-Control", "private, max-age=300")
      .send(body);
  }
}
