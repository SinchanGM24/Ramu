import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { config } from "dotenv";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";

config({ path: resolve(process.cwd(), ".env") });

describe.skipIf(process.env.DATABASE_TENANT_INTEGRATION_TEST !== "1")("platform authenticator storage", () => {
  it("creates private storage without changing existing accounts", async () => {
    if (!process.env.DATABASE_MIGRATION_URL) throw new Error("DATABASE_MIGRATION_URL wajib diatur");
    const pool = new Pool({ connectionString: process.env.DATABASE_MIGRATION_URL });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const before = await client.query("SELECT count(*)::int AS count FROM users");
      const exists = await client.query<{ name: string | null }>("SELECT to_regclass('public.platform_authenticators')::text AS name");
      if (!exists.rows[0].name) {
        const sql = await readFile(resolve(process.cwd(), "src/database/migrations/052_platform_authenticator_storage.sql"), "utf8");
        await client.query(sql);
      }
      const functionExists = await client.query<{ name: string | null }>("SELECT to_regprocedure('public.platform_consume_recovery_code(uuid,text)')::text AS name");
      if (!functionExists.rows[0].name) {
        const sql = await readFile(resolve(process.cwd(), "src/database/migrations/053_platform_authenticator_atomic_use.sql"), "utf8");
        await client.query(sql);
      }
      const deviceTable = await client.query<{ name: string | null }>("SELECT to_regclass('public.platform_trusted_devices')::text AS name");
      if (!deviceTable.rows[0].name) {
        for (const name of ["054_platform_trusted_devices.sql", "055_trusted_device_network_optional.sql", "056_trusted_device_no_expiry.sql"]) {
          await client.query(await readFile(resolve(process.cwd(), "src/database/migrations", name), "utf8"));
        }
      } else {
        await client.query(await readFile(resolve(process.cwd(), "src/database/migrations/055_trusted_device_network_optional.sql"), "utf8"));
        await client.query(await readFile(resolve(process.cwd(), "src/database/migrations/056_trusted_device_no_expiry.sql"), "utf8"));
      }
      const deviceColumns = await client.query<{ column_name: string; is_nullable: string }>("SELECT column_name,is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name='platform_trusted_devices' AND column_name IN ('expires_at','ip_fingerprint') ORDER BY column_name");
      expect(deviceColumns.rows).toEqual([{ column_name: "expires_at", is_nullable: "YES" }, { column_name: "ip_fingerprint", is_nullable: "YES" }]);
      const privileges = await client.query<{ secrets: boolean; codes: boolean }>(
        "SELECT has_table_privilege('ramu_app','public.platform_authenticators','SELECT, INSERT, UPDATE, DELETE') AS secrets, has_table_privilege('ramu_app','public.platform_recovery_codes','SELECT, INSERT, UPDATE, DELETE') AS codes",
      );
      expect(privileges.rows[0]).toEqual({ secrets: false, codes: false });
      const functionPrivileges = await client.query<{ counter: boolean; recovery: boolean }>(
        "SELECT has_function_privilege('ramu_app','public.platform_consume_authenticator_counter(uuid,text,bigint)','EXECUTE') AS counter, has_function_privilege('ramu_app','public.platform_consume_recovery_code(uuid,text)','EXECUTE') AS recovery",
      );
      const alreadyEnabled = await client.query<{ name: string | null }>("SELECT to_regprocedure('public.platform_authenticator_ciphertext(uuid)')::text AS name");
      expect(functionPrivileges.rows[0]).toEqual({ counter: Boolean(alreadyEnabled.rows[0].name), recovery: Boolean(alreadyEnabled.rows[0].name) });
      const admin = await client.query<{ user_id: string }>(
        "SELECT a.user_id FROM platform_administrators a JOIN users u ON u.id=a.user_id AND u.is_active WHERE NOT EXISTS (SELECT 1 FROM platform_authenticators t WHERE t.user_id=a.user_id) LIMIT 1",
      );
      if (admin.rows[0]) {
        const userId = admin.rows[0].user_id;
        const recoveryHash = "a".repeat(64);
        await client.query("INSERT INTO platform_authenticators(user_id,secret_ciphertext,last_accepted_counter) VALUES($1,'encrypted-test',100)", [userId]);
        await client.query("INSERT INTO platform_recovery_codes(user_id,code_hash) VALUES($1,$2)", [userId, recoveryHash]);
        const counter = async (value: number, ciphertext = "encrypted-test") => (await client.query<{ ok: boolean }>("SELECT platform_consume_authenticator_counter($1,$2,$3) AS ok", [userId, ciphertext, value])).rows[0].ok;
        expect(await counter(101, "old-secret")).toBe(false);
        expect(await counter(101)).toBe(true);
        expect(await counter(101)).toBe(false);
        expect(await counter(100)).toBe(false);
        const recovery = async () => (await client.query<{ ok: boolean }>("SELECT platform_consume_recovery_code($1,$2) AS ok", [userId, recoveryHash])).rows[0].ok;
        expect(await recovery()).toBe(true);
        expect(await recovery()).toBe(false);
        const audit = await client.query<{ count: number }>("SELECT count(*)::int AS count FROM platform_audit_logs WHERE actor_user_id=$1 AND action='platform.recovery_code_used'", [userId]);
        expect(audit.rows[0].count).toBe(1);
      }
      const operations = await client.query<{ name: string | null }>("SELECT to_regprocedure('public.platform_enroll_authenticator(uuid,text,bigint,text[])')::text AS name");
      if (!operations.rows[0].name) {
        await client.query(await readFile(resolve(process.cwd(), "src/database/migrations/057_platform_authenticator_operations.sql"), "utf8"));
      }
      const sessionOperation = await client.query<{ name: string | null }>("SELECT to_regprocedure('public.platform_enroll_authenticator(uuid,uuid,text,bigint,text[])')::text AS name");
      if (!sessionOperation.rows[0].name) {
        await client.query(await readFile(resolve(process.cwd(), "src/database/migrations/058_platform_authenticator_session_revoke.sql"), "utf8"));
      }
      if (admin.rows[0]) {
        const userId = admin.rows[0].user_id;
        const deviceHash = "b".repeat(64);
        const sessionId = (await client.query<{ id: string }>("INSERT INTO platform_sessions(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '1 hour') RETURNING id", [userId, "c".repeat(64)])).rows[0].id;
        await client.query("SET LOCAL ROLE ramu_app");
        const lookup = async () => (await client.query<{ ok: boolean }>("SELECT platform_is_trusted_device($1,$2) AS ok", [userId, deviceHash])).rows[0].ok;
        expect(await lookup()).toBe(false);
        await client.query("SELECT platform_add_trusted_device($1,$2,$3)", [userId, deviceHash, "Browser uji"]);
        expect(await lookup()).toBe(true);
        const devices = await client.query<{ id: string }>("SELECT id FROM platform_list_trusted_devices($1)", [userId]);
        expect(devices.rows).toHaveLength(1);
        expect((await client.query<{ ok: boolean }>("SELECT platform_revoke_trusted_device($1,$2) AS ok", [userId, devices.rows[0].id])).rows[0].ok).toBe(true);
        expect(await lookup()).toBe(false);
        expect((await client.query<{ ok: boolean }>("SELECT platform_disable_authenticator($1) AS ok", [userId])).rows[0].ok).toBe(true);
        const hashes = Array.from({ length: 10 }, (_, i) => i.toString(16).padStart(64, "0"));
        expect((await client.query<{ ok: boolean }>("SELECT platform_enroll_authenticator($1,$2,$3,$4,$5) AS ok", [userId, sessionId, "encrypted-test", 102, hashes])).rows[0].ok).toBe(true);
        expect((await client.query<{ ok: boolean }>("SELECT platform_enroll_authenticator($1,$2,$3,$4,$5) AS ok", [userId, sessionId, "encrypted-test", 102, hashes])).rows[0].ok).toBe(false);
        await client.query("RESET ROLE");
      }
      const after = await client.query("SELECT count(*)::int AS count FROM users");
      expect(after.rows).toEqual(before.rows);
    } finally {
      await client.query("ROLLBACK");
      client.release();
      await pool.end();
    }
  });
});
