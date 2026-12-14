import { describe, expect, it } from "vitest";
import { defaultTkTemplateAge3To4 } from "../src/assessment/default-tk-template-age-3-4";
import { defaultTkTemplateAge5To6 } from "../src/assessment/default-tk-template-age-5-6";

describe("reference age report templates", () => {
  it.each([
    ["3–4", defaultTkTemplateAge3To4, [3, 19, 18, 4, 12, 10]],
    ["5–6", defaultTkTemplateAge5To6, [6, 21, 17, 18, 16, 8]],
  ])("retains the area order and reference indicator counts for %s", (_age, areas, counts) => {
    expect(areas.map((area) => area.name)).toEqual([
      "Nilai-Nilai Agama dan Moral", "Fisik Motorik", "Kognitif", "Bahasa", "Sosial Emosional", "Seni",
    ]);
    expect(areas.map((area) => area.subAreas.reduce((sum, item) => sum + item.indicators.length, 0))).toEqual(counts);
    expect(areas.flatMap((area) => area.subAreas.flatMap((item) => item.indicators)).every((item) => item.trim().length > 0)).toBe(true);
  });
});
