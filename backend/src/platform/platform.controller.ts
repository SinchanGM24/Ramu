import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { randomInt } from "crypto";
import { ensureDefaultTkFramework } from "../assessment/ensure-default-tk-framework";
import { AuthService } from "../auth/auth.service";
import { passwordSchema } from "../auth/password-policy";
import { beginAuthenticatorEnrollment, confirmAuthenticatorEnrollment } from "./authenticator-enrollment";
import { verifyPlatformAuthenticator } from "./authenticator-verification";
import { isKnownPlatformDevice } from "./trusted-device-policy";
import { newTrustedDeviceToken, trustedDeviceCookie, trustedDeviceLabel, trustedDeviceTokenHash } from "./trusted-device";
import { DatabaseService } from "../database/database.service";
import { assertTimeZone } from "../common/local-date";
import {
  rateLimitFingerprint,
  RequestRateLimiter,
} from "../common/request-rate-limiter";

const pageSize = 15;
const loginWindowMs = 15 * 60_000;

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  code: z.string().max(64).optional(),
  trustDevice: z.boolean().optional(),
});
const platformProfileSchema = z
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
const createTenantSchema = z.object({
  schoolName: z.string().trim().min(2).max(160),
  address: z.string().trim().max(1_000).optional(),
  phone: z.string().trim().max(40).optional(),
  adminName: z.string().trim().min(2).max(120),
  adminEmail: z.string().trim().email().max(320),
  timeZone: z.string().trim().min(1).max(100).optional(),
});
const tenantAdminPasswordSchema = z
  .object({
    password: passwordSchema,
    passwordConfirmation: passwordSchema,
  })
  .refine((input) => input.password === input.passwordConfirmation, {
    path: ["passwordConfirmation"],
    message: "Konfirmasi kata sandi baru tidak sama.",
  });
const optionalQueryValue = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (value) => (value === "" ? undefined : value),
    schema.optional(),
  );
const pagingSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  query: z.string().trim().max(160).optional().default(""),
  status: optionalQueryValue(z.enum(["ACTIVE", "SUSPENDED"])),
  schoolId: optionalQueryValue(z.string().guid()),
  role: optionalQueryValue(z.enum(["SCHOOL_ADMIN", "TEACHER", "PRINCIPAL"])),
});

const temporaryPassword = () => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let password: string;
  do {
    password = Array.from({ length: 12 }, () => alphabet[randomInt(alphabet.length)]).join("");
  } while (!passwordSchema.safeParse(password).success);
  return password;
};

@Controller("platform")
export class PlatformController {
  constructor(
    private readonly db: DatabaseService,
    private readonly auth: AuthService,
    private readonly rateLimiter: RequestRateLimiter = new RequestRateLimiter(),
  ) {}

