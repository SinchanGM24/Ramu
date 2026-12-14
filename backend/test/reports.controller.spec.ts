import { describe, expect, it } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import {
  paginateProgressRows,
  ReportsController,
} from "../src/reports/reports.controller";

const request = {
  auth: {
    userId: "principal-1",
    schoolId: "school-1",
    role: "PRINCIPAL",
    email: "kepala@example.test",
    sessionId: "session-1",
  },
} as never;

const schoolAdminRequest = {
  auth: {
    userId: "admin-1",
    schoolId: "school-1",
    role: "SCHOOL_ADMIN",
    email: "admin@example.test",
    sessionId: "session-1",
  },
} as never;

const principalRequest = {
  auth: {
    userId: "principal-1",
    schoolId: "school-1",
    role: "PRINCIPAL",
    email: "kepala@example.test",
    sessionId: "session-1",
  },
} as never;

function publicationPreparationClient(
  queries: Array<{ sql: string; values: unknown[] }>,
  finalizationFails = false,
) {
  return {
    query: async (sql: string, values: unknown[]) => {
      queries.push({ sql, values });
      if (sql.includes("FROM reports r JOIN schools school")) {
        return {
          rows: [
            {
              id: "report-1",
              status: "APPROVED",
              template_age_min: 4, student_id: "student-1",
              semester_id: "semester-1",
              student_enrollment_id: "enrollment-1",
              school_name: "TK Contoh Ceria",
              age_min: 4,
              age_max: 5,
            },
          ],
        };
      }
      if (sql.includes("SELECT i.description")) return { rows: [] };
      if (sql.includes("SELECT da.name\n    FROM development_areas"))
        return { rows: [] };
      if (sql.includes("EXISTS(SELECT 1 FROM attendance_summaries")) {
        return { rows: [{ ready: true }] };
      }
      if (sql.includes("SELECT COALESCE(max(version_number),0)+1")) {
        return { rows: [{ next: 1 }] };
      }
      if (sql.includes("FROM reports\n             WHERE id=$1")) {
        return { rows: finalizationFails ? [] : [{ id: "report-1" }] };
      }
      return { rows: [] };
    },
  };
}

