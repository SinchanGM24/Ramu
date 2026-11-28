import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const script = resolve(__dirname, "../../scripts/check-production-config.cjs");
const valid = {
  DATABASE_URL: "postgresql://test:synthetic-secret@db.example.test/ramu",
  RATE_LIMIT_REDIS_URL: "rediss://cache.example.test",
  FRONTEND_ORIGIN: "https://ramu.example.test",
  CRON_SECRET: "synthetic-cron-secret-for-test",
  PARENT_ACCESS_CREDENTIAL_KEY: "synthetic-parent-key-for-testing-only",
  PLATFORM_AUTHENTICATOR_KEY: Buffer.alloc(32, 7).toString("base64url"),
  OBJECT_STORAGE_BUCKET: "private-test-bucket",
  OBJECT_STORAGE_REGION: "test-region",
  OBJECT_STORAGE_ACCESS_KEY: "synthetic-access",
  OBJECT_STORAGE_SECRET_KEY: "synthetic-storage-secret",
  VERCEL_SUPPORT_LARGE_REQUEST_BODY: "1",
  TRUST_PROXY: "true",
};

describe("production configuration check", () => {
  it("reports successful format checks without printing credentials", () => {
    const result = spawnSync(process.execPath, [script], { env: valid, encoding: "utf8" });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Format konfigurasi produksi lulus");
    expect(result.stdout + result.stderr).not.toContain("synthetic-storage-secret");
    expect(result.stdout + result.stderr).not.toContain("synthetic-secret");
  });

  it("rejects local endpoints and missing Vercel upload support", () => {
    const result = spawnSync(process.execPath, [script], {
      env: { ...valid, DATABASE_URL: "postgresql://user:password@localhost/ramu", VERCEL_SUPPORT_LARGE_REQUEST_BODY: "" },
      encoding: "utf8",
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("DATABASE_URL bukan alamat produksi");
    expect(result.stderr).toContain("VERCEL_SUPPORT_LARGE_REQUEST_BODY");
    expect(result.stderr).not.toContain("password");
  });
});
