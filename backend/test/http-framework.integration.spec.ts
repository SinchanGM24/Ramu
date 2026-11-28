import "reflect-metadata";
import { resolve } from "node:path";
import { config } from "dotenv";
import { describe, expect, it } from "vitest";
import { vi } from "vitest";
import sharp from "sharp";
// Use tsc output so Nest receives the decorator metadata used in production.
// Run `npm run build -w backend` before the opt-in integration suite.
const { createHttpApplication } = require("../dist/http/app-factory") as typeof import("../src/http/app-factory");
const { AuthService } = require("../dist/auth/auth.service") as typeof import("../src/auth/auth.service");
const { DatabaseService } = require("../dist/database/database.service") as typeof import("../src/database/database.service");
const { AuditService } = require("../dist/audit/audit.service") as typeof import("../src/audit/audit.service");
const { ReportPdfService } = require("../dist/files/report-pdf.service") as typeof import("../src/files/report-pdf.service");

config({ path: resolve(process.cwd(), ".env") });

describe.skipIf(process.env.DATABASE_TENANT_INTEGRATION_TEST !== "1")("HTTP framework compatibility", () => {
  it("starts the application and preserves protected routes, origin checks and health", async () => {
    const app = await createHttpApplication();
    try {
      const fastify = app.getHttpAdapter().getInstance();
      const health = await fastify.inject({ method: "GET", url: "/api/health" });
      expect(health.statusCode).toBe(200);
      const profile = await fastify.inject({ method: "GET", url: "/api/platform/authenticator" });
      expect(profile.statusCode).toBe(401);
      const dashboard = await fastify.inject({ method: "GET", url: "/api/dashboard/summary" });
      expect(dashboard.statusCode).toBe(401);
      for (const url of ["/api/dashboard/summary/", "/api//dashboard/summary", "/api/dashboard%2Fsummary", "/api/platform/authenticator/"]) {
        const response = await fastify.inject({ method: "GET", url });
        expect([400, 401, 404]).toContain(response.statusCode);
      }
      const head = await fastify.inject({ method: "HEAD", url: "/api/dashboard/summary" });
      expect([401, 404, 405]).toContain(head.statusCode);
      const upload = await fastify.inject({ method: "POST", url: "/api/schools/current/logo", headers: { "content-type": "multipart/form-data; boundary=test" }, payload: "--test--\r\n" });
      expect(upload.statusCode).toBe(401);
      const origin = await fastify.inject({ method: "POST", url: "/api/platform/auth/logout", headers: { cookie: "ramu_platform_session=invalid", origin: "https://tidak-dikenal.example" } });
      expect(origin.statusCode).toBe(403);
      const preflight = await fastify.inject({ method: "OPTIONS", url: "/api/platform/auth/login", headers: { origin: "http://localhost:3001", "access-control-request-method": "POST" } });
      expect(preflight.statusCode).toBe(204);

      const auth = app.get(AuthService);
      vi.spyOn(auth, "attach").mockImplementation(async (request) => {
        request.auth = { userId: "user-test", schoolId: "school-test", role: "SCHOOL_ADMIN", email: "admin@example.test", sessionId: "session-test", mustChangePassword: false };
      });
      vi.spyOn(app.get(ReportPdfService), "storeSchoolLogo").mockResolvedValue("test/logo.jpg");
      vi.spyOn(app.get(AuditService), "record").mockResolvedValue(undefined);
      vi.spyOn(app.get(DatabaseService), "transaction").mockImplementation(async (callback) => callback({ query: async () => ({ rows: [{ id: "school-test", name: "Sekolah Uji", has_logo: true }] }) } as never));
      const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#ffffff" } }).png().toBuffer();
      const boundary = "ramu-test-boundary";
      const multipart = Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="logo.png"\r\nContent-Type: image/png\r\n\r\n`), png, Buffer.from(`\r\n--${boundary}--\r\n`)]);
      const authorizedUpload = await fastify.inject({ method: "POST", url: "/api/schools/current/logo", headers: { "content-type": `multipart/form-data; boundary=${boundary}` }, payload: multipart });
      expect(authorizedUpload.statusCode).toBe(201);
      expect(authorizedUpload.json()).toMatchObject({ id: "school-test", has_logo: true });
    } finally {
      vi.restoreAllMocks();
      await app.close();
    }
  }, 30_000);
});
