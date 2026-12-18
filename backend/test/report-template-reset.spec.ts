import { describe, expect, it, vi } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { ReportWorkspaceController } from "../src/reports/report-workspace.controller";

const actor = (role: string, schoolId = "school-a") => ({ auth: { userId: "user-a", schoolId, role } }) as never;
const input = { confirmed: true, expectedCurrentAge: 5, expectedTemplateAge: 4 };

function setup(options: { report?: boolean; status?: string; published?: boolean; assigned?: boolean; age?: number } = {}) {
  const queries: Array<{ sql: string; values: unknown[] }> = [];
  const record = vi.fn();
  const client = { query: async (sql: string, values: unknown[] = []) => {
    queries.push({ sql, values });
    if (sql.startsWith("SELECT id,student_id,semester_id,status,template_age_min")) return { rows: options.report === false ? [] : [{ id: "report-a", student_id: "student-a", semester_id: "semester-a", status: options.status ?? "DRAFT", template_age_min: 4 }] };
    if (sql.includes("assignment.school_id=$3")) return { rows: [], rowCount: options.assigned ? 1 : 0 };
    if (sql.startsWith("SELECT 1 FROM report_versions")) return { rowCount: options.published ? 1 : 0, rows: [] };
    if (sql.startsWith("SELECT enrollment.id, grouping.age_min")) return { rows: [{ id: "enrollment-a", age_min: options.age ?? 5, age_max: (options.age ?? 5) + 1 }] };
    if (sql.includes("FROM assessment_frameworks") && sql.startsWith("SELECT id")) return { rows: [{ id: "framework-a" }], rowCount: 1 };
    if (sql.startsWith("DELETE FROM student_assessments")) return { rows: [], rowCount: 4 };
    if (sql.startsWith("DELETE FROM report_narratives")) return { rows: [], rowCount: 2 };
    return { rows: [], rowCount: 0 };
  } };
  const db = { transaction: async (callback: (client: any) => Promise<unknown>, schoolId: string) => {
    expect(schoolId).toBe("school-a");
    return callback(client);
  } };
  return { controller: new ReportWorkspaceController(new AuthService({} as never), db as never, { record } as never), queries, record };
}

describe("penyesuaian template draf", () => {
  it("clears only age-specific assessment and narratives, preserves semester data and records the action", async () => {
    const { controller, queries, record } = setup();
    await expect(controller.resetTemplate(actor("SCHOOL_ADMIN"), "report-a", input)).resolves.toEqual({ ok: true });
    const deleted = queries.find((query) => query.sql.startsWith("DELETE FROM student_assessments"));
    expect(deleted?.values).toEqual(["school-a", "student-a", "semester-a", ["DEFAULT_TK_REPORT_TEMPLATE", "DEFAULT_TK_REPORT_TEMPLATE_5_6_V1"]]);
    expect(queries.find((query) => query.sql.startsWith("DELETE FROM report_narratives"))?.values).toEqual(["report-a", "school-a"]);
    expect(queries.find((query) => query.sql.startsWith("UPDATE reports SET"))?.values).toEqual(["report-a", "school-a", "enrollment-a", 5, 6]);
    expect(queries.some((query) => /DELETE FROM (growth_records|attendance_summaries|extracurricular_records)/.test(query.sql))).toBe(false);
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ action: "report.template_reset", schoolId: "school-a", metadata: expect.objectContaining({ previousAge: 4, newAge: 5, assessmentsRemoved: 4, narrativesRemoved: 2 }) }), expect.anything());
  });
  it("allows an authorized teacher to adjust a returned report without changing its revision status", async () => {
    const { controller, queries, record } = setup({ status: "REVISION_REQUIRED", assigned: true });
    await expect(controller.resetTemplate(actor("TEACHER"), "report-a", input)).resolves.toEqual({ ok: true });
    expect(queries.find((query) => query.sql.startsWith("UPDATE reports SET"))?.sql).not.toContain("status=");
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ status: "REVISION_REQUIRED" }) }), expect.anything());
  });
  it.each([
    [{ report: false }, "Raport tidak ditemukan"],
    [{ status: "SUBMITTED" }, "Hanya draf"],
    [{ status: "IN_REVIEW" }, "Hanya draf"],
    [{ status: "APPROVED" }, "Hanya draf"],
    [{ published: true }, "pernah diterbitkan"],
    [{ status: "REVISION_REQUIRED", published: true }, "pernah diterbitkan"],
    [{ age: 4 }, "Kategori usia sudah berubah"],
  ])("rejects unavailable or unsafe cases %#", async (options, message) => {
    const { controller, queries, record } = setup(options);
    await expect(controller.resetTemplate(actor("SCHOOL_ADMIN"), "report-a", input)).rejects.toThrow(message);
    expect(queries.some((query) => query.sql.startsWith("DELETE FROM"))).toBe(false);
    expect(record).not.toHaveBeenCalled();
  });
  it("requires explicit confirmation and protects the report from other roles and unassigned teachers", async () => {
    const { controller, queries } = setup();
    await expect(controller.resetTemplate(actor("SCHOOL_ADMIN"), "report-a", { ...input, confirmed: false })).rejects.toThrow();
    await expect(controller.resetTemplate(actor("PRINCIPAL"), "report-a", input)).rejects.toThrow();
    await expect(controller.resetTemplate(actor("TEACHER"), "report-a", input)).rejects.toThrow();
    await expect(setup({ status: "REVISION_REQUIRED" }).controller.resetTemplate(actor("TEACHER"), "report-a", input)).rejects.toThrow();
    expect(queries.some((query) => query.sql.startsWith("DELETE FROM"))).toBe(false);
    await expect(setup({ assigned: true }).controller.resetTemplate(actor("TEACHER"), "report-a", input)).resolves.toEqual({ ok: true });
  });
});
