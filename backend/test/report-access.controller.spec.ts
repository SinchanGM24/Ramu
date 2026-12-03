import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ReportAccessController } from "../src/reports/report-access.controller";
import { decryptBookToken, encryptBookToken } from "../src/reports/report-book-token-crypto";

describe("ReportAccessController", () => {
  it("encrypts tokens with fresh nonces and rejects tampering or another tenant", () => {
    const token = "x".repeat(22);
    const first = encryptBookToken(token, "school-a", "student-a");
    expect(encryptBookToken(token, "school-a", "student-a")).not.toBe(first);
    expect(decryptBookToken(first, "school-a", "student-a")).toBe(token);
    expect(() => decryptBookToken(first, "school-b", "student-a")).toThrow();
    const parts = first.split(".");
    parts[3] = (parts[3][0] === "A" ? "B" : "A") + parts[3].slice(1);
    expect(() => decryptBookToken(parts.join("."), "school-a", "student-a")).toThrow();
  });
  it("stores a hash and encrypted token for the selected student and audits no secret", async () => {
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
    expect(write?.values.slice(0, 3)).toEqual([
      "school-a",
      "student-a",
      createHash("sha256").update(result.token).digest("hex"),
    ]);
    expect(write?.values[3]).not.toContain(result.token);
    expect(decryptBookToken(write?.values[3] as string, "school-a", "student-a")).toBe(result.token);
    expect(JSON.stringify(events)).not.toContain(result.token);
  });

  it("returns the encrypted token only for the authenticated school and audits access", async () => {
    const token = "a".repeat(22);
    const ciphertext = encryptBookToken(token, "school-a", "student-a");
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const events: unknown[] = [];
    const controller = new ReportAccessController(
      { require: () => ({ role: "SCHOOL_ADMIN", schoolId: "school-a", userId: "admin-a" }) } as never,
      { transaction: async (fn: (value: unknown) => Promise<unknown>) => fn({ query: async (sql: string, values: unknown[]) => { queries.push({ sql, values }); return { rows: [{ student_id: "student-a", student_number: "123", book_id: "book-a", token_ciphertext: ciphertext }] }; } }) } as never,
      { record: async (event: unknown) => { events.push(event); } } as never,
    );
    await expect(controller.bookAccess({} as never, "report-a")).resolves.toEqual({ studentNumber: "123", hasToken: true, token });
    expect(queries[0].sql).toContain("report.school_id=$2");
    expect(queries[0].values).toEqual(["report-a", "school-a"]);
    expect(events).toEqual([expect.objectContaining({ action: "report_book.token_viewed" })]);
    expect(JSON.stringify(events)).not.toContain(token);
    expect(() => decryptBookToken(ciphertext, "school-b", "student-a")).toThrow();
    expect(() => decryptBookToken(ciphertext, "school-a", "student-b")).toThrow();
  });

  it("does not disclose a legacy hash-only token or rotate it when reading", async () => {
    const controller = new ReportAccessController(
      { require: () => ({ role: "SCHOOL_ADMIN", schoolId: "school-a", userId: "admin-a" }) } as never,
      { transaction: async (fn: (value: unknown) => Promise<unknown>) => fn({ query: async () => ({ rows: [{ student_id: "student-a", student_number: "123", book_id: "book-a", token_ciphertext: null }] }) }) } as never,
      {} as never,
    );
    await expect(controller.bookAccess({} as never, "report-a")).resolves.toEqual({ studentNumber: "123", hasToken: true, token: null });
  });

  it("restores an existing matching token without changing its hash or invalidating sessions", async () => {
    const token = "x".repeat(22);
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const events: unknown[] = [];
    const controller = new ReportAccessController(
      { require: () => ({ role: "SCHOOL_ADMIN", schoolId: "school-a", userId: "admin-a" }) } as never,
      { transaction: async (fn: (value: unknown) => Promise<unknown>) => fn({ query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        return { rows: sql.startsWith("SELECT") ? [{ id: "book-a", student_id: "student-a" }] : [] };
      } }) } as never,
      { record: async (event: unknown) => { events.push(event); } } as never,
    );
    await expect(controller.restoreBookToken({} as never, "report-a", { token })).resolves.toEqual({ token });
    expect(queries[0].sql).toContain("book.token_hash=$3 AND book.token_ciphertext IS NULL");
    expect(queries[0].values).toEqual(["report-a", "school-a", createHash("sha256").update(token).digest("hex")]);
    expect(queries[1].sql).not.toContain("token_hash=");
    expect(decryptBookToken(queries[1].values[0] as string, "school-a", "student-a")).toBe(token);
    expect(JSON.stringify(events)).not.toContain(token);
  });

  it("rejects an incorrect legacy token without changing the stored book", async () => {
    let queries = 0;
    const controller = new ReportAccessController(
      { require: () => ({ role: "SCHOOL_ADMIN", schoolId: "school-a", userId: "admin-a" }) } as never,
      { transaction: async (fn: (value: unknown) => Promise<unknown>) => fn({ query: async () => { queries += 1; return { rows: [] }; } }) } as never,
      {} as never,
    );
    await expect(controller.restoreBookToken({} as never, "report-a", { token: "x".repeat(22) })).rejects.toThrow("Token tidak cocok");
    expect(queries).toBe(1);
  });

  it("rejects access for a teacher who is not assigned to the report", async () => {
    const controller = new ReportAccessController(
      { require: () => ({ role: "TEACHER", schoolId: "school-a", userId: "teacher-a" }) } as never,
      { transaction: async (fn: (value: unknown) => Promise<unknown>) => fn({ query: async () => ({ rows: [], rowCount: 0 }) }) } as never,
      {} as never,
    );
    await expect(controller.bookAccess({} as never, "report-a")).rejects.toThrow("Anda bukan wali kelas");
    await expect(controller.restoreBookToken({} as never, "report-a", { token: "x".repeat(22) })).rejects.toThrow("Anda bukan wali kelas");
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
