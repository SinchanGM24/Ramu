import { describe, expect, it, vi } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { ReportsController } from "../src/reports/reports.controller";
import { ReportWorkspaceController } from "../src/reports/report-workspace.controller";

vi.mock("../src/assessment/age-template", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/assessment/age-template")>();
  return { ...original, ensureAgeTemplate: vi.fn(async () => "framework-id") };
});

const request = { auth: { role: "SCHOOL_ADMIN", schoolId: "school-a", userId: "admin", email: "a@example.test", sessionId: "session" } } as never;
const ids = { semesterId: "00000000-0000-4000-8000-000000000001", scaleOptionId: "00000000-0000-4000-8000-000000000002" };

describe("report age selection", () => {
  it.each([3, 4, 5])("freezes age %i from the enrolled class for a new report", async (age) => {
    const calls: Array<{ sql: string; values: unknown[] }> = [];
    const client = { query: async (sql: string, values: unknown[] = []) => {
      calls.push({ sql, values });
      if (sql.includes("SELECT enrollment.id,grouping.age_min")) return { rows: [{ id: "enrollment", age_min: age, age_max: age + 1 }] };
      if (sql.startsWith("SELECT template_age_min")) return { rows: [] };
      if (sql.startsWith("INSERT INTO reports")) return { rows: [{ id: "report", template_age_min: age }] };
      return { rows: [] };
    } };
    const controller = new ReportsController(new AuthService({} as never), { transaction: async (fn: any) => fn(client) } as never, { record: async () => undefined } as never, {} as never);
    await expect(controller.draft(request, "student", { semesterId: ids.semesterId })).resolves.toMatchObject({ template_age_min: age });
    const insert = calls.find((call) => call.sql.startsWith("INSERT INTO reports"));
    expect(insert?.values.slice(-2)).toEqual([age, age + 1]);
    expect(insert?.sql.split("DO UPDATE SET")[1]).not.toContain("template_age_min");
  });

  it.each([[3, "DEFAULT_TK_REPORT_TEMPLATE_3_4_V1"], [4, "DEFAULT_TK_REPORT_TEMPLATE"], [5, "DEFAULT_TK_REPORT_TEMPLATE_5_6_V1"]])("uses the frozen age %i to select workspace indicators", async (age, name) => {
    const calls: Array<{ sql: string; values: unknown[] }> = [];
    const client = { query: async (sql: string, values: unknown[] = []) => {
      calls.push({ sql, values });
      if (sql.includes("SELECT r.id,r.status")) return { rows: [{ id: "report", template_age_min: age, student_id: "student", semester_id: ids.semesterId }] };
      if (sql.includes("FROM growth_records") || sql.includes("FROM attendance_summaries")) return { rows: [] };
      return { rows: [] };
    } };
    const controller = new ReportWorkspaceController(new AuthService({} as never), { transaction: async (fn: any) => fn(client) } as never, {} as never);
    await controller.workspace(request, "report");
    const indicators = calls.find((call) => call.sql.includes("i.id AS indicator_id"));
    expect(indicators?.values).toContain(name);
  });

  it.each([[3, "DEFAULT_TK_REPORT_TEMPLATE_3_4_V1"], [4, "DEFAULT_TK_REPORT_TEMPLATE"], [5, "DEFAULT_TK_REPORT_TEMPLATE_5_6_V1"]])("rejects an indicator from a different template for age %i", async (age, name) => {
    const calls: Array<{ sql: string; values: unknown[] }> = [];
    const client = { query: async (sql: string, values: unknown[] = []) => {
      calls.push({ sql, values });
      if (sql.startsWith("SELECT student_id,semester_id,status")) return { rows: [{ student_id: "student", semester_id: ids.semesterId, status: "DRAFT", template_age_min: age }], rowCount: 1 };
      if (sql.startsWith("SELECT 1 FROM indicators")) return { rows: [], rowCount: 0 };
      throw new Error("Unexpected write after invalid indicator");
    } };
    const controller = new ReportsController(new AuthService({} as never), { transaction: async (fn: any) => fn(client) } as never, {} as never, {} as never);
    await expect(controller.saveAssessment(request, "report", "other-indicator", { scaleOptionId: ids.scaleOptionId })).rejects.toThrow("Indikator atau skala tidak valid");
    expect(calls.find((call) => call.sql.startsWith("SELECT 1 FROM indicators"))?.values).toEqual(["other-indicator", ids.scaleOptionId, name, "school-a"]);
  });
});
