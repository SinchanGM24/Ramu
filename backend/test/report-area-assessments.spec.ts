import { describe, expect, it, vi } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { ReportWorkspaceController } from "../src/reports/report-workspace.controller";

const ids = {
  one: "00000000-0000-4000-8000-000000000001",
  two: "00000000-0000-4000-8000-000000000002",
  other: "00000000-0000-4000-8000-000000000003",
  scale: "00000000-0000-4000-8000-000000000004",
  invalidScale: "00000000-0000-4000-8000-000000000005",
};
const request = (role: string) =>
  ({ auth: { role, schoolId: "school-a", userId: "user-a" } }) as never;
const complete = {
  assessments: [
    {
      indicatorId: ids.one,
      scaleOptionId: ids.scale,
      expectedScaleOptionId: null,
    },
    {
      indicatorId: ids.two,
      scaleOptionId: ids.scale,
      expectedScaleOptionId: null,
    },
  ],
};

function setup(
  options: {
    missing?: boolean;
    status?: string;
    assigned?: boolean;
    indicators?: string[];
    changed?: boolean;
  } = {},
) {
  const queries: Array<{ sql: string; values: unknown[] }> = [];
  const audit = vi.fn();
  const client = {
    query: async (sql: string, values: unknown[] = []) => {
      queries.push({ sql, values });
      if (sql.startsWith("SELECT student_id,semester_id,status"))
        return {
          rows: options.missing
            ? []
            : [
                {
                  student_id: "student-a",
                  semester_id: "semester-a",
                  status: options.status ?? "DRAFT",
                  template_age_min: 5,
                },
              ],
        };
      if (sql.includes("assignment.school_id=$3"))
        return { rows: [], rowCount: options.assigned ? 1 : 0 };
      if (sql.startsWith("SELECT indicator.id"))
        return {
          rows: (options.indicators ?? [ids.one, ids.two]).map((id) => ({
            id,
            scale_option_id:
              options.changed && id === ids.one ? ids.scale : null,
          })),
        };
      if (sql.startsWith("SELECT option.id"))
        return { rows: [{ id: ids.scale }] };
      if (sql.startsWith("INSERT INTO student_assessments"))
        return { rows: [{ id: "saved" }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
  };
  const controller = new ReportWorkspaceController(
    new AuthService({} as never),
    {
      transaction: async (
        fn: (client: unknown) => Promise<unknown>,
        school: string,
      ) => {
        expect(school).toBe("school-a");
        return fn(client);
      },
    } as never,
    { record: audit } as never,
  );
  return { controller, queries, audit };
}

describe("penyimpanan penilaian per aspek", () => {
  it("saves one complete area for the report's student, semester, and age template", async () => {
    const { controller, queries, audit } = setup();
    await expect(
      controller.saveAreaAssessments(
        request("SCHOOL_ADMIN"),
        "report-a",
        "area-a",
        complete,
      ),
    ).resolves.toEqual({ ok: true });
    expect(queries[0].values).toEqual(["report-a", "school-a"]);
    expect(queries[0].sql).toContain("FOR UPDATE");
    expect(
      queries.find((query) => query.sql.startsWith("SELECT indicator.id"))
        ?.values,
    ).toEqual([
      "area-a",
      "school-a",
      "DEFAULT_TK_REPORT_TEMPLATE_5_6_V1",
      "student-a",
      "semester-a",
    ]);
    const write = queries.find((query) =>
      query.sql.startsWith("INSERT INTO student_assessments"),
    );
    expect(write?.values.slice(0, 4)).toEqual([
      "school-a",
      "student-a",
      "semester-a",
      "user-a",
    ]);
    expect(JSON.parse(String(write?.values[4]))).toEqual(complete.assessments);
    expect(write?.sql).toContain("IS DISTINCT FROM");
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "report_assessment.area_saved",
        metadata: { areaId: "area-a", changed: 1 },
      }),
      expect.anything(),
    );
  });
  it.each([
    ["incomplete", { assessments: [complete.assessments[0]] }],
    [
      "another area",
      {
        assessments: [
          complete.assessments[0],
          {
            indicatorId: ids.other,
            scaleOptionId: ids.scale,
            expectedScaleOptionId: null,
          },
        ],
      },
    ],
    [
      "duplicate",
      { assessments: [complete.assessments[0], complete.assessments[0]] },
    ],
    [
      "invalid scale",
      {
        assessments: [
          complete.assessments[0],
          {
            indicatorId: ids.two,
            scaleOptionId: ids.invalidScale,
            expectedScaleOptionId: null,
          },
        ],
      },
    ],
  ])("rejects %s without writing", async (_label, body) => {
    const { controller, queries, audit } = setup();
    await expect(
      controller.saveAreaAssessments(
        request("SCHOOL_ADMIN"),
        "report-a",
        "area-a",
        body,
      ),
    ).rejects.toThrow();
    expect(
      queries.some((query) =>
        query.sql.startsWith("INSERT INTO student_assessments"),
      ),
    ).toBe(false);
    expect(audit).not.toHaveBeenCalled();
  });
  it("rejects another school's report, locked reports, principals, and unassigned teachers", async () => {
    await expect(
      setup({ missing: true }).controller.saveAreaAssessments(
        request("SCHOOL_ADMIN"),
        "other-report",
        "area",
        complete,
      ),
    ).rejects.toThrow("Raport tidak ditemukan");
    await expect(
      setup({ status: "SUBMITTED" }).controller.saveAreaAssessments(
        request("SCHOOL_ADMIN"),
        "report",
        "area",
        complete,
      ),
    ).rejects.toThrow("Raport tidak dapat diubah");
    await expect(
      setup().controller.saveAreaAssessments(
        request("PRINCIPAL"),
        "report",
        "area",
        complete,
      ),
    ).rejects.toThrow();
    await expect(
      setup().controller.saveAreaAssessments(
        request("TEACHER"),
        "report",
        "area",
        complete,
      ),
    ).rejects.toThrow();
    await expect(
      setup({ assigned: true }).controller.saveAreaAssessments(
        request("TEACHER"),
        "report",
        "area",
        complete,
      ),
    ).resolves.toEqual({ ok: true });
  });
  it("does not overwrite another teacher's newer values", async () => {
    const { controller, queries } = setup({ changed: true });
    await expect(
      controller.saveAreaAssessments(
        request("SCHOOL_ADMIN"),
        "report",
        "area",
        complete,
      ),
    ).rejects.toThrow("Penilaian aspek berubah di perangkat lain");
    expect(
      queries.some((query) =>
        query.sql.startsWith("INSERT INTO student_assessments"),
      ),
    ).toBe(false);
  });
});
