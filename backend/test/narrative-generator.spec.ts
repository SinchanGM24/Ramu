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
      "Perkembangan Ananda Rizky dalam mengenal suara hewan dan benda di sekitarnya telah berkembang sesuai harapan.",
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
    expect(content.coveredIndicatorIds).toEqual([
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
    expect(content.omittedIndicatorIds).toEqual([]);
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
      "tampak sangat baik",
    );
    expect(content.content).toContain(
      "Selain itu, kemampuan Ananda Alya dalam menjiplak bentuk sederhana telah berkembang sesuai harapan.",
    );
    expect(content.content).toContain(
      "Dalam kegiatan yang melibatkan koordinasi dengan benda, Ananda Alya juga mulai menunjukkan kemampuan melempar benda ke arah tujuan.",
    );
    expect(content.content).toContain(
      "Adapun kemampuan Ananda Alya dalam melompat, meloncat, dan berlari secara terkoordinasi masih membutuhkan dukungan dan pendampingan",
    );
    expect(content.content).not.toContain("Pada kegiatan gerak tubuh");
    expect(content.content).toContain(
      "berbagai permainan gerak seperti melompat, berlari, dan bermain bola",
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
      "Perkembangan Ananda Abdul dalam menirukan beragam gerakan dan mengantisipasi gerakan telah berkembang sesuai harapan.",
    );
    expect(draft.content).toContain(
      "Selain itu, dalam kegiatan gerak tubuh, Ananda Abdul mulai menunjukkan kemampuan bergelayut dan melempar benda ke arah tujuan.",
    );
    expect(draft.content).toContain(
      "Sementara itu, Ananda Abdul masih membutuhkan dukungan dan pendampingan, baik saat mengoordinasikan mata dan tangan maupun saat membentuk karya dengan berbagai media.",
    );
    expect(draft.content).toContain(
      "Untuk mendukung kemampuan tersebut, kegiatan menggambar, menjiplak, dan berkarya dengan beragam media dapat memberi Ananda Abdul kesempatan untuk mencoba dan berkarya.",
    );
    expect(draft.content).not.toContain("motorik halus");
  });

  it("uses parallel alternatives for paired support labels with an internal conjunction", () => {
    const draft = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Abdul",
      areaName: "Fisik Motorik",
      assessments: [
        {
          indicatorId: "strong-fine-motor",
          rating: "BSH",
          semanticGroup: "motorik-halus",
          narrativeLabel: "mengontrol gerakan tangan",
          description: "x",
        },
        {
          indicatorId: "support-coordination",
          rating: "BB",
          semanticGroup: "motorik-halus",
          narrativeLabel: "mengoordinasikan mata dan tangan",
          description: "x",
          recommendationTags: ["motorik-halus"],
        },
        {
          indicatorId: "support-art",
          rating: "BB",
          semanticGroup: "motorik-halus",
          narrativeLabel: "membentuk karya dengan berbagai media",
          description: "x",
          recommendationTags: ["motorik-halus"],
        },
      ],
    });

    expect(draft.content).toContain(
      "Adapun Ananda Abdul masih membutuhkan dukungan dan pendampingan, baik saat mengoordinasikan mata dan tangan maupun saat membentuk karya dengan berbagai media.",
    );
  });

  it("separates an internal conjunction from the final paired 'dan'", () => {
    const draft = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Alya",
      areaName: "Fisik Motorik",
      assessments: [
        {
          indicatorId: "gross-motor",
          rating: "BSH",
          semanticGroup: "motorik-kasar",
          narrativeLabel: "melompat, meloncat, dan berlari secara terkoordinasi",
          description: "x",
        },
        {
          indicatorId: "object-coordination",
          rating: "BSH",
          semanticGroup: "koordinasi-objek",
          narrativeLabel: "melempar benda ke arah tujuan",
          description: "x",
        },
      ],
    });

    expect(draft.content).toContain(
      "Perkembangan Ananda Alya dalam melompat, meloncat, dan berlari secara terkoordinasi, dan melempar benda ke arah tujuan telah berkembang sesuai harapan.",
    );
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
    expect(draft.content).toBe(
      "Perkembangan Ananda Abdul dalam mengenal fungsi benda di sekitarnya dan mengelompokkan benda berdasarkan cirinya telah berkembang sesuai harapan. Selain itu, dalam kegiatan menemukan dan memecahkan masalah sederhana, Ananda Abdul mulai menunjukkan kemampuan menggunakan benda dalam permainan simbolik dan mengenali hubungan sebab dan akibat. Adapun kemampuan Ananda Abdul dalam mengenal lambang huruf masih membutuhkan dukungan dan pendampingan melalui kesempatan mengamati, mencoba, dan menemukan. Untuk mendukung kemampuan tersebut, permainan mengelompokkan benda, menyusun pola, dan mencari cara sederhana dapat menjadi kegiatan yang dapat dilakukan bersama Ananda Abdul.",
    );
    expect(draft.content).not.toMatch(/\bkarena\b|\bsehingga\b/i);
  });

  it("uses a contextual transition instead of repeating 'Selain itu'", () => {
    const draft = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Abdul",
      areaName: "Kognitif",
      assessments: [
        {
          indicatorId: "strong",
          rating: "BSB",
          semanticGroup: "kognitif-1",
          narrativeLabel: "menemukan cara menggunakan benda",
          description: "x",
        },
        {
          indicatorId: "expected",
          rating: "BSH",
          semanticGroup: "kognitif-2",
          narrativeLabel: "mengelompokkan benda berdasarkan cirinya",
          description: "x",
        },
        {
          indicatorId: "emerging",
          rating: "MB",
          semanticGroup: "kognitif-3",
          narrativeLabel: "mengenal lambang bilangan",
          description: "x",
        },
      ],
    });

    expect(draft.content.match(/Selain itu,/g)).toHaveLength(1);
    expect(draft.content).toContain(
      "Dalam kegiatan mengenal simbol dan bilangan, Ananda Abdul juga mulai menunjukkan kemampuan mengenal lambang bilangan.",
    );
  });

  it("transitions between support recommendations from different development areas", () => {
    const draft = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Alya",
      areaName: "Fisik Motorik",
      assessments: [
        {
          indicatorId: "fine-motor",
          rating: "BB",
          semanticGroup: "motorik-halus",
          narrativeLabel: "membentuk karya dengan berbagai media",
          description: "x",
          recommendationTags: ["motorik-halus"],
        },
        {
          indicatorId: "language",
          rating: "BB",
          semanticGroup: "bahasa-1",
          narrativeLabel: "memahami cerita yang dibacakan",
          description: "x",
          recommendationTags: ["bahasa"],
        },
      ],
    });

    expect(draft.content).toContain(
      "Untuk mendukung kemampuan tersebut, kegiatan menggambar, menjiplak, dan berkarya dengan beragam media dapat memberi Ananda Alya kesempatan untuk mencoba dan berkarya.",
    );
    expect(draft.content).toContain(
      "Sebagai pilihan lain, kegiatan bercerita, bercakap-cakap, dan membaca bersama dapat menjadi kesempatan untuk mendampingi Ananda Alya.",
    );
    expect(draft.content).not.toContain("serta");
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
    "starts %s narratives with the development opener",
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

      expect(draft.content).toMatch(/^Perkembangan Ananda Abdul dalam\b/);
    },
  );

  it.each([
    [
      "BSB",
      "Dalam kegiatan bermusik, Ananda Nara sangat menikmati beragam musik dan memilih lagu yang disukainya dengan antusias.",
    ],
    [
      "BSH",
      "Dalam kegiatan bermusik, Ananda Nara menikmati beragam musik dan memilih lagu yang disukainya.",
    ],
    [
      "MB",
      "Dalam kegiatan bermusik, Ananda Nara mulai menikmati beragam musik dan memilih lagu yang disukainya.",
    ],
    [
      "BB",
      "Dalam kegiatan bermusik, Ananda Nara masih dapat diajak menikmati beragam musik dan memilih lagu yang disukainya.",
    ],
  ] as const)(
    "describes music interest naturally for %s without treating it as a skill",
    (rating, expectedSentence) => {
      const draft = buildNarrativeDraft({
        studentId: "student",
        semesterId: "semester",
        areaId: "area",
        studentName: "Nara Putri",
        areaName: "Seni",
        assessments: [
          {
            indicatorId: "music-interest",
            rating,
            semanticGroup: "seni-1",
            narrativeLabel: "menikmati beragam musik",
            description: "Senang mendengarkan berbagai macam musik",
            narrativeMode: "INTEREST",
            recommendationTags: ["seni"],
          },
          {
            indicatorId: "song-choice",
            rating,
            semanticGroup: "seni-2",
            narrativeLabel: "memilih lagu yang disukainya",
            description: "Memilih jenis lagu yang disukai",
            narrativeMode: "INTEREST",
            recommendationTags: ["seni"],
          },
        ],
      });

      expect(draft.content).toContain(expectedSentence);
      expect(draft.content).not.toContain("Perkembangan Ananda Nara dalam");
      expect(draft.coveredIndicatorIds).toEqual([
        "music-interest",
        "song-choice",
      ]);
      expect(draft.omittedIndicatorIds).toEqual([]);
    },
  );

  it("keeps music interest transitions connected when the indicators have different ratings", () => {
    const draft = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Nara Putri",
      areaName: "Seni",
      assessments: [
        {
          indicatorId: "music-interest",
          rating: "BSH",
          semanticGroup: "seni-1",
          narrativeLabel: "menikmati beragam musik",
          description: "Senang mendengarkan berbagai macam musik",
          narrativeMode: "INTEREST",
        },
        {
          indicatorId: "song-choice",
          rating: "MB",
          semanticGroup: "seni-2",
          narrativeLabel: "memilih lagu yang disukainya",
          description: "Memilih jenis lagu yang disukai",
          narrativeMode: "INTEREST",
        },
      ],
    });

    expect(draft.content).toContain(
      "Dalam kegiatan bermusik, Ananda Nara menikmati beragam musik.",
    );
    expect(draft.content).toContain(
      "Selain itu, Ananda Nara mulai memilih lagu yang disukainya.",
    );
    expect(draft.content).not.toMatch(/lagu kesukaannya.*lagu yang disukai/);
  });

  it("does not repeat the music activity context across different ratings", () => {
    const draft = buildNarrativeDraft({
      studentId: "student",
      semesterId: "semester",
      areaId: "area",
      studentName: "Nara Putri",
      areaName: "Seni",
      assessments: [
        {
          indicatorId: "music-interest",
          rating: "BSH",
          semanticGroup: "seni-1",
          narrativeLabel: "menikmati beragam musik",
          description: "Senang mendengarkan berbagai macam musik",
          narrativeMode: "INTEREST",
        },
        {
          indicatorId: "song-choice",
          rating: "BSB",
          semanticGroup: "seni-2",
          narrativeLabel: "memilih lagu yang disukainya",
          description: "Memilih jenis lagu yang disukai",
          narrativeMode: "INTEREST",
        },
      ],
    });

    expect(draft.content.match(/Dalam kegiatan bermusik/g)).toHaveLength(1);
    expect(draft.content).toContain(
      "Dalam kegiatan bermusik, Ananda Nara memilih lagu yang disukainya dengan antusias.",
    );
    expect(draft.content).toContain(
      "Selain itu, Ananda Nara menikmati beragam musik.",
    );
  });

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
          semanticGroup: "seni-1",
          narrativeLabel: "menikmati beragam musik",
          description: "menikmati beragam musik",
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
          narrativeLabel: "menikmati berbagai jenis musik",
        },
      ],
    };
    expect(buildNarrativeDraft(base).signature).not.toBe(
      buildNarrativeDraft(renamed).signature,
    );
    const reclassified = {
      ...base,
      assessments: [
        {
          ...base.assessments[0],
          narrativeMode: "INTEREST" as const,
        },
      ],
    };
    expect(buildNarrativeDraft(base).signature).not.toBe(
      buildNarrativeDraft(reclassified).signature,
    );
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
