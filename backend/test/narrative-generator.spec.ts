import { describe, expect, it } from "vitest";
import { buildNarrativeDraft } from "../src/reports/narrative-generator";

describe("buildNarrativeDraft", () => {
  it("maps achievements, developing abilities, and practice needs into a natural parent-facing narrative", () => {
    const content = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Rizky",
      areaName: "Bahasa",
      assessments: [
        {
          indicatorId: "1",
          rating: "BSH",
          semanticGroup: "bahasa-3",
          narrativeLabel: "mengenal suara hewan dan benda di sekitarnya",
          description: "mengenal suara hewan dan benda di sekitarnya",
        },
        {
          indicatorId: "2",
          rating: "MB",
          semanticGroup: "bahasa-1",
          narrativeLabel: "menyimak perkataan orang lain",
          description: "menyimak perkataan orang lain",
        },
        {
          indicatorId: "3",
          rating: "BB",
          semanticGroup: "bahasa-2",
          narrativeLabel: "mengulang kalimat sederhana",
          description: "mengulang kalimat sederhana",
          recommendationTags: ["bahasa"],
        },
      ],
    });

    expect(content.content).toContain(
      "Ananda Rizky menunjukkan perkembangan sesuai harapan dalam permainan bunyi dan huruf, seperti mengenal suara hewan dan benda di sekitarnya",
    );
    expect(content.content).toContain(
      "mulai menunjukkan kemampuan menyimak perkataan orang lain",
    );
    expect(content.content).toContain(
      "masih membutuhkan dukungan dan pendampingan melalui percakapan, cerita, dan pendampingan yang hangat",
    );
    expect(content.content).not.toContain("BSH");
  });

  it("keeps all-strong narratives encouraging and limits long indicator lists", () => {
    const content = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Alya",
      areaName: "Fisik Motorik",
      assessments: Array.from({ length: 6 }, (_, index) => ({
        indicatorId: String(index),
        rating: "BSH" as const,
        semanticGroup: "motorik-halus",
        narrativeLabel: `kemampuan ${index + 1}`,
        description: `kemampuan ${index + 1}`,
      })),
    });

    expect(content.content).toContain(
      "Kegiatan mencoba dan berkarya yang serupa dapat terus diberikan",
    );
    expect(content.content).not.toContain("kemampuan 6");
    expect(content.coveredIndicatorIds).toEqual(["0", "1"]);
    expect(content.omittedIndicatorIds).toEqual(["2", "3", "4", "5"]);
    expect(content.validationWarnings).toContain(
      "Sebagian kemampuan tidak tercantum satu per satu dalam narasi otomatis. Periksa kembali butir penilaiannya sebelum menggunakan draf.",
    );
  });

  it("uses semantic context and a supportive recommendation rather than a long mixed list", () => {
    const content = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Alya Putri",
      areaName: "Fisik Motorik",
      assessments: [
        {
          indicatorId: "1",
          rating: "BSB",
          semanticGroup: "motorik-halus",
          narrativeLabel: "membuat berbagai bentuk garis dan lingkaran",
          description: "x",
        },
        {
          indicatorId: "2",
          rating: "BSH",
          semanticGroup: "motorik-halus",
          narrativeLabel: "menjiplak bentuk sederhana",
          description: "x",
        },
        {
          indicatorId: "3",
          rating: "MB",
          semanticGroup: "koordinasi-objek",
          narrativeLabel: "melempar benda ke arah tujuan",
          description: "x",
        },
        {
          indicatorId: "4",
          rating: "BB",
          semanticGroup: "motorik-kasar",
          narrativeLabel:
            "melompat, meloncat, dan berlari secara terkoordinasi",
          description: "x",
          recommendationTags: ["motorik-kasar"],
        },
      ],
    });
    expect(content.content).toContain(
      "menunjukkan perkembangan yang sangat baik",
    );
    expect(content.content).toContain(
      "Selain itu, Ananda Alya menunjukkan perkembangan sesuai harapan dalam kegiatan menggunakan beragam media, seperti menjiplak bentuk sederhana.",
    );
    expect(content.content).toContain(
      "Selain itu, Ananda Alya mulai menunjukkan kemampuan melempar benda ke arah tujuan dalam permainan dengan berbagai benda.",
    );
    expect(content.content).toContain(
      "Adapun kemampuan Ananda Alya dalam melompat, meloncat, dan berlari secara terkoordinasi masih membutuhkan dukungan dan pendampingan",
    );
    expect(content.content).not.toContain("Pada kegiatan gerak tubuh");
    expect(content.content).toContain(
      "bermain meniru gerakan, melompat, dan berlari dengan aman",
    );
    expect(content.content).not.toContain("serta kemampuan terkait lainnya");
  });

  it("connects movement and fine-motor observations in a flowing narrative", () => {
    const draft = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Abdul",
      areaName: "Fisik Motorik",
      assessments: [
        {
          indicatorId: "1",
          rating: "BSH",
          semanticGroup: "motorik-kasar",
          narrativeLabel: "menirukan beragam gerakan",
          description: "x",
        },
        {
          indicatorId: "2",
          rating: "BSH",
          semanticGroup: "motorik-kasar",
          narrativeLabel: "mengantisipasi gerakan",
          description: "x",
        },
        {
          indicatorId: "3",
          rating: "MB",
          semanticGroup: "motorik-kasar",
          narrativeLabel: "bergelayut",
          description: "x",
        },
        {
          indicatorId: "4",
          rating: "MB",
          semanticGroup: "koordinasi-objek",
          narrativeLabel: "melempar benda ke arah tujuan",
          description: "x",
        },
        {
          indicatorId: "5",
          rating: "BB",
          semanticGroup: "motorik-halus",
          narrativeLabel: "mengoordinasikan mata dan tangan",
          description: "x",
          recommendationTags: ["motorik-halus"],
        },
        {
          indicatorId: "6",
          rating: "BB",
          semanticGroup: "motorik-halus",
          narrativeLabel: "membentuk karya dengan berbagai media",
          description: "x",
          recommendationTags: ["motorik-halus"],
        },
      ],
    });

    expect(draft.content).toContain(
      "menirukan beragam gerakan serta mengantisipasi gerakan",
    );
    expect(draft.content).toContain(
      "Selain itu, Ananda Abdul mulai menunjukkan kemampuan bergelayut dalam kegiatan bermain gerak.",
    );
    expect(draft.content).toContain(
      "Ananda Abdul juga mulai menunjukkan kemampuan melempar benda ke arah tujuan dalam permainan dengan berbagai benda.",
    );
    expect(draft.content).toContain(
      "Sementara itu, keterampilan motorik halus Ananda Abdul masih membutuhkan dukungan untuk mengoordinasikan mata dan tangan serta membentuk karya dengan berbagai media.",
    );
    expect(draft.content).toContain(
      "Untuk mendukung kemampuan tersebut, keluarga dapat mengajak Ananda Abdul menggambar, menjiplak bentuk, dan membuat karya dengan beragam bahan.",
    );
    expect(draft.content).not.toContain("Pada kegiatan motorik halus");
    expect(
      draft.content
        .split(". ")
        .every((sentence) => sentence.includes("Ananda Abdul")),
    ).toBe(true);
  });

  it("keeps cognitive observations connected without adding unsupported causes", () => {
    const draft = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Abdul",
      areaName: "Kognitif",
      assessments: [
        {
          indicatorId: "1",
          rating: "BSH",
          semanticGroup: "kognitif-1",
          narrativeLabel: "mengenal fungsi benda di sekitarnya",
          description: "x",
        },
        {
          indicatorId: "2",
          rating: "BSH",
          semanticGroup: "kognitif-2",
          narrativeLabel: "mengelompokkan benda berdasarkan cirinya",
          description: "x",
        },
        {
          indicatorId: "3",
          rating: "MB",
          semanticGroup: "kognitif-1",
          narrativeLabel: "menggunakan benda dalam permainan simbolik",
          description: "x",
        },
        {
          indicatorId: "4",
          rating: "MB",
          semanticGroup: "kognitif-1",
          narrativeLabel: "mengenali hubungan sebab dan akibat",
          description: "x",
        },
        {
          indicatorId: "5",
          rating: "BB",
          semanticGroup: "kognitif-3",
          narrativeLabel: "mengenal lambang huruf",
          description: "x",
          recommendationTags: ["kognitif"],
        },
      ],
    });
    expect(draft.content).toContain(
      "dalam kegiatan mencari tahu dan menyelesaikan masalah sederhana, seperti mengenal fungsi benda di sekitarnya",
    );
    expect(draft.content).toContain(
      "Ananda Abdul juga menunjukkan perkembangan sesuai harapan dalam permainan mengamati dan mengelompokkan benda, seperti mengelompokkan benda berdasarkan cirinya",
    );
    expect(draft.content).toContain(
      "Adapun kemampuan Ananda Abdul dalam mengenal lambang huruf masih membutuhkan dukungan dan pendampingan melalui kesempatan mengamati, mencoba, dan menemukan.",
    );
    expect(draft.content).toContain(
      "keluarga dapat mengajak Ananda Abdul membilang benda, mengenali lambang angka, dan bermain dengan huruf",
    );
    expect(draft.content).not.toMatch(/\bkarena\b|\bsehingga\b/i);
  });

  it("explains that physical measurements are recorded separately and omitted from narrative", () => {
    const draft = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Alya",
      areaName: "Fisik Motorik",
      assessments: [
        {
          indicatorId: "skill",
          rating: "BSH",
          semanticGroup: "motorik-kasar",
          narrativeLabel: "menirukan beragam gerakan",
          description: "x",
        },
        {
          indicatorId: "weight",
          rating: "BSH",
          semanticGroup: "pertumbuhan-fisik",
          narrativeLabel: "berat badan sesuai tingkat usia",
          description: "Berat badan sesuai tingkat usia",
          observationType: "MEASUREMENT",
        },
      ],
    });

    expect(draft.content).not.toContain("berat badan");
    expect(draft.coveredIndicatorIds).toContain("skill");
    expect(draft.coveredIndicatorIds).not.toContain("weight");
    expect(draft.omittedIndicatorIds).toEqual(["weight"]);
    expect(draft.validationWarnings).toContain(
      "Informasi pengukuran pertumbuhan tidak dimasukkan ke dalam narasi otomatis. Berat badan, tinggi badan, dan lingkar kepala dapat dicatat terpisah pada bagian Data Akhir Semester.",
    );
  });

  it.each(["BSB", "BSH", "MB", "BB"] as const)(
    "starts %s narratives with the child's name",
    (rating) => {
      const draft = buildNarrativeDraft({
        studentId: "student",
        semesterId: "semester",
        areaId: "area",
        studentName: "Abdul",
        areaName: "Fisik Motorik",
        assessments: [
          {
            indicatorId: "1",
            rating,
            semanticGroup: "motorik-kasar",
            narrativeLabel: "menirukan beragam gerakan",
            description: "x",
            recommendationTags: ["motorik-kasar"],
          },
        ],
      });

      expect(draft.content).toMatch(/^Ananda Abdul\b/);
    },
  );

  it.each([
    [
      "Nilai-Nilai Agama dan Moral",
      "agama-dan-moral",
      "mengucapkan salam dan membalas salam",
      "agama",
    ],
    ["Kognitif", "kognitif-2", "mengenal pola sederhana", "kognitif"],
    ["Bahasa", "bahasa-2", "menyampaikan pendapat sederhana", "bahasa"],
    ["Sosial Emosional", "sosial-3", "menunjukkan rasa empati", "sosial"],
    ["Seni", "seni-2", "mengekspresikan diri melalui karya seni", "seni"],
  ])(
    "keeps a warm, child-centred tone for %s",
    (areaName, semanticGroup, narrativeLabel, recommendationTag) => {
      const content = buildNarrativeDraft({
        studentId: "student",
        semesterId: "semester",
        areaId: "area",
        studentName: "Naya Putri",
        areaName,
        assessments: [
          {
            indicatorId: "1",
            rating: "BB",
            semanticGroup,
            narrativeLabel,
            description: narrativeLabel,
            recommendationTags: [recommendationTag],
          },
        ],
      });
      expect(content.content).toContain("Ananda Naya");
      const expectedSupport: Record<string, string> = {
        "agama-dan-moral": "pembiasaan dan teladan",
        "kognitif-2": "kesempatan mengamati",
        "bahasa-2": "percakapan, cerita",
        "sosial-3": "kegiatan bersama",
        "seni-2": "kesempatan berekspresi",
      };
      expect(content.content).toContain(expectedSupport[semanticGroup]);
      if (["agama-dan-moral", "bahasa-2"].includes(semanticGroup))
        expect(content.content).not.toContain("pengalaman bermain");
      expect(content.content).not.toMatch(
        /perlu berlatih|meningkatkan keterampilan|belum optimal|harus menguasai/i,
      );
    },
  );

  it("changes its traceability signature when narrative metadata changes", () => {
    const base = {
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Alya",
      areaName: "Bahasa",
      assessments: [
        {
          indicatorId: "1",
          rating: "MB" as const,
          semanticGroup: "bahasa-1",
          narrativeLabel: "menyimak cerita",
          description: "menyimak cerita",
          recommendationTags: ["bahasa"],
          metadataVersion: 2,
        },
      ],
    };
    const renamed = {
      ...base,
      assessments: [
        {
          ...base.assessments[0],
          narrativeLabel: "memahami cerita yang dibacakan",
        },
      ],
    };
    expect(buildNarrativeDraft(base).signature).not.toBe(
      buildNarrativeDraft(renamed).signature,
    );
    expect(buildNarrativeDraft(base).signature).not.toBe(
      buildNarrativeDraft({ ...base, nickname: "Naya" }).signature,
    );
    expect(
      buildNarrativeDraft({
        ...base,
        assessments: [
          {
            ...base.assessments[0],
            competencyConcept: "kemampuan menyimak",
          },
        ],
      }).signature,
    ).not.toBe(buildNarrativeDraft(base).signature);
  });

  it("only adds a tailored recommendation when its semantic group has an allowed tag", () => {
    const draft = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Alya",
      areaName: "Kognitif",
      assessments: [
        {
          indicatorId: "1",
          rating: "BB",
          semanticGroup: "kognitif-1",
          narrativeLabel: "menyelesaikan masalah sederhana",
          description: "menyelesaikan masalah sederhana",
          recommendationTags: ["bahasa"],
        },
      ],
    });

    expect(draft.content).not.toContain("Untuk mendukung kemampuan tersebut");
    expect(draft.coveredIndicatorIds).toEqual(["1"]);
    expect(draft.omittedIndicatorIds).toEqual([]);
  });

  it.each([
    [
      "Nilai-Nilai Agama dan Moral",
      "agama-dan-moral",
      "mengucapkan salam",
      "agama",
    ],
    ["Fisik Motorik", "motorik-kasar", "melompat dan berlari", "motorik-kasar"],
    ["Kognitif", "kognitif-1", "mengenal benda berdasarkan fungsi", "kognitif"],
    ["Bahasa", "bahasa-1", "memahami cerita yang dibacakan", "bahasa"],
    ["Sosial Emosional", "sosial-3", "menunjukkan rasa empati", "sosial"],
    ["Seni", "seni-2", "bernyanyi sendiri", "seni"],
  ])(
    "creates a complete, parent-facing paragraph for %s",
    (areaName, semanticGroup, label, tag) => {
      const draft = buildNarrativeDraft({
        studentId: "student",
        semesterId: "semester",
        areaId: "area",
        studentName: "Alya Putri",
        areaName,
        assessments: [
          {
            indicatorId: "1",
            rating: "BSH",
            semanticGroup,
            narrativeLabel: label,
            description: label,
            recommendationTags: [tag],
          },
          {
            indicatorId: "2",
            rating: "MB",
            semanticGroup,
            narrativeLabel: `mulai ${label}`,
            description: label,
            recommendationTags: [tag],
          },
          {
            indicatorId: "3",
            rating: "BB",
            semanticGroup,
            narrativeLabel: `mencoba ${label}`,
            description: label,
            recommendationTags: [tag],
          },
        ],
      });
      expect(draft.content).toContain("Ananda Alya");
      expect(draft.content).not.toMatch(/\bBB\b|\bMB\b|\bBSH\b|\bBSB\b/);
      expect(draft.validationWarnings).not.toContain(
        "Konteks kegiatan terulang; tinjau draf sebelum digunakan.",
      );
    },
  );
});