describe("ReportsController", () => {
  it.each(["SUBMITTED", "IN_REVIEW", "APPROVED", "PUBLISHED"])("rejects legacy narrative changes while report is %s", async (status) => {
    const queries: string[] = [];
    const controller = new ReportsController(
      new AuthService({} as never),
      { transaction: async (callback: (client: unknown) => Promise<unknown>) => callback({ query: async (sql: string) => { queries.push(sql); return { rows: [{ id: "report-1", status }], rowCount: 1 }; } }) } as never,
      {} as never,
      {} as never,
    );
    await expect(controller.narrative(schoolAdminRequest, "report-1", "area-1", { content: "Isi baru" })).rejects.toThrow("Raport tidak dapat diubah pada status saat ini");
    expect(queries).toHaveLength(1);
    expect(queries[0]).toContain("school_id=$2 FOR UPDATE");
  });
  it("loads preview extracurricular data only for the authorized report and school", async () => {
    const queries: Array<{ sql: string; values?: unknown[] }> = [];
    const client = { query: async (sql: string, values?: unknown[]) => {
      queries.push({ sql, values });
      if (sql.includes("FROM reports r JOIN schools school")) return { rows: [{ template_age_min: 4, student_id: "student-1", semester_id: "semester-1" }] };
      if (sql.includes("FROM extracurricular_records")) return { rows: [{ activity_name: "Menari", grade: "A" }] };
      if (sql.includes("FROM guardian_contacts")) return { rows: [{ name: "Ibu Sari", relationship: "Ibu" }] };
      return { rows: [] };
    } };
    const db = { transaction: async (callback: (input: typeof client) => Promise<unknown>, schoolId: string) => {
      expect(schoolId).toBe("school-1");
      return callback(client);
    } };
    const controller = new ReportsController(new AuthService({} as never), db as never, {} as never, {} as never);
    await expect(controller.editor(request, "report-1")).resolves.toMatchObject({ extracurricular: [{ activity_name: "Menari", grade: "A" }], guardians: [{ name: "Ibu Sari", relationship: "Ibu" }] });
    const query = queries.find((item) => item.sql.includes("FROM extracurricular_records"));
    expect(query?.sql).toContain("school_id=$1 AND student_id=$2 AND semester_id=$3");
    expect(query?.values).toEqual(["school-1", "student-1", "semester-1"]);
    const guardianQuery = queries.find((item) => item.sql.includes("FROM guardian_contacts"));
    expect(guardianQuery?.sql).toContain("student_id=$1 AND school_id=$2");
    expect(guardianQuery?.values).toEqual(["student-1", "school-1"]);
  });

  it("does not read guardians for a teacher without report access", async () => {
    const queries: string[] = [];
    const client = { query: async (sql: string) => {
      queries.push(sql);
      if (sql.includes("FROM reports r JOIN schools school")) return { rows: [{ template_age_min: 4, student_id: "student-1", semester_id: "semester-1" }] };
      return { rows: [], rowCount: 0 };
    } };
    const db = { transaction: async (callback: (input: typeof client) => Promise<unknown>) => callback(client) };
    const controller = new ReportsController(new AuthService({} as never), db as never, {} as never, {} as never);
    const teacher = { auth: { ...(request as any).auth, role: "TEACHER" } } as never;
    await expect(controller.editor(teacher, "report-1")).rejects.toThrow("Anda bukan wali kelas");
    expect(queries.some((sql) => sql.includes("FROM guardian_contacts"))).toBe(false);
  });

  it("limits review summaries to reviewers and the current school's reports", async () => {
    const queries: Array<{ sql: string; values?: unknown[] }> = [];
    const client = { query: async (sql: string, values?: unknown[]) => {
      queries.push({ sql, values });
      return { rows: sql.startsWith("SELECT student_id") ? [{ template_age_min: 4, student_id: "student-1", semester_id: "semester-1" }] : [] };
    } };
    const db = { transaction: async (callback: (input: typeof client) => Promise<unknown>, schoolId: string) => {
      expect(schoolId).toBe("school-1");
      return callback(client);
    } };
    const controller = new ReportsController(new AuthService({} as never), db as never, {} as never, {} as never);
    await expect(controller.reviewSummary(request, "report-1")).resolves.toEqual({ areas: [], growth: null, attendance: null, extracurricular: [] });
    expect(queries[0].values).toEqual(["report-1", "school-1"]);
    expect(queries[0].sql).toContain("school_id=$2 AND status IN ('SUBMITTED','IN_REVIEW')");
    for (const query of queries.slice(1)) {
      expect(query.sql).toContain("school_id=$1");
      expect(query.values?.slice(0, 3)).toEqual(["school-1", "student-1", "semester-1"]);
    }
    const teacher = { auth: { ...(request as any).auth, role: "TEACHER" } } as never;
    await expect(controller.reviewSummary(teacher, "report-1")).rejects.toThrow();
    const missing = new ReportsController(new AuthService({} as never), { transaction: async (callback: any) => callback({ query: async () => ({ rows: [] }) }) } as never, {} as never, {} as never);
    await expect(missing.reviewSummary(request, "other-school-report")).rejects.toThrow("Raport untuk ditinjau tidak ditemukan.");
  });

  it("scopes the review queue to the current school and review stages", async () => {
    const queries: Array<{ sql: string; values?: unknown[] }> = [];
    const client = {
      query: async (sql: string, values?: unknown[]) => {
        queries.push({ sql, values });
        return { rows: [] };
      },
    };
    const db = {
      transaction: async (
        callback: (input: typeof client) => Promise<unknown>,
      ) => callback(client),
    };
    const controller = new ReportsController(
      new AuthService({} as never),
      db as never,
      { record: async () => undefined } as never,
      {} as never,
    );

    await expect(controller.reviewQueue(request)).resolves.toEqual([]);

    expect(queries[0]?.sql).toContain("WHERE r.school_id=$1");
    expect(queries[0]?.sql).toContain("r.status IN ('SUBMITTED','IN_REVIEW')");
    expect(queries[0]?.values).toEqual(["school-1"]);
  });

  it("returns prior publication metadata with progress so an active correction stays distinct", async () => {
    const queries: Array<{ sql: string; values?: unknown[] }> = [];
    const client = {
      query: async (sql: string, values?: unknown[]) => {
        queries.push({ sql, values });
        return {
          rows: [
            {
              items: [],
              total: 0,
              summary: {
                total: 0,
                notCreated: 0,
                draft: 0,
                review: 0,
                publish: 0,
                published: 0,
                waitingReview: 0,
                approved: 0,
                correction: 0,
              },
            },
          ],
        };
      },
    };
    const db = {
      transaction: async (
        callback: (input: typeof client) => Promise<unknown>,
      ) => callback(client),
    };
    const controller = new ReportsController(
      new AuthService({} as never),
      db as never,
      {} as never,
      {} as never,
    );

    await expect(
      controller.progress(schoolAdminRequest, "semester-1"),
    ).resolves.toMatchObject({ items: [], total: 0, page: 1, limit: 10 });

    expect(queries[0].sql).toContain("latest_published_version_number");
    expect(queries[0].sql).toContain("latest_published_at");
    expect(queries[0].values).toEqual([
      "semester-1",
      null,
      expect.any(String),
      "school-1",
      "ALL",
      "",
      "ALL",
      10,
      0,
      null,
    ]);
  });

  it("allows the principal to read the school's publication list but not the editor progress list", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const client = { query: async (sql: string, values: unknown[]) => {
      queries.push({ sql, values });
      return { rows: [{ items: [], total: 0, summary: {} }] };
    } };
    const db = { transaction: async (callback: (client: typeof client) => unknown, schoolId: string) => {
      expect(schoolId).toBe("school-1"); return callback(client);
    } };
    const controller = new ReportsController(new AuthService({} as never), db as never, {} as never, {} as never);
    await expect(controller.progress(principalRequest, "semester-1", "1", "10", "", "PUBLICATION")).resolves.toMatchObject({ items: [], total: 0 });
    expect(queries[0].values[3]).toBe("school-1");
    expect(queries[0].values[4]).toBe("PUBLICATION");
    expect(queries[0].sql).toContain("enrollment.school_id=$4");
    await expect(controller.progress(principalRequest, "semester-1", "1", "10", "", "EDITOR")).rejects.toThrow("Akses ditolak");
    await expect(controller.progress(principalRequest, "semester-1")).rejects.toThrow("Akses ditolak");
    expect(queries).toHaveLength(1);
  });

  it("returns current report status with the immutable published version", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const client = {
      query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        return {
          rows: [
            {
              current_status: "DRAFT",
              id: "version-1",
              version_number: 1,
            },
          ],
        };
      },
    };
    const db = {
      transaction: async (
        callback: (input: typeof client) => Promise<unknown>,
      ) => callback(client),
    };
    const controller = new ReportsController(
      new AuthService({} as never),
      db as never,
      {} as never,
      {} as never,
    );

    await expect(
      controller.publishedVersion(schoolAdminRequest, "report-1"),
    ).resolves.toMatchObject({ current_status: "DRAFT", id: "version-1" });

    expect(queries[0].sql).toContain("report.status AS current_status");
    expect(queries[0].values).toEqual(["report-1", "school-1"]);
  });

  it("locks only the report row while loading publication data", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const client = {
      query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        return { rows: [] };
      },
    };
    const db = {
      transaction: async (
        callback: (input: typeof client) => Promise<unknown>,
      ) => callback(client),
    };
    const audit = { record: async () => undefined };
    const controller = new ReportsController(
      new AuthService({} as never),
      db as never,
      audit as never,
      {} as never,
    );

    await expect(
      controller.publish(schoolAdminRequest, "report-1"),
    ).rejects.toThrow("Raport tidak ditemukan");

    expect(queries[0]?.sql).toContain("FOR UPDATE OF r");
  });

  it("rejects a second publication attempt while the first attempt holds the report lock", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    let pdfCalls = 0;
    const pdf = {
      storePublishedReport: async () => {
        pdfCalls += 1;
      },
    };
    const client = {
      query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        return {
          rows: [
            {
              id: "report-1",
              status: "APPROVED",
              publication_lock_token: "lock-first-publication",
              publication_locked_at: new Date(),
            },
          ],
        };
      },
    };
    const db = {
      transaction: async (
        callback: (input: typeof client) => Promise<unknown>,
      ) => callback(client),
    };
    const controller = new ReportsController(
      new AuthService({} as never),
      db as never,
      {} as never,
      pdf as never,
    );

    await expect(
      controller.publishForActor(schoolAdminRequest.auth, "report-1"),
    ).rejects.toThrow("Raport sedang diproses untuk diterbitkan");

    expect(queries).toHaveLength(1);
    expect(queries[0]?.sql).toContain("FOR UPDATE OF r");
    expect(pdfCalls).toBe(0);
  });

  it("releases the publication lock when PDF storage fails", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const client = publicationPreparationClient(queries);
    const db = {
      transaction: async (
        callback: (input: typeof client) => Promise<unknown>,
      ) => callback(client),
    };
    const controller = new ReportsController(
      new AuthService({} as never),
      db as never,
      {} as never,
      {
        storePublishedReport: async () => {
          throw new Error("Object storage tidak tersedia");
        },
      } as never,
    );

    await expect(
      controller.publishForActor(schoolAdminRequest.auth, "report-1"),
    ).rejects.toThrow("PDF raport belum dapat dibuat atau disimpan");

    expect(
      queries.some(({ sql }) =>
        sql.includes(
          "SET publication_lock_token=NULL,publication_locked_at=NULL",
        ),
      ),
    ).toBe(true);
  });

  it("captures extracurricular and portfolio in the publication snapshot passed to the PDF renderer", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const base = publicationPreparationClient(queries);
    const client = { query: async (sql: string, values: unknown[]) => {
      if (sql.includes("FROM extracurricular_records WHERE")) { queries.push({ sql, values }); return { rows: [{ activity_name: "Menari", grade: "A" }] }; }
      if (sql.includes("FROM portfolio_items WHERE")) { queries.push({ sql, values }); return { rows: [{ original_filename: "karya.jpg", caption: "Karya" }] }; }
      if (sql.includes("FROM guardian_contacts WHERE")) { queries.push({ sql, values }); return { rows: [{ name: "Ibu Sari", relationship: "Ibu" }] }; }
      return base.query(sql, values);
    } };
    let snapshot: any;
    const controller = new ReportsController(new AuthService({} as never), { transaction: async (callback: (value: typeof client) => Promise<unknown>) => callback(client) } as never, {} as never, { storePublishedReport: async (input: any) => { snapshot = input.snapshot; throw new Error("test"); } } as never);
    await expect(controller.publishForActor(schoolAdminRequest.auth, "report-1")).rejects.toThrow();
    expect(snapshot.extracurricular).toEqual([{ activity_name: "Menari", grade: "A" }]);
    expect(snapshot.portfolio).toEqual([{ original_filename: "karya.jpg", caption: "Karya" }]);
    expect(snapshot.guardians).toEqual([{ name: "Ibu Sari", relationship: "Ibu" }]);
    expect(snapshot.student).toMatchObject({ age_min: 4, age_max: 5 });
    expect(queries.find(({ sql }) => sql.includes("FROM guardian_contacts WHERE"))?.values).toEqual(["student-1", "school-1"]);
    expect(queries.find(({ sql }) => sql.includes("FROM extracurricular_records WHERE"))?.values).toEqual(["school-1", "student-1", "semester-1"]);
    expect(queries.find(({ sql }) => sql.includes("FROM portfolio_items WHERE"))?.values).toEqual(["school-1", "report-1"]);
  });

  it("captures report contributors instead of unrelated class assignments when publishing", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const base = publicationPreparationClient(queries);
    const client = { query: async (sql: string, values: unknown[]) => {
      if (sql.includes("contributors ON contributors.user_id")) {
        queries.push({ sql, values });
        return { rows: [{ id: "teacher-1", name: "Ibu Sari" }, { id: "teacher-2", name: "Pak Budi" }] };
      }
      return base.query(sql, values);
    } };
    let snapshot: any;
    const controller = new ReportsController(new AuthService({} as never), { transaction: async (callback: (value: typeof client) => Promise<unknown>) => callback(client) } as never, {} as never, { storePublishedReport: async (input: any) => { snapshot = input.snapshot; throw new Error("test"); } } as never);
    await expect(controller.publishForActor(schoolAdminRequest.auth, "report-1")).rejects.toThrow();
    expect(snapshot.teachers).toEqual([{ id: "teacher-1", name: "Ibu Sari" }, { id: "teacher-2", name: "Pak Budi" }]);
    const query = queries.find(({ sql }) => sql.includes("contributors ON contributors.user_id"));
    expect(query?.values.slice(0, 4)).toEqual(["school-1", "student-1", "semester-1", "report-1"]);
    expect(query?.sql).toContain("assessment.school_id=$1 AND assessment.student_id=$2 AND assessment.semester_id=$3");
    expect(query?.sql).toContain("narrative.school_id=$1 AND narrative.report_id=$4");
    expect(query?.sql).toContain("membership.school_id=$1 AND membership.role='TEACHER'");
    expect(query?.sql).not.toContain("teacher_class_assignments");
  });

  it("deletes an uploaded PDF and releases the lock when finalization fails", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const client = publicationPreparationClient(queries, true);
    const deletedKeys: string[] = [];
    const db = {
      transaction: async (
        callback: (input: typeof client) => Promise<unknown>,
      ) => callback(client),
    };
    const controller = new ReportsController(
      new AuthService({} as never),
      db as never,
      {} as never,
      {
        storePublishedReport: async () =>
          "schools/school-1/reports/report-1/orphan.pdf",
        deleteStoredObject: async (storageKey: string) => {
          deletedKeys.push(storageKey);
        },
      } as never,
    );

    await expect(
      controller.publishForActor(schoolAdminRequest.auth, "report-1"),
    ).rejects.toThrow("Proses penerbitan raport tidak lagi berlaku");

    expect(deletedKeys).toEqual([
      "schools/school-1/reports/report-1/orphan.pdf",
    ]);
    expect(
      queries.some(({ sql }) =>
        sql.includes(
          "SET publication_lock_token=NULL,publication_locked_at=NULL",
        ),
      ),
    ).toBe(true);
  });

  it("casts the report status update and uses boolean transition flags", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const client = {
      query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        if (sql.startsWith("SELECT status"))
          return { rows: [{ status: "SUBMITTED" }] };
        return { rows: [{ id: "report-1", status: "IN_REVIEW" }] };
      },
    };
    const db = {
      transaction: async (
        callback: (input: typeof client) => Promise<unknown>,
      ) => callback(client),
    };
    const audit = { record: async () => undefined };
    const controller = new ReportsController(
      new AuthService({} as never),
      db as never,
      audit as never,
      {} as never,
    );

    await expect(
      controller.move(request, "report-1", { action: "review" }),
    ).resolves.toEqual({ id: "report-1", status: "IN_REVIEW" });

    expect(queries[0]?.sql).toContain("FOR UPDATE");
    expect(queries[0]?.values).toEqual(["report-1", "school-1"]);
    const update = queries.find(({ sql }) => sql.startsWith("UPDATE reports"));
    expect(update?.sql).toContain("status=$1::report_status");
    expect(update?.sql).toContain("status=$6::report_status");
    expect(update?.values).toEqual([
      "IN_REVIEW",
      "report-1",
      false,
      false,
      "school-1",
      "SUBMITTED",
    ]);
  });

  it("requires a revision reason before returning a report to a teacher", async () => {
    const controller = new ReportsController(
      new AuthService({} as never),
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      controller.move(request, "report-1", { action: "revision" }),
    ).rejects.toThrow("Alasan revisi wajib diisi");
  });

  it("allows a principal to preview a report only within the current school", async () => {
    const queries: Array<{ sql: string; values?: unknown[] }> = [];
    const client = {
      query: async (sql: string, values?: unknown[]) => {
        queries.push({ sql, values });
        if (sql.startsWith("SELECT r.*")) {
          return {
            rows: [
              {
                id: "report-1",
                template_age_min: 4, student_id: "student-1",
                semester_id: "semester-1",
              },
            ],
          };
        }
        return { rows: [] };
      },
    };
    const db = {
      transaction: async (
        callback: (input: typeof client) => Promise<unknown>,
      ) => callback(client),
    };
    const controller = new ReportsController(
      new AuthService({} as never),
      db as never,
      {} as never,
      {} as never,
    );

    await expect(
      controller.editor(principalRequest, "report-1"),
    ).resolves.toMatchObject({
      report: { id: "report-1" },
    });
    expect(queries[0]?.sql).toContain("WHERE r.id=$1 AND r.school_id=$2");
    expect(queries[0]?.values).toEqual(["report-1", "school-1"]);
  });
});

