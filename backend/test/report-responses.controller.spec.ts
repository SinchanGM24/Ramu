import { describe, expect, it } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { ReportResponsesController } from "../src/reports/report-responses.controller";

const actor = (role: string) => ({ auth: { userId: "teacher", schoolId: "school", role, email: "test@example.test", sessionId: "session" } }) as never;

describe("report responses authorization", () => {
  it("scopes lists to the school and restricts teachers to assigned classes", async () => {
    const calls: { sql: string; values: unknown[] }[] = [];
    const client = { query: async (sql: string, values: unknown[]) => { calls.push({ sql, values }); return { rows: sql.includes("count(*)") ? [{ total: 0 }] : [] }; } };
    const db = { transaction: async (fn: (client: unknown) => unknown, school: string) => { expect(school).toBe("school"); return fn(client); } };
    const controller = new ReportResponsesController(new AuthService({} as never), db as never);
    for (const role of ["TEACHER", "SCHOOL_ADMIN", "PRINCIPAL"]) {
      calls.length = 0;
      await controller.list(actor(role), {});
      expect(calls[0].sql).toContain("response.school_id=$1");
      expect(calls[0].sql).toContain("assignment.teacher_user_id=$2");
      expect(calls[0].values[0]).toBe("school");
      expect(calls[0].values[1]).toBe(role === "TEACHER" ? "teacher" : null);
    }
    await expect(controller.list(actor("SUPER_ADMIN"), {})).rejects.toThrow();
  });

  it("rejects a teacher without an assignment before reading a response", async () => {
    const client = { query: async () => ({ rowCount: 0, rows: [] }) };
    const db = { transaction: async (fn: (client: unknown) => unknown) => fn(client) };
    const controller = new ReportResponsesController(new AuthService({} as never), db as never);
    await expect(controller.detail(actor("TEACHER"), "report")).rejects.toThrow();
    await expect(controller.detail(actor("SCHOOL_ADMIN"), "other-school-report")).rejects.toThrow("Raport tidak ditemukan");
  });
});
