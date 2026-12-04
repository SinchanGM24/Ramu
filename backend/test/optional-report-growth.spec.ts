import { describe, expect, it } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { SemesterDataController } from "../src/reports/semester-data.controller";
import { getReportCompleteness } from "../src/reports/report-completeness";

const request = { auth: { userId: "admin-1", schoolId: "school-1", role: "SCHOOL_ADMIN", email: "admin@example.test", sessionId: "session-1" } } as never;

describe("optional report growth", () => {
  it("saves attendance without requiring any growth measurements", async () => {
    const queries: Array<{ sql: string; values?: unknown[] }> = [];
    const client = { query: async (sql: string, values?: unknown[]) => {
      queries.push({ sql, values });
      if (sql.startsWith("SELECT student_id")) return { rows: [{ student_id: "student-1", semester_id: "semester-1", status: "DRAFT" }] };
      if (sql.includes("INSERT INTO attendance_summaries")) return { rows: [{ id: "attendance-1" }] };
      return { rows: [] };
    } };
    const db = { transaction: async (callback: (input: typeof client) => Promise<unknown>, schoolId: string) => { expect(schoolId).toBe("school-1"); return callback(client); } };
    const controller = new SemesterDataController(new AuthService({} as never), db as never, { record: async () => undefined } as never);
    await expect(controller.save(request, "report-1", { sickDays: 0, permissionDays: 0, unexcusedDays: 0 })).resolves.toEqual({ id: "attendance-1" });
    expect(queries.find((query) => query.sql.includes("INSERT INTO growth_records"))?.values).toEqual(["school-1", "student-1", "semester-1", null, null, null]);
    expect(queries[0].sql).toContain("school_id=$2 FOR UPDATE");
    expect(queries[0].values).toEqual(["report-1", "school-1"]);
  });

  it.each(["SUBMITTED", "APPROVED", "PUBLISHED"])("does not save after the report is %s", async (status) => {
    const queries: string[] = [];
    const client = { query: async (sql: string) => { queries.push(sql); return { rows: [{ student_id: "student-1", semester_id: "semester-1", status }] }; } };
    const db = { transaction: async (callback: (input: typeof client) => Promise<unknown>) => callback(client) };
    const controller = new SemesterDataController(new AuthService({} as never), db as never, { record: async () => undefined } as never);
    await expect(controller.save(request, "report-1", { sickDays: 0, permissionDays: 0, unexcusedDays: 0 })).rejects.toThrow("Data raport tidak dapat diubah");
    expect(queries.some((sql) => sql.includes("INSERT INTO"))).toBe(false);
  });

  it("rejects a report outside the current school", async () => {
    const client = { query: async () => ({ rows: [] }) };
    const db = { transaction: async (callback: (input: typeof client) => Promise<unknown>) => callback(client) };
    const controller = new SemesterDataController(new AuthService({} as never), db as never, { record: async () => undefined } as never);
    await expect(controller.save(request, "other-school-report", { sickDays: 0, permissionDays: 0, unexcusedDays: 0 })).rejects.toThrow("Raport tidak ditemukan");
  });

  it("considers attendance sufficient when assessments and narratives are complete", async () => {
    const queries: string[] = [];
    const client = { query: async (sql: string) => { queries.push(sql); return { rows: sql.includes("attendance_summaries") ? [{ ready: true }] : [] }; } };
    const result = await getReportCompleteness(client as never, { id: "report-1", studentId: "student-1", semesterId: "semester-1", schoolId: "school-1" });
    expect(result.complete).toBe(true);
    expect(result.missingSemesterData).toBe(false);
    expect(queries.some((sql) => sql.includes("growth_records"))).toBe(false);
  });
});