  @Post("auth/login")
  @HttpCode(200)
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Req() request: FastifyRequest = {} as FastifyRequest,
  ) {
    const input = loginSchema.parse(body);
    const fingerprint = rateLimitFingerprint(request.ip ?? "unknown");
    await this.rateLimiter.assert({
      key: `platform-login:${fingerprint}`,
      limit: 10,
      windowMs: loginWindowMs,
    });
    const account = await this.db.query<{
      id: string;
      password_hash: string;
      is_active: boolean;
    }>(
      `SELECT account.id, account.password_hash, account.is_active
       FROM users account
       JOIN platform_administrators administrator ON administrator.user_id=account.id
       WHERE lower(account.email)=lower($1)`,
      [input.email],
    );
    const user = account.rows[0];
    if (
      !user ||
      !user.is_active ||
      !(await this.auth.verifyPassword(user.password_hash, input.password))
    )
      throw new UnauthorizedException("Email atau kata sandi platform salah");
    let recoveryUsed = false;
    const encrypted = await this.db.query<{ ciphertext: string | null }>("SELECT platform_authenticator_ciphertext($1) AS ciphertext", [user.id]);
    const ciphertext = encrypted.rows[0]?.ciphertext;
    if (ciphertext) {
      const trusted = await isKnownPlatformDevice({ userId: user.id, token: request.cookies?.[trustedDeviceCookie], store: {
        isTrusted: async (id, hash) => (await this.db.query<{ ok: boolean }>("SELECT platform_is_trusted_device($1,$2) AS ok", [id, hash])).rows[0].ok,
      } });
      if (!trusted) {
        if (!input.code) return { requiresAuthenticator: true };
        const verified = await this.verifyAuthenticator(user.id, request.ip ?? "unknown", input.code);
        if (!verified) throw new UnauthorizedException("Kode autentikator atau kode pemulihan tidak valid.");
        recoveryUsed = verified === "recovery";
        if (input.trustDevice) {
          const token = newTrustedDeviceToken();
          const label = trustedDeviceLabel(typeof request.headers?.["user-agent"] === "string" ? request.headers["user-agent"] : undefined);
          await this.db.query("SELECT platform_add_trusted_device($1,$2,$3)", [user.id, trustedDeviceTokenHash(token), label]);
          reply.setCookie(trustedDeviceCookie, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 2147483647 });
        }
      }
    }
    await this.auth.createPlatformSession(user.id, reply);
    return recoveryUsed ? { ok: true, recoveryUsed: true } : { ok: true };
  }

  private async verifyAuthenticator(userId: string, ip: string, code: string) {
    return verifyPlatformAuthenticator({ userId, ip, code, encryptionKey: process.env.PLATFORM_AUTHENTICATOR_KEY, limiter: this.rateLimiter,
      store: {
        getCiphertext: async (id) => (await this.db.query<{ ciphertext: string | null }>("SELECT platform_authenticator_ciphertext($1) AS ciphertext", [id])).rows[0]?.ciphertext ?? null,
        consumeCounter: async (id, value, counter) => (await this.db.query<{ ok: boolean }>("SELECT platform_consume_authenticator_counter($1,$2,$3) AS ok", [id, value, counter])).rows[0].ok,
        consumeRecoveryCode: async (id, hash) => (await this.db.query<{ ok: boolean }>("SELECT platform_consume_recovery_code($1,$2) AS ok", [id, hash])).rows[0].ok,
      },
    });
  }

  private async verifyCurrentPassword(userId: string, password: string) {
    const result = await this.db.query<{ password_hash: string }>("SELECT password_hash FROM users WHERE id=$1", [userId]);
    if (!result.rows[0] || !await this.auth.verifyPassword(result.rows[0].password_hash, password)) throw new UnauthorizedException("Kata sandi saat ini tidak sesuai.");
  }

  @Get("authenticator")
  async authenticatorStatus(@Req() request: FastifyRequest) {
    const actor = this.auth.requirePlatform(request);
    const result = await this.db.query<{ ciphertext: string | null }>("SELECT platform_authenticator_ciphertext($1) AS ciphertext", [actor.userId]);
    return { enabled: Boolean(result.rows[0]?.ciphertext), configured: Boolean(process.env.PLATFORM_AUTHENTICATOR_KEY) };
  }

  @Post("authenticator/start")
  async authenticatorStart(@Req() request: FastifyRequest, @Body() body: unknown) {
    const actor = this.auth.requirePlatform(request);
    const input = z.object({ password: z.string().min(1).max(128) }).parse(body);
    await this.rateLimiter.assert({ key: `platform-setup:${rateLimitFingerprint(actor.userId)}`, limit: 8, windowMs: loginWindowMs });
    await this.verifyCurrentPassword(actor.userId, input.password);
    const status = await this.authenticatorStatus(request);
    if (status.enabled) throw new ConflictException("Autentikator sudah aktif.");
    if (!status.configured) throw new BadRequestException("Kunci keamanan autentikator belum dikonfigurasi.");
    return beginAuthenticatorEnrollment({ userId: actor.userId, sessionId: actor.sessionId, email: actor.email, encryptionKey: process.env.PLATFORM_AUTHENTICATOR_KEY });
  }

  @Post("authenticator/confirm")
  async authenticatorConfirm(@Req() request: FastifyRequest, @Body() body: unknown, @Res({ passthrough: true }) reply: FastifyReply) {
    const actor = this.auth.requirePlatform(request);
    const input = z.object({ pending: z.string().min(1).max(4096), code: z.string().regex(/^\d{6}$/) }).parse(body);
    await this.rateLimiter.assert({ key: `platform-setup-confirm:${rateLimitFingerprint(actor.userId)}`, limit: 8, windowMs: loginWindowMs });
    let result;
    try {
      result = await confirmAuthenticatorEnrollment({ userId: actor.userId, sessionId: actor.sessionId, pending: input.pending, code: input.code, encryptionKey: process.env.PLATFORM_AUTHENTICATOR_KEY,
        save: async (id, value, counter, hashes) => (await this.db.query<{ ok: boolean }>("SELECT platform_enroll_authenticator($1,$2,$3,$4,$5) AS ok", [id, actor.sessionId, value, counter, hashes])).rows[0].ok });
    } catch (error) {
      if (error instanceof Error && /authenticat|decrypt|unsupported/i.test(error.message)) throw new BadRequestException("Penyiapan tidak berlaku. Mulai kembali.");
      throw error;
    }
    if (!result) throw new BadRequestException("Kode salah, penyiapan kedaluwarsa, atau autentikator sudah aktif.");
    // Recovery codes must still be delivered if registering the current browser fails.
    let trustedDevice = false;
    try {
      const token = newTrustedDeviceToken();
      const label = trustedDeviceLabel(typeof request.headers?.["user-agent"] === "string" ? request.headers["user-agent"] : undefined);
      await this.db.query("SELECT platform_add_trusted_device($1,$2,$3)", [actor.userId, trustedDeviceTokenHash(token), label]);
      reply.setCookie(trustedDeviceCookie, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 2147483647 });
      trustedDevice = true;
    } catch {
      // The user can still register the browser on the next successful login.
    }
    return { ...result, trustedDevice };
  }

  @Post("authenticator/disable")
  async authenticatorDisable(@Req() request: FastifyRequest, @Body() body: unknown) {
    const actor = this.auth.requirePlatform(request);
    const input = z.object({ password: z.string().min(1).max(128), code: z.string().min(1).max(64) }).parse(body);
    await this.rateLimiter.assert({ key: `platform-disable:${rateLimitFingerprint(actor.userId)}`, limit: 8, windowMs: loginWindowMs });
    await this.verifyCurrentPassword(actor.userId, input.password);
    if (!await this.verifyAuthenticator(actor.userId, request.ip ?? "unknown", input.code)) throw new UnauthorizedException("Kode autentikator atau kode pemulihan tidak valid.");
    await this.db.query("SELECT platform_disable_authenticator($1)", [actor.userId]);
    return { ok: true };
  }

  @Get("authenticator/devices")
  async authenticatorDevices(@Req() request: FastifyRequest) {
    const actor = this.auth.requirePlatform(request);
    return (await this.db.query("SELECT * FROM platform_list_trusted_devices($1)", [actor.userId])).rows;
  }

  @Post("authenticator/devices/:id/revoke")
  async authenticatorRevokeDevice(@Req() request: FastifyRequest, @Param("id") id: string) {
    const actor = this.auth.requirePlatform(request);
    const result = await this.db.query<{ ok: boolean }>("SELECT platform_revoke_trusted_device($1,$2) AS ok", [actor.userId, z.string().guid().parse(id)]);
    if (!result.rows[0]?.ok) throw new NotFoundException("Perangkat tidak ditemukan.");
    return { ok: true };
  }

  @Post("auth/logout")
  @HttpCode(204)
  async logout(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.auth.logoutPlatform(request, reply);
  }

  @Get("auth/session")
  session(@Req() request: FastifyRequest) {
    const actor = this.auth.requirePlatform(request);
    return {
      userId: actor.userId,
      email: actor.email,
      role: "SUPER_ADMIN" as const,
      mustChangePassword: actor.mustChangePassword,
    };
  }

  @Get("profile")
  async profile(@Req() request: FastifyRequest) {
    const actor = this.auth.requirePlatform(request);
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
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const actor = this.auth.requirePlatform(request);
    const input = platformProfileSchema.parse(body);
    return this.db.transaction(async (client) => {
      let passwordHash: string | null = null;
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
          "UPDATE users SET name=$2,phone=$3,password_hash=COALESCE($4,password_hash),updated_at=now() WHERE id=$1 RETURNING id,name,email,phone",
          [actor.userId, input.name, input.phone || null, passwordHash],
        )
      ).rows[0];
      if (input.password) {
        await this.auth.revokeAllPlatformSessions(actor.userId, client);
        await this.auth.createPlatformSession(actor.userId, reply, client);
        await client.query(
          "UPDATE users SET must_change_password=false WHERE id=$1",
          [actor.userId],
        );
        await client.query("SELECT platform_record_self_password_change($1)", [
          actor.userId,
        ]);
      }
      return updated;
    });
  }

  @Get("overview")
  async overview(@Req() request: FastifyRequest) {
    const actor = this.auth.requirePlatform(request);
    const result = await this.db.query<{ overview: unknown }>(
      "SELECT platform_overview($1) AS overview",
      [actor.userId],
    );
    return result.rows[0]?.overview;
  }

  @Get("tenants")
  async tenants(@Req() request: FastifyRequest, @Query() query: unknown) {
    const actor = this.auth.requirePlatform(request);
    const input = pagingSchema.parse(query);
    const rows = await this.db.query<PlatformTenantRow>(
      "SELECT * FROM platform_list_tenants($1,$2,$3,$4,$5)",
      [
        actor.userId,
        input.query,
        input.status ?? "",
        pageSize,
        (input.page - 1) * pageSize,
      ],
    );
    return paginated(rows.rows, input.page);
  }

  @Get("tenants/:id")
  async tenant(@Req() request: FastifyRequest, @Param("id") id: string) {
    const actor = this.auth.requirePlatform(request);
    const parsedId = z.string().guid().parse(id);
    const result = await this.db.query<{ tenant: unknown }>(
      "SELECT platform_tenant_detail($1,$2) AS tenant",
      [actor.userId, parsedId],
    );
    if (!result.rows[0]?.tenant)
      throw new NotFoundException("Tenant tidak ditemukan");
    return result.rows[0].tenant;
  }

  @Post("tenants")
  async createTenant(@Req() request: FastifyRequest, @Body() body: unknown) {
    const actor = this.auth.requirePlatform(request);
    const input = createTenantSchema.parse(body);
    const password = temporaryPassword();
    const passwordHash = await this.auth.hashPassword(password);
    try {
      return await this.db.transaction(async (client) => {
        if (input.timeZone) await assertTimeZone(client, input.timeZone);
        const created = await client.query<{
          school_id: string;
          admin_user_id: string;
        }>("SELECT * FROM platform_create_tenant($1,$2,$3,$4,$5,$6,$7)", [
          actor.userId,
          input.schoolName,
          input.adminName,
          input.adminEmail,
          passwordHash,
          input.address ?? "",
          input.phone ?? "",
        ]);
        const tenant = created.rows[0];
        if (!tenant) throw new Error("Tenant tidak dapat dibuat");
        await client.query("SELECT set_config('app.school_id', $1, true)", [
          tenant.school_id,
        ]);
        if (input.timeZone) await client.query("UPDATE schools SET time_zone=$2 WHERE id=$1", [tenant.school_id, input.timeZone]);
        await ensureDefaultTkFramework(client, tenant.school_id);
        return {
          schoolId: tenant.school_id,
          adminUserId: tenant.admin_user_id,
          temporaryPassword: password,
        };
      });
    } catch (error) {
      if (error instanceof Error && /Email sudah digunakan/.test(error.message))
        throw new ConflictException("Email sudah digunakan oleh akun lain");
      throw error;
    }
  }

  @Patch("tenants/:id/status")
  @HttpCode(204)
  async tenantStatus(
    @Req() request: FastifyRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const actor = this.auth.requirePlatform(request);
    const input = z
      .object({ status: z.enum(["ACTIVE", "SUSPENDED"]) })
      .parse(body);
    await this.db.query("SELECT platform_set_tenant_status($1,$2,$3)", [
      actor.userId,
      z.string().guid().parse(id),
      input.status,
    ]);
  }

  @Patch("tenants/:id/admin/:adminUserId/password")
  @HttpCode(204)
  async updateTenantAdminPassword(
    @Req() request: FastifyRequest,
    @Param("id") id: string,
    @Param("adminUserId") adminUserId: string,
    @Body() body: unknown,
  ) {
    const actor = this.auth.requirePlatform(request);
    const input = tenantAdminPasswordSchema.parse(body);
    const schoolId = z.string().guid().parse(id);
    const parsedAdminUserId = z.string().guid().parse(adminUserId);
    const passwordHash = await this.auth.hashPassword(input.password);
    await this.db.query(
      "SELECT platform_set_tenant_admin_password($1,$2,$3,$4)",
      [actor.userId, schoolId, parsedAdminUserId, passwordHash],
    );
  }

  @Get("accounts")
  async accounts(@Req() request: FastifyRequest, @Query() query: unknown) {
    const actor = this.auth.requirePlatform(request);
    const input = pagingSchema.parse(query);
    const rows = await this.db.query<PlatformAccountRow>(
      "SELECT * FROM platform_list_accounts($1,$2,$3,$4,$5,$6,$7)",
      [
        actor.userId,
        input.query,
        input.status ?? "",
        input.schoolId ?? null,
        input.role ?? "",
        pageSize,
        (input.page - 1) * pageSize,
      ],
    );
    return paginated(rows.rows, input.page);
  }

  @Patch("accounts/:id/status")
  @HttpCode(204)
  async accountStatus(
    @Req() request: FastifyRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const actor = this.auth.requirePlatform(request);
    const input = z.object({ isActive: z.boolean() }).parse(body);
    await this.db.query("SELECT platform_set_account_status($1,$2,$3)", [
      actor.userId,
      z.string().guid().parse(id),
      input.isActive,
    ]);
  }

  @Post("accounts/:id/revoke-sessions")
  @HttpCode(204)
  async revokeSessions(
    @Req() request: FastifyRequest,
    @Param("id") id: string,
  ) {
    const actor = this.auth.requirePlatform(request);
    await this.db.query("SELECT platform_revoke_account_sessions($1,$2)", [
      actor.userId,
      z.string().guid().parse(id),
    ]);
  }
}

type PlatformTenantRow = {
  id: string;
  name: string;
  slug: string;
  tenant_status: "ACTIVE" | "SUSPENDED";
  created_at: string;
  admin_name: string | null;
  admin_email: string | null;
  student_count: number;
  account_count: number;
  subscription_plan: string | null;
  subscription_status: string | null;
  total_count: number;
};
type PlatformAccountRow = {
  id: string;
  name: string;
  email: string;
  school_id: string;
  school_name: string;
  role: "SCHOOL_ADMIN" | "TEACHER" | "PRINCIPAL";
  is_active: boolean;
  created_at: string;
  total_count: number;
};
function paginated<T extends { total_count: number }>(rows: T[], page: number) {
  return {
    data: rows.map(({ total_count: _totalCount, ...row }) => row),
    total: rows[0]?.total_count ?? 0,
    page,
    pageSize,
  };
}
