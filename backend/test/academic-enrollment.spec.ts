import { describe, expect, it } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { AcademicController } from "../src/academic/academic.controller";

describe("AcademicController enrollment creation", () => {
  it("sets the required effective start date for a new enrollment", async () => {
    let insertSql = "";
    const db = {
      transaction: async (
        callback: (client: {
          query: (
            sql: string,
            values?: unknown[],
          ) => Promise<{ rows: Array<Record<string, unknown>> }>;
        }) => unknown,
      ) =>
        callback({
          query: async (sql: string) => {
            insertSql = sql;
            return { rows: [{ id: "enrollment-new" }] };
          },
        }),
    } as never;
    const audit = { record: async () => undefined };
    const controller = new AcademicController(
      new AuthService({} as never),
      db,
      audit as never,
    );

    await controller.createEnrollment(
      {
        auth: {
          userId: "00000000-0000-4000-8000-000000000001",
          schoolId: "00000000-0000-4000-8000-000000000002",
          role: "SCHOOL_ADMIN",
          email: "admin@example.test",
          sessionId: "session-1",
        },
      } as never,
      {
        studentId: "00000000-0000-4000-8000-000000000003",
        academicYearId: "00000000-0000-4000-8000-000000000004",
        classPeriodId: "00000000-0000-4000-8000-000000000005",
      },
    );

    expect(insertSql).toContain("effective_start_on");
    expect(insertSql).toContain("CURRENT_DATE");
  });
});
