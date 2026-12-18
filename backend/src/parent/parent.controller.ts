import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { createHash, randomBytes } from "crypto";
import { z } from "zod";
import { DatabaseService } from "../database/database.service";
import { ReportPdfService } from "../files/report-pdf.service";
import {
  rateLimitFingerprint,
  RequestRateLimiter,
} from "../common/request-rate-limiter";

const sessionCookieName = "ramu_parent_session";
const bookSessionCookieName = "ramu_book_session";
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const fifteenMinutes = 15 * 60_000;
type CurrentMedia = { photoKey: string | null; logoKey: string | null };

@Controller("parent")
export class ParentController {
  constructor(
    private readonly db: DatabaseService,
    private readonly pdf: ReportPdfService,
    private readonly rateLimiter: RequestRateLimiter = new RequestRateLimiter(),
  ) {}

  @Post("book/verify")
  async verifyBook(@Body() body: unknown, @Res({ passthrough: true }) reply: FastifyReply, @Req() request: FastifyRequest) {
    const input = z.object({ studentNumber: z.string().trim().min(1).max(50), token: z.string().min(22).max(128) }).parse(body);
    const ip = rateLimitFingerprint(request.ip ?? "unknown");
    await this.rateLimiter.assert({ key: `book-verify:ip:${ip}`, limit: 120, windowMs: fifteenMinutes });
    await this.rateLimiter.assert({ key: `book-verify:token:${ip}:${rateLimitFingerprint(input.token)}`, limit: 30, windowMs: fifteenMinutes });
    const rawSession = randomBytes(32).toString("base64url");
    const result = await this.db.query<{ opened: boolean }>(
      "SELECT public.open_student_report_book($1,$2,$3) AS opened",
      [input.studentNumber, input.token, hash(rawSession)],
    );
    if (!result.rows[0]?.opened) throw new UnauthorizedException("Nomor induk atau token tidak valid.");
    reply.setCookie(bookSessionCookieName, rawSession, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
      path: "/api/parent/book", expires: new Date(Date.now() + 30 * 60_000),
    });
    return { ok: true };
  }

  @Get("book")
  async book(@Req() request: FastifyRequest) {
    const raw = request.cookies?.[bookSessionCookieName];
    if (!raw) throw new UnauthorizedException("Sesi buku raport tidak berlaku.");
    const result = await this.db.query<{ book: unknown }>("SELECT public.get_student_report_book($1) AS book", [hash(raw)]);
    if (!result.rows[0]?.book) throw new UnauthorizedException("Sesi buku raport tidak berlaku.");
    return result.rows[0].book;
  }

  @Get("book/versions/:id")
  async bookVersion(@Req() request: FastifyRequest, @Param("id") id: string) {
    const raw = request.cookies?.[bookSessionCookieName];
    if (!raw) throw new UnauthorizedException("Sesi buku raport tidak berlaku.");
    const versionId = z.string().guid().parse(id);
    const result = await this.db.query<{ version: { snapshot: unknown } | null }>(
      "SELECT public.get_student_book_version($1,$2) AS version", [hash(raw), versionId],
    );
    if (!result.rows[0]?.version) throw new NotFoundException("Raport tidak ditemukan.");
    const media = await this.bookMedia(raw, versionId);
    return { report: result.rows[0].version.snapshot, media: { hasPhoto: Boolean(media?.photoKey), hasLogo: Boolean(media?.logoKey) } };
  }

  @Get("book/versions/:id/pdf")
  async bookVersionPdf(@Req() request: FastifyRequest, @Param("id") id: string, @Res() reply: FastifyReply) {
    const raw = request.cookies?.[bookSessionCookieName];
    if (!raw) throw new UnauthorizedException("Sesi buku raport tidak berlaku.");
    const result = await this.db.query<{ version: { pdfStorageKey: string | null } | null }>(
      "SELECT public.get_student_book_version($1,$2) AS version", [hash(raw), z.string().guid().parse(id)],
    );
    const key = result.rows[0]?.version?.pdfStorageKey;
    if (!key) throw new NotFoundException("PDF raport tidak ditemukan.");
    reply.header("Content-Type", "application/pdf");
    reply.header("Content-Disposition", "attachment; filename=raport-anak.pdf");
    return reply.send(await this.pdf.readPublishedReport(key));
  }

  @Get("book/versions/:id/response")
  async bookResponse(@Req() request: FastifyRequest, @Param("id") id: string) {
    return this.readOrSaveResponse(request, id, null);
  }

  @Put("book/versions/:id/response")
  async saveBookResponse(@Req() request: FastifyRequest, @Param("id") id: string, @Body() body: unknown) {
    const input = z.object({ content: z.string().trim().min(1, "Tanggapan wajib diisi.").max(5000, "Tanggapan maksimal 5000 karakter.") }).parse(body);
    return this.readOrSaveResponse(request, id, input.content);
  }

  private async readOrSaveResponse(request: FastifyRequest, id: string, content: string | null) {
    const raw = request.cookies?.[bookSessionCookieName];
    if (!raw) throw new UnauthorizedException("Sesi buku raport tidak berlaku.");
    const result = await this.db.query<{ response: unknown }>(
      "SELECT public.student_book_response($1,$2,$3) AS response",
      [hash(raw), z.string().guid().parse(id), content],
    );
    if (!result.rows[0]?.response) throw new NotFoundException("Raport tidak ditemukan.");
    return result.rows[0].response;
  }

  @Get("book/versions/:id/logo")
  async bookVersionLogo(@Req() request: FastifyRequest, @Param("id") id: string, @Res() reply: FastifyReply) {
    const raw = request.cookies?.[bookSessionCookieName];
    if (!raw) throw new UnauthorizedException("Sesi buku raport tidak berlaku.");
    const key = (await this.bookMedia(raw, z.string().guid().parse(id)))?.logoKey;
    if (!key) throw new NotFoundException("Logo sekolah tidak tersedia.");
    reply.header("Content-Type", key.endsWith(".png") ? "image/png" : "image/jpeg").header("Cache-Control", "private, no-store");
    return reply.send(await this.pdf.readStoredImage(key));
  }

  @Get("book/versions/:id/photo")
  async bookVersionPhoto(@Req() request: FastifyRequest, @Param("id") id: string, @Res() reply: FastifyReply) {
    const raw = request.cookies?.[bookSessionCookieName];
    if (!raw) throw new UnauthorizedException("Sesi buku raport tidak berlaku.");
    const key = (await this.bookMedia(raw, z.string().guid().parse(id)))?.photoKey;
    if (!key) throw new NotFoundException("Foto murid tidak tersedia.");
    return reply.header("Content-Type", "image/jpeg").header("Cache-Control", "private, no-store").send(await this.pdf.readStoredImage(key));
  }

  @Post("verify")
  async verify(
    @Body() body: unknown,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Req() request: FastifyRequest = {} as FastifyRequest,
  ) {
    const input = z
      // Seed data development lama menggunakan token 18 karakter. Token akses
      // produksi tetap dibuat secara acak oleh layanan pengiriman, sedangkan
      // batas ini menjaga agar tautan seed yang sudah tersimpan tetap dapat
      // diverifikasi pada aplikasi utama.
      .object({ token: z.string().min(18), pin: z.string().regex(/^\d{6}$/) })
      .parse(body);
    const ip = rateLimitFingerprint(request.ip ?? "unknown");
    const token = rateLimitFingerprint(input.token);
    await this.rateLimiter.assert({
      key: `parent-verify:ip:${ip}`,
      limit: 120,
      windowMs: fifteenMinutes,
    });
    await this.rateLimiter.assert({
      key: `parent-verify:token:${ip}:${token}`,
      limit: 30,
      windowMs: fifteenMinutes,
    });
    const verified = await this.db.query<{
      verify_parent_report: { reportVersionId: string } | null;
    }>("SELECT verify_parent_report($1,$2)", [input.token, input.pin]);
    const verifiedAccess = verified.rows[0]?.verify_parent_report;
    if (!verifiedAccess)
      throw new UnauthorizedException("Tautan atau PIN tidak valid");
    const reportVersionId = verifiedAccess.reportVersionId;

    const rawSession = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 30 * 60_000);
    await this.db.query(
      "INSERT INTO parent_report_sessions(report_version_id,token_hash,expires_at) VALUES($1,$2,$3)",
      [reportVersionId, hash(rawSession), expiresAt],
    );
    reply.setCookie(sessionCookieName, rawSession, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/parent",
      expires: expiresAt,
    });
    return { expiresAt };
  }

  @Get("report")
  async report(@Req() request: FastifyRequest) {
    const rawSession = request.cookies?.[sessionCookieName];
    if (!rawSession)
      throw new UnauthorizedException(
        "Sesi akses wali tidak valid atau telah berakhir",
      );
    const result = await this.db.query<{ report: unknown }>(
      "SELECT get_parent_report($1) AS report",
      [rawSession],
    );
    if (!result.rows[0]?.report)
      throw new UnauthorizedException(
        "Sesi akses wali tidak valid atau telah berakhir",
      );
    const media = await this.legacyMedia(rawSession);
    return { report: result.rows[0].report, media: { hasPhoto: Boolean(media?.photoKey), hasLogo: Boolean(media?.logoKey) } };
  }

  @Get("report-pdf")
  async reportPdf(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const rawSession = request.cookies?.[sessionCookieName];
    if (!rawSession)
      throw new UnauthorizedException(
        "Sesi akses wali tidak valid atau telah berakhir",
      );
    const result = await this.db.query<{ pdf_storage_key: string | null }>(
      "SELECT get_parent_report_pdf_key($1) AS pdf_storage_key",
      [rawSession],
    );
    const storageKey = result.rows[0]?.pdf_storage_key;
    if (!storageKey)
      throw new NotFoundException("File PDF raport belum tersedia");
    const pdf = await this.pdf.readPublishedReport(storageKey);
    reply.header("Content-Type", "application/pdf");
    reply.header("Content-Disposition", "attachment; filename=raport-anak.pdf");
    return reply.send(pdf);
  }

  @Get("report-logo")
  async reportLogo(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const raw = request.cookies?.[sessionCookieName];
    if (!raw) throw new UnauthorizedException("Sesi akses wali tidak valid atau telah berakhir");
    const key = (await this.legacyMedia(raw))?.logoKey;
    if (!key) throw new NotFoundException("Logo sekolah tidak tersedia.");
    reply.header("Content-Type", key.endsWith(".png") ? "image/png" : "image/jpeg").header("Cache-Control", "private, no-store");
    return reply.send(await this.pdf.readStoredImage(key));
  }

  @Get("report-photo")
  async reportPhoto(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const raw = request.cookies?.[sessionCookieName];
    if (!raw) throw new UnauthorizedException("Sesi akses wali tidak valid atau telah berakhir");
    const key = (await this.legacyMedia(raw))?.photoKey;
    if (!key) throw new NotFoundException("Foto murid tidak tersedia.");
    return reply.header("Content-Type", "image/jpeg").header("Cache-Control", "private, no-store").send(await this.pdf.readStoredImage(key));
  }

  private async bookMedia(raw: string, versionId: string) {
    const result = await this.db.query<{ media: CurrentMedia | null }>(
      "SELECT public.get_student_book_current_media($1,$2) AS media", [hash(raw), versionId],
    );
    return result.rows[0]?.media ?? null;
  }

  private async legacyMedia(raw: string) {
    const result = await this.db.query<{ media: CurrentMedia | null }>(
      "SELECT public.get_parent_current_media($1) AS media", [raw],
    );
    return result.rows[0]?.media ?? null;
  }
}
