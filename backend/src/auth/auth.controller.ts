import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { DatabaseService } from "../database/database.service";
import { AuditService } from "../audit/audit.service";
import { AuthService, Role } from "./auth.service";
import { passwordSchema } from "./password-policy";
import {
  rateLimitFingerprint,
  RequestRateLimiter,
} from "../common/request-rate-limiter";

const fifteenMinutes = 15 * 60_000;
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    phone: z.string().trim().max(40).optional(),
    password: passwordSchema.optional(),
    currentPassword: z.string().min(1).max(128).optional(),
    passwordConfirmation: passwordSchema.optional(),
  })
  .superRefine((input, context) => {
    if (!input.password) return;
    if (!input.currentPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["currentPassword"],
        message: "Kata sandi saat ini wajib diisi.",
      });
    }
    if (input.passwordConfirmation !== input.password) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["passwordConfirmation"],
        message: "Konfirmasi kata sandi baru tidak sama.",
      });
    }
  });

@Controller("auth")
export class AuthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
    private readonly rateLimiter: RequestRateLimiter = new RequestRateLimiter(),
  ) {}

  @Post("register-school")
  register() {
    throw new ForbiddenException(
      "Pendaftaran sekolah belum dibuka. Hubungi pengelola RAMU untuk membuat akun sekolah.",
    );
  }

  @Post("login")
  @HttpCode(200)
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Req() request: FastifyRequest = {} as FastifyRequest,
  ) {
    const input = loginSchema.parse(body);
    const ip = rateLimitFingerprint(request.ip ?? "unknown");
    const email = rateLimitFingerprint(input.email.trim().toLowerCase());
    await this.rateLimiter.assert({
      key: `login:ip:${ip}`,
      limit: 80,
      windowMs: fifteenMinutes,
    });
    await this.rateLimiter.assert({
      key: `login:identity:${ip}:${email}`,
      limit: 10,
      windowMs: fifteenMinutes,
    });
    const account = await this.db.query<{
      id: string;
      password_hash: string;
      is_active: boolean;
    }>(
      "SELECT id, password_hash, is_active FROM users WHERE lower(email)=lower($1)",
      [input.email],
    );
    const user = account.rows[0];
    if (
      !user ||
      !user.is_active ||
      !(await this.auth.verifyPassword(user.password_hash, input.password))
    ) {
      throw new UnauthorizedException("Email atau kata sandi salah");
    }
    const loginContext = await this.db.transaction(async (client) => {
      await client.query("SELECT set_config('app.user_id', $1, true)", [
        user.id,
      ]);
      const memberships = (
        await client.query<{ school_id: string; role: Role }>(
          "SELECT school_id, role FROM school_memberships WHERE user_id=$1 AND is_active",
          [user.id],
        )
      ).rows;

      if (memberships.length !== 1) return { memberships, tenantStatus: null };

      await client.query("SELECT set_config('app.school_id', $1, true)", [
        memberships[0].school_id,
      ]);
      const school = await client.query<{
        tenant_status: "ACTIVE" | "SUSPENDED";
      }>("SELECT tenant_status FROM schools WHERE id=$1", [
        memberships[0].school_id,
      ]);

      return {
        memberships,
        tenantStatus: school.rows[0]?.tenant_status ?? null,
      };
    });
    const { memberships, tenantStatus } = loginContext;
    if (!memberships.length)
      throw new UnauthorizedException("Email atau kata sandi salah");
    if (memberships.length > 1) {
      throw new UnauthorizedException("Email atau kata sandi salah");
    }
    if (tenantStatus !== "ACTIVE") {
      throw new ForbiddenException(
        "Akses tenant sekolah sedang ditangguhkan. Hubungi pengelola RAMU.",
      );
    }
    const membership = memberships[0];
    await this.auth.createSession(user.id, membership.school_id, reply);
    return { schoolId: membership.school_id, role: membership.role };
  }

  @Post("logout")
  @HttpCode(204)
  async logout(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.auth.logout(request, reply);
  }

  @Get("session")
  session(@Req() request: FastifyRequest) {
    const auth = this.auth.require(request);
    return {
      userId: auth.userId,
      schoolId: auth.schoolId,
      role: auth.role,
      email: auth.email,
      mustChangePassword: auth.mustChangePassword,
    };
  }

  @Get("profile")
  async profile(@Req() request: FastifyRequest) {
    const actor = this.auth.require(request);
    return (
      await this.db.query("SELECT id,name,email,phone FROM users WHERE id=$1", [
        actor.userId,
      ])
    ).rows[0];
  }

  @Patch("profile")
  async updateProfile(
    @Req() request: FastifyRequest,
    @Body() body: unknown,
    @Res({ passthrough: true }) reply: FastifyReply = {} as FastifyReply,
  ) {
    const actor = this.auth.require(request);
    const input = profileSchema.parse(body);
    return this.db.transaction(async (client) => {
      let passwordHash: string | null = null;

      if (actor.mustChangePassword && !input.password) {
        throw new BadRequestException(
          "Kata sandi sementara wajib diganti sebelum melanjutkan.",
        );
      }

      if (input.password) {
        const user = (
          await client.query<{ password_hash: string }>(
            "SELECT password_hash FROM users WHERE id=$1",
            [actor.userId],
          )
        ).rows[0];
        if (
          !user ||
          !(await this.auth.verifyPassword(
            user.password_hash,
            input.currentPassword!,
          ))
        ) {
          throw new BadRequestException("Kata sandi saat ini tidak sesuai.");
        }
        passwordHash = await this.auth.hashPassword(input.password);
      }

      const updated = (
        await client.query(
          "UPDATE users SET name=$2,phone=$3,password_hash=COALESCE($4,password_hash),must_change_password=CASE WHEN $4 IS NULL THEN must_change_password ELSE false END,updated_at=now() WHERE id=$1 RETURNING id,name,email,phone",
          [actor.userId, input.name, input.phone || null, passwordHash],
        )
      ).rows[0];
      if (input.password) {
        await this.auth.revokeAllUserSessions(actor.userId, client);
        await this.auth.createSessionWithClient(
          actor.userId,
          actor.schoolId,
          reply,
          client,
        );
        await this.audit.record(
          {
            schoolId: actor.schoolId,
            actorUserId: actor.userId,
            action: "auth.password_changed",
            entityType: "user",
            entityId: actor.userId,
          },
          client,
        );
      }
      return updated;
    }, actor.schoolId);
  }
}
