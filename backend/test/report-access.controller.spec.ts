import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ReportAccessController } from "../src/reports/report-access.controller";

describe("ReportAccessController", () => {
  it("stores only a token hash for the selected student and audits no secret", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const events: unknown[] = [];
    const client = {
      query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        if (sql.includes("SELECT student.id"))
          return { rows: [{ id: "student-a", student_number: "123" }] };
        return { rows: [{ id: "book-a" }] };
      },
    };
    const controller = new ReportAccessController(
      { require: () => ({ role: "SCHOOL_ADMIN", schoolId: "school-a", userId: "admin-a" }) } as never,
      { transaction: async (fn: (value: typeof client) => Promise<unknown>) => fn(client) } as never,
      { record: async (event: unknown) => { events.push(event); } } as never,
    );

    const result = await controller.createBookAccess({} as never, "report-a");
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    const write = queries.find((entry) => entry.sql.includes("INSERT INTO student_report_books"));
    expect(write?.values).toEqual([
      "school-a",
      "student-a",
      createHash("sha256").update(result.token).digest("hex"),
    ]);
    expect(JSON.stringify(events)).not.toContain(result.token);
  });

  it("limits book token creation to school admins and assigned teachers", async () => {
    let requiredRoles: string[] = [];
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const auth = {
      require: (_request: unknown, roles: string[]) => {
        requiredRoles = roles;
        return {
          role: "TEACHER",
          schoolId: "school-a",
          userId: "teacher-a",
        };
      },
    };
    const db = {
      transaction: async (
        callback: (client: { query: typeof query }) => Promise<unknown>,
      ) => callback({ query }),
    };
    async function query(sql: string, values: unknown[]) {
      queries.push({ sql, values });
      if (sql.includes("assignment.school_id=$3")) {
        return { rowCount: 1, rows: [{}] };
      }
      if (sql.includes("SELECT student.id")) {
        return { rowCount: 1, rows: [{ id: "student-a", student_number: "123" }] };
      }
      return { rowCount: 1, rows: [{}] };
    }

    const audit = { record: async () => undefined };
    const controller = new ReportAccessController(
      auth as never,
      db as never,
      audit as never,
    );

    await controller.createBookAccess({} as never, "report-a");

    expect(requiredRoles).toEqual(["SCHOOL_ADMIN", "TEACHER"]);
    expect(
      queries.some((query) => query.sql.includes("assignment.school_id=$3")),
    ).toBe(true);
    expect(
      queries.some((query) => query.sql.includes("report.school_id=$2")),
    ).toBe(true);
  });
});
