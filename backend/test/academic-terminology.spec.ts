import { describe, expect, it } from "vitest";
import { AcademicController } from "../src/academic/academic.controller";
import { AuthService } from "../src/auth/auth.service";
import { translateAcademicText } from "../../frontend/src/lib/academic-terminology";
import { renderReportDocument } from "../src/reports/report-document";

const actor = (role: string, schoolId = "school-1") => ({ auth: { userId: "user-1", schoolId, role, email: "user@example.test", sessionId: "session-1" } }) as never;

describe("school terminology", () => {
  it("updates only the authenticated school and records the change", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const records: any[] = [];
    const client = { query: async (sql: string, values: unknown[]) => { queries.push({ sql, values }); return { rows: [{ group_terminology: "KELAS" }] }; } };
    const db = { transaction: async (callback: (client: any) => unknown, schoolId: string) => { expect(schoolId).toBe("school-1"); return callback(client); } };
    const controller = new AcademicController(new AuthService({} as never), db as never, { record: async (item: any) => records.push(item) } as never);
    await expect(controller.updateTerminology(actor("SCHOOL_ADMIN"), { terminology: "KELAS" })).resolves.toEqual({ terminology: "KELAS" });
    expect(queries[0].sql).toContain("WHERE id=$2");
    expect(queries[0].values).toEqual(["KELAS", "school-1"]);
    expect(records[0]).toMatchObject({ schoolId: "school-1", action: "academic.terminology_updated" });
    await expect(controller.updateTerminology(actor("TEACHER"), { terminology: "KELAS" })).rejects.toThrow();
    await expect(controller.updateTerminology(actor("PRINCIPAL"), { terminology: "KELAS" })).rejects.toThrow();
    await expect(controller.updateTerminology(actor("SCHOOL_ADMIN"), { terminology: "OTHER" })).rejects.toThrow();
    expect(queries).toHaveLength(1);
  });
  it("reads only the authenticated school", async () => {
    const client = { query: async (sql: string, values: unknown[]) => { expect(sql).toContain("WHERE id=$1"); expect(values).toEqual(["school-2"]); return { rows: [{ group_terminology: "KELOMPOK" }] }; } };
    const db = { transaction: async (callback: (client: any) => unknown, schoolId: string) => { expect(schoolId).toBe("school-2"); return callback(client); } };
    const controller = new AcademicController(new AuthService({} as never), db as never, {} as never);
    await expect(controller.terminology(actor("TEACHER", "school-2"))).resolves.toEqual({ terminology: "KELOMPOK" });
  });
  it("changes only the supplied labels and uses the published snapshot for documents", () => {
    expect(translateAcademicText("Kelas dan kelas", "KELOMPOK")).toBe("Kelompok dan kelompok");
    expect(translateAcademicText("Kelas dan kelas", "KELAS")).toBe("Kelas dan kelas");
    for (const terminology of ["KELAS", "KELOMPOK"] as const) {
      const html = renderReportDocument({ school: { group_terminology: terminology }, student: { class_name: "Kelas Apel" } });
      expect(html).toContain(`<dt>${terminology === "KELAS" ? "Kelas" : "Kelompok"}</dt><dd>Kelas Apel</dd>`);
    }
  });
});
