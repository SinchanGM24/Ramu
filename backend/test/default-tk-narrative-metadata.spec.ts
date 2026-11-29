import { describe, expect, it } from "vitest";
import {
  defaultTkIndicatorCount,
  defaultTkTemplate,
} from "../src/assessment/default-tk-template";
import {
  DEFAULT_TK_NARRATIVE_METADATA_VERSION,
  defaultTkNarrativeMetadata,
} from "../src/assessment/default-tk-narrative-metadata";

describe("default TK narrative metadata", () => {
  it("covers every indicator in the default template", () => {
    const paths = defaultTkTemplate.flatMap((area, areaIndex) =>
      area.subAreas.flatMap((subArea, subAreaIndex) =>
        subArea.indicators.map((description, indicatorIndex) => ({
          areaPosition: areaIndex + 1,
          subAreaPosition: subAreaIndex + 1,
          indicatorPosition: indicatorIndex + 1,
          description,
        })),
      ),
    );
    expect(paths).toHaveLength(defaultTkIndicatorCount);
    expect(
      paths.every(
        (path) => defaultTkNarrativeMetadata(path).narrativeLabel.length > 0,
      ),
    ).toBe(true);
  });

  it("uses curated groups for motor skills and omits physical measurements", () => {
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 2,
        subAreaPosition: 1,
        indicatorPosition: 4,
        description: "Melempar sesuatu secara terarah",
      }),
    ).toMatchObject({
      semanticGroup: "koordinasi-objek",
      recommendationTags: ["motorik-kasar"],
    });
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 2,
        subAreaPosition: 3,
        indicatorPosition: 1,
        description: "Berat badan sesuai tingkat usia",
      }),
    ).toMatchObject({ observationType: "MEASUREMENT" });
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 4,
        subAreaPosition: 2,
        indicatorPosition: 1,
        description: "Mengulang kalimat sederhana",
      }),
    ).toMatchObject({
      semanticGroup: "bahasa-2",
      recommendationTags: ["bahasa"],
    });
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 4,
        subAreaPosition: 1,
        indicatorPosition: 2,
        description: "Mengerti dua perintah yang diberikan bersamaan",
      }).narrativeLabel,
    ).toBe("memahami dua arahan sederhana");
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 5,
        subAreaPosition: 3,
        indicatorPosition: 4,
        description: "Menunjukkan rasa empati",
      }).narrativeLabel,
    ).toBe("menunjukkan rasa empati");
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 6,
        subAreaPosition: 1,
        indicatorPosition: 1,
        description:
          "Senang mendengarkan berbagai macam musik atau lagu kesukaannya",
      }),
    ).toMatchObject({
      narrativeLabel: "menikmati beragam musik",
      narrativeMode: "INTEREST",
    });
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 6,
        subAreaPosition: 2,
        indicatorPosition: 1,
        description: "Memilih jenis lagu yang disukai",
      }),
    ).toMatchObject({
      narrativeLabel: "memilih lagu yang disukainya",
      narrativeMode: "INTEREST",
    });
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 6,
        subAreaPosition: 2,
        indicatorPosition: 2,
        description: "Bernyanyi sendiri",
      }).narrativeMode,
    ).toBe("DEVELOPMENTAL");
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 5,
        subAreaPosition: 1,
        indicatorPosition: 6,
        description: "Bangga terhadap hasil karya sendiri",
      }).narrativeLabel,
    ).toBe("bangga terhadap hasil karya sendiri");
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 5,
        subAreaPosition: 3,
        indicatorPosition: 1,
        description:
          "Menunjukkan antusiasme dalam melakukan permainan kompetitif secara positif",
      }).narrativeLabel,
    ).toBe(
      "menunjukkan antusiasme saat mengikuti permainan kompetitif secara positif",
    );
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 6,
        subAreaPosition: 2,
        indicatorPosition: 5,
        description:
          "Menggunakan dialog, perilaku, dan berbagai materi dalam menceritakan suatu cerita",
      }).narrativeLabel,
    ).toBe("menggunakan dialog, perilaku, dan berbagai media saat bercerita");
    expect(
      defaultTkNarrativeMetadata({
        areaPosition: 6,
        subAreaPosition: 2,
        indicatorPosition: 9,
        description: "Mendeskripsikan sesuatu dengan ekspresif yang berirama",
      }).narrativeLabel,
    ).toBe("mendeskripsikan sesuatu secara ekspresif dan berirama");
    expect(DEFAULT_TK_NARRATIVE_METADATA_VERSION).toBe(4);
  });
});
