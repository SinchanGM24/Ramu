import { describe, expect, it } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { ReportExtracurricularController } from "../src/reports/report-extracurricular.controller";

const request = {
  auth: {
    userId: "user-1",
    schoolId: "school-1",
    role: "SCHOOL_ADMIN",
    email: "admin@example.test",
    sessionId: "session-1",
  },
} as never;

describe("ReportExtracurricularController", () => {
  it("locks and limits changes to editable reports in the authenticated school", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const db = { transaction: async (callback: (client: any) => Promise<unknown>, schoolId: string) => {
      expect(schoolId).toBe("school-1");
      return callback({ query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        if (sql.startsWith("SELECT")) return { rows: [{ id: "report-1", student_id: "student-1", semester_id: "semester-1" }] };
        return { rows: [{ id: "activity-1" }] };
      } });
    } };
    const controller = new ReportExtracurricularController(new AuthService({} as never), db as never, { record: async () => undefined } as never);
    await controller.create(request, "report-1", { activityName: "Menari", grade: "A" });
    expect(queries[0].sql).toContain("status IN ('DRAFT','REVISION_REQUIRED') FOR UPDATE");
    expect(queries[0].values).toEqual(["report-1", "school-1"]);
    expect(queries[1].values.slice(0, 3)).toEqual(["school-1", "student-1", "semester-1"]);
    queries.length = 0;
    await controller.remove(request, "report-1", "activity-1");
    expect(queries[0].sql).toContain("status IN ('DRAFT','REVISION_REQUIRED') FOR UPDATE");
    expect(queries[1].sql).toContain("e.school_id=$3");
    expect(queries[1].values).toEqual(["activity-1", "report-1", "school-1"]);
  });

  it("rejects writes when the report is outside the school or no longer editable", async () => {
    const db = { transaction: async (callback: (client: any) => Promise<unknown>) => callback({ query: async () => ({ rows: [] }) }) };
    const controller = new ReportExtracurricularController(new AuthService({} as never), db as never, {} as never);
    await expect(controller.create(request, "report-1", { activityName: "Menari", grade: "A" })).rejects.toThrow("tidak dapat diubah");
    await expect(controller.remove(request, "report-1", "activity-1")).rejects.toThrow("tidak dapat diubah");
    const principal = { auth: { ...(request as any).auth, role: "PRINCIPAL" } } as never;
    await expect(controller.create(principal, "report-1", { activityName: "Menari", grade: "A" })).rejects.toThrow();
  });

  it("rejects a teacher who is not assigned to the report's class", async () => {
    let calls = 0;
    const db = { transaction: async (callback: (client: any) => Promise<unknown>) => callback({ query: async () => {
      calls += 1;
      return calls === 1 ? { rows: [{ student_id: "student-1", semester_id: "semester-1" }], rowCount: 1 } : { rows: [], rowCount: 0 };
    } }) };
    const controller = new ReportExtracurricularController(new AuthService({} as never), db as never, {} as never);
    const teacher = { auth: { ...(request as any).auth, role: "TEACHER" } } as never;
    await expect(controller.create(teacher, "report-1", { activityName: "Menari", grade: "A" })).rejects.toThrow("Anda bukan wali kelas");
    expect(calls).toBe(2);
  });

  it("lists extracurricular records only through the authenticated school scope", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const db = {
      transaction: async (
        callback: (client: {
          query: (
            sql: string,
            values: unknown[],
          ) => Promise<{ rows: unknown[] }>;
        }) => Promise<unknown>,
      ) =>
        callback({
          query: async (sql, values) => {
            queries.push({ sql, values });
            return { rows: [] };
          },
        }),
    };
    const controller = new ReportExtracurricularController(
      new AuthService({} as never),
      db as never,
      {} as never,
    );
    await expect(controller.list(request, "report-1")).resolves.toEqual([]);
    expect(queries[0].sql).toContain("r.school_id=$2");
    expect(queries[0].values).toEqual(["report-1", "school-1"]);
  });
});
