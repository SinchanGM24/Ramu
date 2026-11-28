import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { config } from "dotenv";
import { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { RequestRateLimiter } from "../src/common/request-rate-limiter";
import { PlatformController } from "../src/platform/platform.controller";
import { decryptAuthenticatorSecret } from "../src/platform/authenticator-secrets";
import { totpAt } from "../src/platform/totp";

config({ path: resolve(process.cwd(), ".env") });

describe.skipIf(process.env.DATABASE_TENANT_INTEGRATION_TEST !== "1")("platform authenticator workflow", () => {
  it("enrolls, challenges new browsers, trusts and revokes a browser, then disables 2FA", async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_MIGRATION_URL });
    const client = await pool.connect();
    const previousKey = process.env.PLATFORM_AUTHENTICATOR_KEY;
    const key = randomBytes(32).toString("base64url");
    process.env.PLATFORM_AUTHENTICATOR_KEY = key;
    let clock = Date.now();
    const now = vi.spyOn(Date, "now").mockImplementation(() => clock);
    try {
      await client.query("BEGIN");
      const admin = (await client.query<{ id: string; email: string }>("SELECT u.id,u.email FROM platform_administrators a JOIN users u ON u.id=a.user_id WHERE u.is_active AND NOT EXISTS (SELECT 1 FROM platform_authenticators f WHERE f.user_id=u.id) LIMIT 1")).rows[0];
      if (!admin) throw new Error("Pengujian memerlukan Super Admin lokal aktif yang belum memakai autentikator.");
      const sessionId = (await client.query<{ id: string }>("INSERT INTO platform_sessions(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '1 hour') RETURNING id", [admin.id, randomBytes(32).toString("hex")])).rows[0].id;
      await client.query("SET LOCAL ROLE ramu_app");
      const db = { query: client.query.bind(client) };
      const auth = { requirePlatform: () => ({ userId: admin.id, sessionId, email: admin.email }), verifyPassword: async () => true, createPlatformSession: vi.fn().mockResolvedValue(undefined) };
      const controller = new PlatformController(db as never, auth as never, new RequestRateLimiter({}));
      const request = { ip: "192.0.2.1", headers: { "user-agent": "Browser Uji" }, cookies: {} as Record<string, string> };
      const cookies: Record<string, string> = {};
      const reply = { setCookie: (name: string, value: string) => { cookies[name] = value; } };
      const setup = await controller.authenticatorStart(request as never, { password: "test" });
      const payload = JSON.parse(decryptAuthenticatorSecret(setup.pending, `enroll:${admin.id}:${sessionId}`, key).toString());
      const secret = Buffer.from(payload.secret, "base64url");
      const enrollment = await controller.authenticatorConfirm(request as never, { pending: setup.pending, code: totpAt(secret, Math.floor(clock / 30_000)) }, reply as never);
      expect(enrollment.recoveryCodes).toHaveLength(10);
      expect(enrollment.trustedDevice).toBe(true);
      request.cookies.ramu_platform_device = cookies.ramu_platform_device;
      expect(await controller.login({ email: admin.email, password: "test" }, reply as never, request as never)).toEqual({ ok: true });
      const initialDevices = await controller.authenticatorDevices(request as never) as Array<{ id: string }>;
      expect(initialDevices).toHaveLength(1);
      request.cookies = {};
      auth.createPlatformSession.mockClear();
      expect(await controller.login({ email: admin.email, password: "test" }, reply as never, request as never)).toEqual({ requiresAuthenticator: true });
      expect(auth.createPlatformSession).not.toHaveBeenCalled();
      clock += 30_000;
      expect(await controller.login({ email: admin.email, password: "test", code: totpAt(secret, Math.floor(clock / 30_000)), trustDevice: true }, reply as never, request as never)).toEqual({ ok: true });
      expect(cookies.ramu_platform_device).toBeTruthy();
      request.cookies.ramu_platform_device = cookies.ramu_platform_device;
      request.ip = "198.51.100.4";
      expect(await controller.login({ email: admin.email, password: "test" }, reply as never, request as never)).toEqual({ ok: true });
      const devices = await controller.authenticatorDevices(request as never) as Array<{ id: string }>;
      expect(devices).toHaveLength(2);
      const newDevice = devices.find((device) => device.id !== initialDevices[0].id);
      expect(newDevice).toBeDefined();
      await controller.authenticatorRevokeDevice(request as never, newDevice!.id);
      expect(await controller.login({ email: admin.email, password: "test" }, reply as never, request as never)).toEqual({ requiresAuthenticator: true });
      expect(await controller.login({ email: admin.email, password: "test", code: enrollment.recoveryCodes[0] }, reply as never, request as never)).toEqual({ ok: true, recoveryUsed: true });
      await expect(controller.login({ email: admin.email, password: "test", code: enrollment.recoveryCodes[0] }, reply as never, request as never)).rejects.toThrow();
      clock += 30_000;
      await controller.authenticatorDisable(request as never, { password: "test", code: totpAt(secret, Math.floor(clock / 30_000)) });
      expect(await controller.authenticatorStatus(request as never)).toEqual({ enabled: false, configured: true });
      expect(await controller.login({ email: admin.email, password: "test" }, reply as never, request as never)).toEqual({ ok: true });
    } finally {
      now.mockRestore();
      if (previousKey === undefined) delete process.env.PLATFORM_AUTHENTICATOR_KEY; else process.env.PLATFORM_AUTHENTICATOR_KEY = previousKey;
      await client.query("ROLLBACK");
      client.release();
      await pool.end();
    }
  });
});
