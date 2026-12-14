import { describe, expect, it } from "vitest";
import { ReportDeliveriesController } from "../src/messaging/report-deliveries.controller";

const teacherRequest = {
  auth: {
    email: "guru@example.test",
    role: "TEACHER",
    schoolId: "school-a",
    sessionId: "session-1",
    userId: "teacher-a",
  },
} as never;

const adminRequest = {
  auth: {
    email: "admin@example.test",
    role: "SCHOOL_ADMIN",
    schoolId: "school-a",
    sessionId: "session-1",
    userId: "admin-a",
  },
} as never;

describe("ReportDeliveriesController", () => {
  it("rejects book sharing when the token or recipient does not match the student's book", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const controller = new ReportDeliveriesController(
      { require: (request: { auth: unknown }) => request.auth } as never,
      {
        transaction: async (fn: (client: unknown) => Promise<unknown>) =>
          fn({
            query: async (sql: string, values: unknown[]) => {
              queries.push({ sql, values });
              return { rows: [] };
            },
          }),
      } as never,
      { record: async () => undefined } as never,
    );
    await expect(
      controller.shareBook(adminRequest, "report-a", {
        guardianContactId: "00000000-0000-4000-8000-000000000001",
        token: "a".repeat(43),
      }),
    ).rejects.toThrow("Token buku atau kontak wali tidak valid");
    expect(queries).toHaveLength(1);
    expect(queries[0].values[1]).toBe("school-a");
    expect(queries[0].sql).toContain("book.token_hash=$4");
  });
  it("does not read the recipient for a teacher without access to the report", async () => {
    const queries: string[] = [];
    const controller = new ReportDeliveriesController(
      { require: (request: { auth: unknown }) => request.auth } as never,
      {
        transaction: async (fn: (client: unknown) => Promise<unknown>) =>
          fn({
            query: async (sql: string) => {
              queries.push(sql);
              return { rowCount: 0, rows: [] };
            },
          }),
      } as never,
      { record: async () => undefined } as never,
    );
    await expect(
      controller.shareBook(teacherRequest, "report-a", {
        guardianContactId: "00000000-0000-4000-8000-000000000001",
        token: "a".repeat(43),
      }),
    ).rejects.toThrow();
    expect(queries).toHaveLength(1);
    expect(queries[0]).toContain("assignment.school_id=$3");
  });
  it("retires legacy credential creation without touching existing access", () => {
    const roles: string[][] = [];
    const controller = new ReportDeliveriesController(
      {
        require: (_request: unknown, allowed: string[]) => {
          roles.push(allowed);
        },
      } as never,
      {} as never,
      {} as never,
    );
    expect(() => controller.regenerateAccess(adminRequest)).toThrow(
      "Gunakan token buku raport",
    );
    expect(() => controller.openWhatsApp(teacherRequest)).toThrow(
      "Gunakan token buku raport",
    );
    expect(roles).toEqual([["SCHOOL_ADMIN"], ["SCHOOL_ADMIN", "TEACHER"]]);
  });

  it.each([22, 43])(
    "shares a %i-character book token with an authorized guardian without issuing new credentials",
    async (length) => {
      const queries: Array<{ sql: string; values: unknown[] }> = [];
      const events: unknown[] = [];
      const token = "a".repeat(length);
      const controller = new ReportDeliveriesController(
        { require: (request: { auth: unknown }) => request.auth } as never,
        {
          transaction: async (fn: (client: unknown) => Promise<unknown>) =>
            fn({
              query: async (sql: string, values: unknown[]) => {
                queries.push({ sql, values });
                if (sql.includes("assignment.school_id=$3"))
                  return { rowCount: 1, rows: [{}] };
                if (sql.includes("FROM reports report"))
                  return {
                    rows: [
                      {
                        student_name: "Alya",
                        student_number: "123",
                        school_name: "TK Ceria",
                        guardian_name: "Ibu Alya",
                        relationship: "Ibu",
                        phone: "081234567890",
                        version_id: "version-a",
                      },
                    ],
                  };
                return { rows: [{ id: "delivery-a" }] };
              },
            }),
        } as never,
        {
          record: async (event: unknown) => {
            events.push(event);
          },
        } as never,
      );
      const result = await controller.shareBook(teacherRequest, "report-a", {
        guardianContactId: "00000000-0000-4000-8000-000000000001",
        token,
      });
      expect(result.whatsAppUrl).toContain("https://wa.me/6281234567890?");
      const message = decodeURIComponent(result.whatsAppUrl);
      expect(message).toContain(
        "Assalamu'alaikum Ibu Alya,\n\nBerikut buku raport Alya dari TK Ceria:",
      );
      expect(message).toContain("/raport");
      expect(message).toContain("Nomor induk: 123");
      expect(message).toContain(token);
      expect(
        queries.some((entry) => entry.sql.includes("assignment.school_id=$3")),
      ).toBe(true);
      expect(
        queries.some((entry) =>
          entry.sql.includes("INSERT INTO report_access"),
        ),
      ).toBe(false);
      expect(JSON.stringify(events)).not.toContain(token);
    },
  );

  it.each([
    ["Ibu", "Sari", "Ibu Sari"],
    ["  ibu  ", "Ibu Sari", "Ibu Sari"],
    ["Ibu", "Bu Sari", "Bu Sari"],
    ["Ibu kandung", "Ibu Sari", "Ibu Sari"],
    ["Ayah", "Budi", "Ayah Budi"],
    ["Bapak", "Pak Budi", "Pak Budi"],
    ["Nenek", "Rina", "Nenek Rina"],
    ["Wali", "Sari", "Wali Sari"],
    ["", "Sari", "Wali Sari"],
  ])(
    "uses the selected guardian relationship %s for %s",
    async (relationship, guardianName, greeting) => {
      const queries: Array<{ sql: string; values: unknown[] }> = [];
      const controller = new ReportDeliveriesController(
        { require: (request: { auth: unknown }) => request.auth } as never,
        {
          transaction: async (
            fn: (client: unknown) => Promise<unknown>,
            schoolId: string,
          ) => {
            expect(schoolId).toBe("school-a");
            return fn({
              query: async (sql: string, values: unknown[]) => {
                queries.push({ sql, values });
                if (sql.includes("FROM reports report"))
                  return {
                    rows: [
                      {
                        student_name: "Alya",
                        student_number: "123",
                        school_name: "TK Ceria",
                        guardian_name: guardianName,
                        relationship,
                        phone: "081234567890",
                        version_id: "version-a",
                      },
                    ],
                  };
                return { rows: [{ id: "delivery-a" }] };
              },
            });
          },
        } as never,
        { record: async () => undefined } as never,
      );
      const result = await controller.shareBook(adminRequest, "report-a", {
        guardianContactId: "00000000-0000-4000-8000-000000000001",
        token: "a".repeat(43),
      });
      const message = new URL(result.whatsAppUrl).searchParams.get("text");
      expect(message).toContain(`Assalamu'alaikum ${greeting},\n`);
      expect(queries[0].sql).toContain("guardian.relationship");
      expect(queries[0].sql).toContain(
        "guardian.student_id=student.id AND guardian.school_id=student.school_id",
      );
      expect(queries[0].values.slice(0, 3)).toEqual([
        "report-a",
        "school-a",
        "00000000-0000-4000-8000-000000000001",
      ]);
    },
  );
});