describe("report progress pagination", () => {
  it("filters the editor list before paginating it", () => {
    const result = paginateProgressRows(
      [
        { id: "student-1", name: "Alya", status: null },
        {
          id: "student-2",
          name: "Bima",
          report_id: "report-2",
          status: "DRAFT",
        },
        {
          id: "student-3",
          name: "Citra",
          report_id: "report-3",
          status: "SUBMITTED",
        },
      ],
      {
        page: 1,
        limit: 1,
        search: "",
        view: "EDITOR",
        deliveryFilter: "ALL",
      },
    );

    expect(result.items).toEqual([
      { id: "student-1", name: "Alya", status: null },
    ]);
    expect(result.total).toBe(2);
    expect(result.summary).toMatchObject({
      notCreated: 1,
      draft: 1,
      review: 0,
    });
  });

  it("prioritizes published reports that still need WhatsApp handoff", () => {
    const result = paginateProgressRows(
      [
        {
          id: "student-1",
          name: "Alya",
          report_id: "report-1",
          status: "PUBLISHED",
          delivery_status: "QUEUED",
          report_updated_at: "2026-01-01T00:00:00.000Z",
        },
        {
          id: "student-2",
          name: "Bima",
          report_id: "report-2",
          status: "APPROVED",
          report_updated_at: "2026-02-01T00:00:00.000Z",
        },
      ],
      {
        page: 1,
        limit: 10,
        search: "",
        view: "PUBLICATION",
        deliveryFilter: "ALL",
      },
    );

    expect(result.items.map((item) => item.id)).toEqual([
      "student-1",
      "student-2",
    ]);
  });
});
