import { describe, expect, it } from "vitest";
import { ageNarrativeMetadata } from "../src/assessment/age-narrative-metadata";
import { defaultTkTemplateAge3To4 } from "../src/assessment/default-tk-template-age-3-4";
import { defaultTkTemplateAge5To6 } from "../src/assessment/default-tk-template-age-5-6";
import { buildNarrativeDraft } from "../src/reports/narrative-generator";

describe.each([
  [3, defaultTkTemplateAge3To4, 66],
  [5, defaultTkTemplateAge5To6, 86],
] as const)("narasi usia %i", (age, template, count) => {
  it("covers all reviewed indicators without guessing if the template changes", () => {
    const items = template.flatMap((area, ai) =>
      area.subAreas.flatMap((sub, si) =>
        sub.indicators.map((description, ii) => ({ description, ai, si, ii })),
      ),
    );
    expect(items).toHaveLength(count);
    for (const item of items) {
      expect(
        ageNarrativeMetadata(
          age,
          item.ai + 1,
          item.si + 1,
          item.ii + 1,
          item.description,
        )?.narrativeLabel,
      ).toBeTruthy();
      expect(
        ageNarrativeMetadata(
          age,
          item.ai + 1,
          item.si + 1,
          item.ii + 1,
          item.description + " berubah",
        ),
      ).toBeNull();
    }
  });

  it("generates each area with mixed values and omits measurements", () => {
    for (const [ai, area] of template.entries()) {
      const assessments = area.subAreas.flatMap((sub, si) =>
        sub.indicators.map((description, ii) => {
          const metadata = ageNarrativeMetadata(
            age,
            ai + 1,
            si + 1,
            ii + 1,
            description,
          )!;
          return {
            indicatorId: `${ai}-${si}-${ii}`,
            description,
            rating: (["BSB", "BSH", "MB", "BB"] as const)[ii % 4],
            ...metadata,
          };
        }),
      );
      const input = {
        studentId: "student",
        semesterId: "semester",
        areaId: `area-${ai}`,
        studentName: "Alya Putri",
        areaName: area.name,
        assessments,
      };
      const draft = buildNarrativeDraft(input);
      expect(draft.content).toContain("Ananda Alya");
      expect(draft.content).not.toMatch(
        /\b(BB|MB|BSH|BSB)\b|serta kemampuan terkait lainnya/,
      );
      expect(
        draft.validationWarnings.some((warning) =>
          warning.includes("metadata narasi"),
        ),
      ).toBe(false);
      expect(draft.omittedIndicatorIds).toHaveLength(ai === 1 ? 4 : 0);
      expect(
        draft.coveredIndicatorIds.length + draft.omittedIndicatorIds.length,
      ).toBe(assessments.length);
      expect(buildNarrativeDraft(input)).toEqual(draft);
    }
  });
});

describe("semantik khusus usia", () => {
  it("keeps the same transitions for a mixed 3–4 moral assessment", () => {
    const indicators = defaultTkTemplateAge3To4[0].subAreas[0].indicators;
    const assessments = indicators.map((description, index) => ({
      indicatorId: String(index),
      description,
      rating: (["BSH", "MB", "BB"] as const)[index],
      ...ageNarrativeMetadata(3, 1, 1, index + 1, description)!,
    }));
    const draft = buildNarrativeDraft({
      studentId: "s",
      semesterId: "sem",
      areaId: "a",
      studentName: "Alya",
      areaName: "Agama",
      assessments,
    });
    expect(draft.content).toContain(
      "Perkembangan Ananda Alya dalam mengenali perilaku baik dan kurang baik telah berkembang sesuai harapan.",
    );
    expect(draft.content).toContain(
      "Selain itu, dalam pembiasaan nilai agama dan moral",
    );
    expect(draft.content).toContain(
      "menirukan doa pendek sesuai agamanya masih membutuhkan dukungan",
    );
    expect(draft.content).toContain("Untuk mendukung kemampuan tersebut");
  });
  it("treats tolerance in the supplied 3–4 motor section as religion, not a motor skill", () => {
    const description = defaultTkTemplateAge3To4[1].subAreas[0].indicators[0];
    expect(ageNarrativeMetadata(3, 2, 1, 1, description)).toMatchObject({
      semanticGroup: "agama-dan-moral",
      recommendationTags: ["agama"],
    });
  });
  it("only treats the 3–4 song preference as interest", () => {
    const description = defaultTkTemplateAge3To4[5].subAreas[0].indicators[1];
    expect(ageNarrativeMetadata(3, 6, 1, 2, description)).toMatchObject({
      semanticGroup: "seni-lagu-favorit",
      narrativeMode: "INTEREST",
      recommendationTags: [],
    });
    const singing = defaultTkTemplateAge5To6[5].subAreas[1].indicators[0];
    expect(ageNarrativeMetadata(5, 6, 2, 1, singing)?.narrativeMode).toBe(
      "DEVELOPMENTAL",
    );
  });
});
