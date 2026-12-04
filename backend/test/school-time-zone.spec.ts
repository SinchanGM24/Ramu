import { describe, expect, it } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { SchoolsController } from "../src/schools/schools.controller";

const request = (role: string) => ({ auth: { role, schoolId: "school-1", userId: "user-1" } }) as never;
describe("school time zone", () => {
  it("validates the zone and updates only the authenticated school", async () => {
    const calls: { sql: string; values: unknown[] }[] = [];
    const client = { query: async (sql: string, values: unknown[]) => { calls.push({ sql, values }); return sql.includes("pg_timezone_names") ? { rowCount: 1, rows: [{}] } : { rowCount: 1, rows: [{ id: "school-1", time_zone: "Asia/Jakarta" }] }; } };
    const db = { transaction: async (fn: (client: unknown) => unknown, schoolId: string) => { expect(schoolId).toBe("school-1"); return fn(client); } };
    const audit = { record: async () => undefined };
    const controller = new SchoolsController(new AuthService({} as never), db as never, audit as never, {} as never, {} as never);
    await expect(controller.update(request("TEACHER"), { name: "Sekolah", timeZone: "Asia/Jakarta" })).rejects.toThrow();
    await expect(controller.update(request("SCHOOL_ADMIN"), { name: "Sekolah", timeZone: "Invalid/Zone" })).rejects.toThrow("Zona waktu tidak valid");
    await expect(controller.update(request("SCHOOL_ADMIN"), { name: "Sekolah", timeZone: "Asia/Jakarta" })).resolves.toMatchObject({ time_zone: "Asia/Jakarta" });
    expect(calls.at(-1)?.values).toEqual(["Sekolah", null, null, "school-1", "Asia/Jakarta"]);
    expect(calls.at(-1)?.sql).toContain("WHERE id=$4");
  });
});
