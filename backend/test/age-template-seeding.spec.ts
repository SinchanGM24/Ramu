import { describe, expect, it } from "vitest";
import { ensureAgeTemplate } from "../src/assessment/age-template";
import { defaultTkTemplateAge3To4 } from "../src/assessment/default-tk-template-age-3-4";
import { defaultTkTemplateAge5To6 } from "../src/assessment/default-tk-template-age-5-6";

describe("age template provisioning", () => {
  it.each([
    [3, 66],
    [5, 86],
  ])(
    "creates age %i once for the current school and marks growth measurements",
    async (age, count) => {
      const calls: Array<{ sql: string; values: unknown[] }> = [];
      let exists = false;
      let next = 0;
      const client = {
        query: async (sql: string, values: unknown[] = []) => {
          calls.push({ sql, values });
          if (
            sql.includes("SELECT id") &&
            sql.includes("FROM assessment_frameworks") &&
            values[1] === "DEFAULT_TK_REPORT_TEMPLATE"
          )
            return { rows: [{ id: "base" }], rowCount: 1 };
          if (sql.includes("SELECT i.id,i.description")) {
            const template =
              age === 3 ? defaultTkTemplateAge3To4 : defaultTkTemplateAge5To6;
            const rows = template.flatMap((area, ai) =>
              area.subAreas.flatMap((sub, si) =>
                sub.indicators.map((description, ii) => ({
                  id: `indicator-${ai}-${si}-${ii}`,
                  description,
                  area_position: ai + 1,
                  sub_position: si + 1,
                  indicator_position: ii + 1,
                })),
              ),
            );
            return { rows, rowCount: rows.length };
          }
          if (sql.startsWith("SELECT id FROM assessment_frameworks"))
            return exists
              ? { rows: [{ id: "variant" }], rowCount: 1 }
              : { rows: [], rowCount: 0 };
          if (sql.includes("INSERT INTO assessment_frameworks")) {
            exists = true;
            return { rows: [{ id: "variant" }], rowCount: 1 };
          }
          if (sql.includes("RETURNING id"))
            return { rows: [{ id: `id-${++next}` }], rowCount: 1 };
          return { rows: [], rowCount: 0 };
        },
      };
      expect(await ensureAgeTemplate(client as never, "school-a", age)).toBe(
        "variant",
      );
      const indicatorCount = () =>
        calls
          .filter((call) => call.sql.startsWith("INSERT INTO indicators"))
          .reduce(
            (total, call) => total + JSON.parse(String(call.values[2])).length,
            0,
          );
      expect(indicatorCount()).toBe(count);
      expect(
        calls.filter((call) =>
          call.sql.includes("INSERT INTO indicator_narrative_metadata"),
        ),
      ).toHaveLength(1);
      expect(
        JSON.parse(
          String(
            calls.find((call) =>
              call.sql.includes("INSERT INTO indicator_narrative_metadata"),
            )?.values[1],
          ),
        ),
      ).toHaveLength(count);
      expect(
        calls
          .filter((call) => call.sql.startsWith("INSERT INTO indicators"))
          .every((call) => call.values[0] === "school-a"),
      ).toBe(true);
      await ensureAgeTemplate(client as never, "school-a", age);
      expect(indicatorCount()).toBe(count);
    },
  );
});
