import { describe, expect, it, vi } from "vitest";
import { StaffController } from "../src/staff/staff.controller";

describe("StaffController password reset", () => {
  it("revokes every active session when an admin resets a staff password", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const revokedUsers: string[] = [];
    const client = {
      query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        if (sql.startsWith("SELECT membership.user_id"))
          return {
            rows: [
              {
                user_id: "teacher-a",
                role: "TEACHER",
                email: "lama@sekolah.id",
              },
            ],
          };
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
        transaction: async (
          callback: (input: typeof client) => Promise<unknown>,
        ) => callback(client),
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

describe("StaffController email changes", () => {
  function setup(
    options: {
      member?: string | null;
      shared?: boolean;
      platform?: boolean;
      duplicate?: boolean;
      race?: boolean;
    } = {},
  ) {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const revoke = vi.fn();
    const audit = vi.fn();
    const client = {
      query: async (sql: string, values: unknown[] = []) => {
        queries.push({ sql, values });
        if (sql.startsWith("SELECT membership.user_id"))
          return {
            rows:
              options.member === null
                ? []
                : [
                    {
                      role: options.member ?? "TEACHER",
                      email: "lama@sekolah.id",
                    },
                  ],
          };
        if (sql.startsWith("SELECT 1 FROM school_memberships"))
          return { rowCount: options.shared ? 1 : 0, rows: [] };
        if (sql.startsWith("SELECT 1 FROM platform_administrators"))
          return { rowCount: options.platform ? 1 : 0, rows: [] };
        if (sql.startsWith("SELECT 1 FROM users"))
          return { rowCount: options.duplicate ? 1 : 0, rows: [] };
        if (options.race && sql.startsWith("UPDATE users SET"))
          throw { code: "23505" };
        return { rowCount: 0, rows: [] };
      },
    };
    const controller = new StaffController(
      {
        require: (_request: unknown, roles: string[]) => {
          expect(roles).toEqual(["SCHOOL_ADMIN"]);
          return { userId: "admin-a", schoolId: "school-a" };
        },
        revokeAllUserSessions: revoke,
      } as never,
      {
        transaction: async (
          callback: (input: typeof client) => Promise<unknown>,
          schoolId: string,
        ) => {
          expect(schoolId).toBe("school-a");
          return callback(client);
        },
      } as never,
      { record: audit } as never,
    );
    return { controller, queries, revoke, audit, client };
  }

  it("updates the existing account, revokes sessions and records the change", async () => {
    const { controller, queries, revoke, audit, client } = setup();
    await controller.update({} as never, "teacher-a", {
      email: "  Baru@Sekolah.id  ",
    });
    const update = queries.find((query) =>
      query.sql.startsWith("UPDATE users SET"),
    );
    expect(update?.values).toEqual([
      "teacher-a",
      null,
      null,
      null,
      "Baru@Sekolah.id",
    ]);
    expect(update?.sql).toContain("lower($5)");
    expect(revoke).toHaveBeenCalledWith("teacher-a", client);
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({ emailChanged: true }),
      }),
      client,
    );
    expect(
      queries.find((query) => query.sql.includes("school_id<>$2"))?.values,
    ).toEqual(["teacher-a", "school-a"]);
    expect(
      queries.some((query) =>
        query.sql.includes("set_config('app.user_id', '', true)"),
      ),
    ).toBe(true);
  });

  it("does not revoke sessions for the same email with different capitalization", async () => {
    const { controller, revoke, audit } = setup();
    await controller.update({} as never, "teacher-a", {
      email: "LAMA@sekolah.id",
    });
    expect(revoke).not.toHaveBeenCalled();
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({ emailChanged: false }),
      }),
      expect.anything(),
    );
  });

  it.each([
    [{ member: null }, "Akun staf tidak ditemukan."],
    [{ member: "SCHOOL_ADMIN" }, "Akun staf tidak ditemukan."],
    [{ shared: true }, "Email akun yang digunakan di sekolah lain"],
    [{ platform: true }, "Email akun yang digunakan di sekolah lain"],
    [{ duplicate: true }, "Email tersebut sudah digunakan."],
    [{ race: true }, "Email tersebut sudah digunakan."],
  ])("rejects unsafe changes %#", async (options, message) => {
    const { controller, revoke, audit } = setup(options);
    await expect(
      controller.update({} as never, "teacher-a", { email: "baru@sekolah.id" }),
    ).rejects.toThrow(message);
    expect(revoke).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });
});

describe("StaffController removal", () => {
  it("removes only the school's staff membership and revokes its access", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const client = {
      query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        return {
          rows: sql.startsWith("DELETE FROM school_memberships")
            ? [{ role: "TEACHER" }]
            : [],
        };
      },
    };
    const audit = { record: async () => undefined };
    const controller = new StaffController(
      {
        require: (_request: unknown, roles: string[]) => {
          expect(roles).toEqual(["SCHOOL_ADMIN"]);
          return { userId: "admin", schoolId: "school-a" };
        },
      } as never,
      {
        transaction: async (
          callback: (input: typeof client) => Promise<unknown>,
          schoolId: string,
        ) => {
          expect(schoolId).toBe("school-a");
          return callback(client);
        },
      } as never,
      audit as never,
    );
    await expect(controller.remove({} as never, "teacher")).resolves.toEqual({
      ok: true,
    });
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
      {
        transaction: async (callback: (input: unknown) => Promise<unknown>) =>
          callback({
            query: async (sql: string) => {
              queries.push(sql);
              return { rows: [] };
            },
          }),
      } as never,
      { record: async () => undefined } as never,
    );
    await expect(controller.remove({} as never, "other-user")).rejects.toThrow(
      "Akun staf tidak ditemukan.",
    );
    expect(queries).toHaveLength(1);
  });
});
