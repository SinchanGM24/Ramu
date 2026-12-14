import { describe, expect, it } from "vitest";
import { StaffController } from "../src/staff/staff.controller";

describe("StaffController password reset", () => {
  it("revokes every active session when an admin resets a staff password", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const revokedUsers: string[] = [];
    const client = {
      query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        if (sql.startsWith("SELECT user_id"))
          return { rows: [{ user_id: "teacher-a", role: "TEACHER" }] };
        return { rows: [{ id: "teacher-a" }] };
      },
    };
    const controller = new StaffController(
      {
        require: () => ({ userId: "admin-a", schoolId: "school-a" }),
        hashPassword: async () => "new-password-hash",
        revokeAllUserSessions: async (userId: string) => {
          revokedUsers.push(userId);
        },
      } as never,
      {
        transaction: async (callback: (input: typeof client) => Promise<unknown>) =>
          callback(client),
      } as never,
      { record: async () => undefined } as never,
    );

    await expect(
      controller.update({} as never, "teacher-a", {
        password: "kata-sandi-baru1",
      }),
    ).resolves.toEqual({ ok: true });

    expect(revokedUsers).toEqual(["teacher-a"]);
    expect(
      queries.some((entry) => entry.sql.startsWith("UPDATE users SET")),
    ).toBe(true);
  });
});

describe("StaffController removal", () => {
  it("removes only the school's staff membership and revokes its access", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const client = {
      query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        return { rows: sql.startsWith("DELETE FROM school_memberships") ? [{ role: "TEACHER" }] : [] };
      },
    };
    const audit = { record: async () => undefined };
    const controller = new StaffController(
      { require: (_request: unknown, roles: string[]) => {
        expect(roles).toEqual(["SCHOOL_ADMIN"]);
        return { userId: "admin", schoolId: "school-a" };
      } } as never,
      { transaction: async (callback: (input: typeof client) => Promise<unknown>, schoolId: string) => {
        expect(schoolId).toBe("school-a");
        return callback(client);
      } } as never,
      audit as never,
    );
    await expect(controller.remove({} as never, "teacher")).resolves.toEqual({ ok: true });
    expect(queries).toHaveLength(3);
    expect(queries[0].sql).toContain("role IN ('TEACHER','PRINCIPAL')");
    for (const query of queries) {
      expect(query.sql).toContain("school_id=$2");
      expect(query.values).toEqual(["teacher", "school-a"]);
    }
  });

  it("does not revoke access when the membership is outside the school or protected", async () => {
    const queries: string[] = [];
    const controller = new StaffController(
      { require: () => ({ userId: "admin", schoolId: "school-a" }) } as never,
      { transaction: async (callback: (input: unknown) => Promise<unknown>) => callback({
        query: async (sql: string) => { queries.push(sql); return { rows: [] }; },
      }) } as never,
      { record: async () => undefined } as never,
    );
    await expect(controller.remove({} as never, "other-user")).rejects.toThrow("Akun staf tidak ditemukan.");
    expect(queries).toHaveLength(1);
  });
});
