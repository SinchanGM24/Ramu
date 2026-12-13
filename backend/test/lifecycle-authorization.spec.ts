import { describe, expect, it } from "vitest";
import { UnauthorizedException } from "@nestjs/common";
import { AuthService } from "../src/auth/auth.service";
import { LifecycleController } from "../src/lifecycle/lifecycle.controller";

const request = (role: "SCHOOL_ADMIN" | "TEACHER" | "PRINCIPAL") =>
  ({
    auth: {
      userId: "user-1",
      schoolId: "school-1",
      role,
      email: "user@example.test",
      sessionId: "session-1",
    },
  }) as never;

describe("LifecycleController authorization", () => {
  it("does not allow a teacher to transfer a student", async () => {
    const controller = new LifecycleController(
      new AuthService({} as never),
      {} as never,
      {} as never,
    );
    await expect(
      controller.transfer(request("TEACHER"), {
        items: [
          {
            studentId: "00000000-0000-4000-8000-000000000001",
            targetClassGroupId: "00000000-0000-4000-8000-000000000002",
            effectiveOn: "2026-07-01",
          },
        ],
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("does not allow a teacher to graduate a student", async () => {
    const controller = new LifecycleController(
      new AuthService({} as never),
      {} as never,
      {} as never,
    );
    await expect(
      controller.graduate(request("TEACHER"), {
        studentIds: ["00000000-0000-4000-8000-000000000001"],
        effectiveOn: "2026-07-01",
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects stale transfer forms and mixed destinations before writing", async () => {
    const controller = new LifecycleController(new AuthService({} as never), {} as never, {} as never);
    const first = { studentId: "00000000-0000-4000-8000-000000000001", targetClassGroupId: "00000000-0000-4000-8000-000000000002" };
    await expect(controller.transfer(request("SCHOOL_ADMIN"), { items: [{ ...first, effectiveOn: "2026-10-12" }] })).rejects.toThrow("Muat ulang halaman");
    await expect(controller.transfer(request("SCHOOL_ADMIN"), { items: [first, { studentId: "00000000-0000-4000-8000-000000000003", targetClassGroupId: "00000000-0000-4000-8000-000000000004" }] })).rejects.toThrow("satu kelompok tujuan");
    await expect(controller.transfer(request("SCHOOL_ADMIN"), { items: [first, first] })).rejects.toThrow("lebih dari sekali");
  });

  it("uses the school's current date for a transfer and preserves the previous end date", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const db = {
      transaction: async (callback: (client: { query: (sql: string, values?: unknown[]) => Promise<{ rows: any[] }> }) => Promise<unknown>, schoolId: string) => {
        expect(schoolId).toBe("school-1");
        return callback({ query: async (sql, values = []) => {
          queries.push({ sql, values });
          if (sql.startsWith("INSERT INTO lifecycle_operations")) return { rows: [{ id: "op-1" }] };
          if (sql.startsWith("SELECT CURRENT_DATE")) return { rows: [{ today: "2026-10-12" }] };
          if (sql.startsWith("SELECT id FROM class_groups")) return { rows: [{ id: "group-2" }] };
          if (sql.startsWith("SELECT id FROM academic_years")) return { rows: [{ id: "year-1" }] };
          if (sql.startsWith("INSERT INTO class_periods")) return { rows: [{ id: "period-2", academic_year_id: "year-1" }] };
          if (sql.startsWith("SELECT id,lifecycle_status FROM students")) return { rows: [{ id: "student-1", lifecycle_status: "ACTIVE" }] };
          if (sql.startsWith("SELECT enrollment.*,enrollment.effective_end_on::text")) return { rows: [{ id: "enrollment-1", class_period_id: "period-1", source_class_group_id: "group-1", effective_end_text: "2026-12-01" }] };
          if (sql.startsWith("INSERT INTO student_enrollments")) return { rows: [{ id: "enrollment-2", status: "ACTIVE" }] };
          return { rows: [] };
        } });
      },
    };
    const controller = new LifecycleController(new AuthService({} as never), db as never, { record: async () => undefined } as never);
    await expect(controller.transfer(request("SCHOOL_ADMIN"), { items: [{ studentId: "00000000-0000-4000-8000-000000000001", targetClassGroupId: "00000000-0000-4000-8000-000000000002" }] })).resolves.toMatchObject({ processed: 1 });
    const close = queries.find((query) => query.sql.startsWith("UPDATE student_enrollments SET effective_end_on"));
    const insert = queries.find((query) => query.sql.startsWith("INSERT INTO student_enrollments"));
    expect(close?.values).toEqual(["enrollment-1", "2026-10-12", "school-1"]);
    expect(insert?.values.slice(4)).toEqual(["2026-10-12", "2026-12-01"]);
    expect(queries.find((query) => query.sql.startsWith("INSERT INTO student_lifecycle_events"))?.values[4]).toBe("2026-10-12");
    expect(JSON.parse(queries.find((query) => query.sql.startsWith("INSERT INTO student_lifecycle_events"))?.values[5] as string).classGroupId).toBe("group-1");
  });

  it("stores a teacher transfer as a request, not an applied operation", async () => {
    const sql: string[] = [];
    const db = {
      transaction: async (
        callback: (client: {
          query: (statement: string) => Promise<{
            rowCount: number;
            rows: Array<{ id?: string; status?: string }>;
          }>;
        }) => unknown,
      ) =>
        callback({
          query: async (statement) => {
            sql.push(statement);
            if (statement.includes("SELECT DISTINCT enrollment.student_id"))
              return { rowCount: 1, rows: [{}] };
            return {
              rowCount: 1,
              rows: [{ id: "request-1", status: "PENDING" }],
            };
          },
        }),
    } as never;
    const audit = { record: async () => undefined } as never;
    const controller = new LifecycleController(
      new AuthService({} as never),
      db,
      audit,
    );

    await expect(
      controller.proposeTransfer(request("TEACHER"), {
        items: [
          {
            studentId: "00000000-0000-4000-8000-000000000001",
            targetClassGroupId: "00000000-0000-4000-8000-000000000002",
          },
        ],
      }),
    ).resolves.toMatchObject({ requestId: "request-1", status: "PENDING" });
    expect(
      sql.some((statement) =>
        statement.includes("INSERT INTO lifecycle_requests"),
      ),
    ).toBe(true);
    expect(
      sql.some((statement) =>
        statement.includes("INSERT INTO lifecycle_operations"),
      ),
    ).toBe(false);
  });

  it("rejects a proposal without applying a lifecycle operation", async () => {
    const sql: string[] = [];
    const audit = { record: async (...args: unknown[]) => args } as never;
    const db = {
      transaction: async (
        callback: (client: {
          query: (
            statement: string,
          ) => Promise<{
            rowCount: number;
            rows: Array<{ request_type?: string }>;
          }>;
        }) => unknown,
      ) =>
        callback({
          query: async (statement) => {
            sql.push(statement);
            if (statement.startsWith("SELECT * FROM lifecycle_requests")) {
              return { rowCount: 1, rows: [{ request_type: "TRANSFER" }] };
            }
            return { rowCount: 1, rows: [] };
          },
        }),
    } as never;
    const controller = new LifecycleController(
      new AuthService({} as never),
      db,
      audit,
    );

    await expect(
      controller.decide(request("PRINCIPAL"), "request-1", {
        decision: "REJECTED",
        note: "Kelas tujuan perlu diperbaiki.",
      }),
    ).resolves.toEqual({ id: "request-1", status: "REJECTED" });
    expect(sql[0]).toContain("status='PENDING' FOR UPDATE");
    expect(
      sql.some((statement) => statement.includes("status='REJECTED'")),
    ).toBe(true);
    expect(
      sql.some((statement) =>
        statement.includes("INSERT INTO lifecycle_operations"),
      ),
    ).toBe(false);
  });

  it("applies an older transfer proposal on the approval date", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const payload = { items: [{ studentId: "00000000-0000-4000-8000-000000000001", targetClassGroupId: "00000000-0000-4000-8000-000000000002", effectiveOn: "2026-01-01" }] };
    const db = {
      transaction: async (callback: (client: { query: (sql: string, values?: unknown[]) => Promise<{ rows: any[] }> }) => Promise<unknown>, schoolId: string) => {
        expect(schoolId).toBe("school-1");
        return callback({ query: async (sql, values = []) => {
          queries.push({ sql, values });
          if (sql.startsWith("SELECT * FROM lifecycle_requests")) return { rows: [{ request_type: "TRANSFER", payload }] };
          if (sql.startsWith("INSERT INTO lifecycle_operations")) return { rows: [{ id: "op-1" }] };
          if (sql.startsWith("SELECT CURRENT_DATE")) return { rows: [{ today: "2026-10-12" }] };
          if (sql.startsWith("SELECT id FROM class_groups")) return { rows: [{ id: "group-2" }] };
          if (sql.startsWith("SELECT id FROM academic_years")) return { rows: [{ id: "year-1" }] };
          if (sql.startsWith("INSERT INTO class_periods")) return { rows: [{ id: "period-2", academic_year_id: "year-1" }] };
          if (sql.startsWith("SELECT id,lifecycle_status FROM students")) return { rows: [{ id: "student-1", lifecycle_status: "ACTIVE" }] };
          if (sql.startsWith("SELECT enrollment.*,enrollment.effective_end_on::text")) return { rows: [{ id: "enrollment-1", class_period_id: "period-1" }] };
          if (sql.startsWith("INSERT INTO student_enrollments")) return { rows: [{ id: "enrollment-2", status: "ACTIVE" }] };
          return { rows: [] };
        } });
      },
    };
    const controller = new LifecycleController(new AuthService({} as never), db as never, { record: async () => undefined } as never);
    await expect(controller.decide(request("PRINCIPAL"), "request-1", { decision: "APPROVED" })).resolves.toMatchObject({ status: "APPROVED" });
    expect(queries.find((query) => query.sql.startsWith("INSERT INTO student_enrollments"))?.values[4]).toBe("2026-10-12");
    expect(queries.find((query) => query.sql.startsWith("SELECT * FROM lifecycle_requests"))?.values).toEqual(["request-1", "school-1"]);
  });

  it("links a corrected teacher proposal to its rejected request", async () => {
    const sql: string[] = [];
    const auditCalls: Array<{ action?: string }> = [];
    const db = {
      transaction: async (
        callback: (client: {
          query: (statement: string) => Promise<{
            rowCount: number;
            rows: Array<{ id?: string; status?: string }>;
          }>;
        }) => unknown,
      ) =>
        callback({
          query: async (statement) => {
            sql.push(statement);
            if (statement.includes("SELECT DISTINCT enrollment.student_id")) {
              return { rowCount: 1, rows: [{}] };
            }
            if (statement.startsWith("SELECT id FROM lifecycle_requests")) {
              return { rowCount: 1, rows: [{ id: "previous-request" }] };
            }
            return {
              rowCount: 1,
              rows: [{ id: "request-2", status: "PENDING" }],
            };
          },
        }),
    } as never;
    const audit = {
      record: async (entry: { action?: string }) => {
        auditCalls.push(entry);
      },
    } as never;
    const controller = new LifecycleController(
      new AuthService({} as never),
      db,
      audit,
    );

    await expect(
      controller.proposeTransfer(request("TEACHER"), {
        items: [
          {
            studentId: "00000000-0000-4000-8000-000000000001",
            targetClassGroupId: "00000000-0000-4000-8000-000000000002",
          },
        ],
        resubmittedFromRequestId: "00000000-0000-4000-8000-000000000003",
      }),
    ).resolves.toMatchObject({ requestId: "request-2", status: "PENDING" });
    expect(
      sql.some((statement) =>
        statement.includes("resubmitted_from_request_id"),
      ),
    ).toBe(true);
    expect(auditCalls).toContainEqual(
      expect.objectContaining({ action: "lifecycle.request_resubmitted" }),
    );
  });
});
