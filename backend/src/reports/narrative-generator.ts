import { createHash } from "crypto";

export const SMART_NARRATIVE_ENGINE_VERSION = "1.6.0";
export type NarrativeRating = "BB" | "MB" | "BSH" | "BSB";
export type NarrativeAssessment = {
  indicatorId: string;
  rating: NarrativeRating;
  description: string;
  semanticGroup?: string | null;
  competencyConcept?: string | null;
  narrativeLabel?: string | null;
  observationType?: "SKILL" | "SAFETY" | "MEASUREMENT" | null;
  recommendationTags?: string[] | null;
  metadataVersion?: number | null;
};
export type NarrativeDraft = {
  content: string;
  signature: string;
  coveredIndicatorIds: string[];
  omittedIndicatorIds: string[];
  validationWarnings: string[];
};

const recommendationCopy: Record<string, string> = {
  "motorik-kasar": "bermain gerak seperti meniru gerakan, melompat, dan berlari",
  "motorik-halus": "menggambar, menjiplak bentuk, dan membuat karya",
  bahasa: "bercerita, bercakap-cakap, dan membaca bersama",
  kognitif: "mengelompokkan benda, menyusun pola, dan mencari cara sederhana",
  sosial: "bermain bersama, berbagi, dan bekerja sama",
  seni: "bernyanyi, membuat irama, dan berkarya seni",
  agama: "membiasakan doa, salam, dan perilaku baik",
  kesehatan: "membiasakan kebersihan dan kemandirian diri",
  keselamatan: "mengenali tanda bahaya dan membicarakan keselamatan",
};
const recommendationBySemanticGroup: Record<string, string> = {
  "agama-dan-moral":
    "membiasakan doa, salam, dan perilaku baik dalam kegiatan sehari-hari",
  "motorik-kasar":
    "bermain meniru gerakan, melompat, dan berlari dengan aman",
  "koordinasi-objek":
    "bermain lempar-tangkap dan menendang bola ke arah sasaran",
  "motorik-halus":
    "menggambar, menjiplak bentuk, dan membuat karya dengan beragam bahan",
  "kesehatan-dan-keselamatan":
    "berlatih kebiasaan mandiri serta mengenali tanda bahaya melalui contoh sederhana",
  "kognitif-1":
    "bermain peran dengan benda sehari-hari dan mencoba berbagai cara untuk menyelesaikan masalah",
  "kognitif-2":
    "mengelompokkan benda, menyusun pola, dan membandingkan urutan melalui permainan",
  "kognitif-3":
    "membilang benda, mengenali lambang angka, dan bermain dengan huruf",
  "bahasa-1":
    "mendengarkan cerita, mengikuti arahan sederhana dalam permainan, dan berbincang tentang isi cerita",
  "bahasa-2":
    "bercerita, bertanya jawab, dan menyampaikan pendapat dalam percakapan sehari-hari",
  "bahasa-3":
    "bermain dengan bunyi dan simbol serta mencoba membuat coretan bermakna dan mengenali huruf",
  "sosial-1":
    "mengenali perasaan dan memilih kegiatan yang disukai bersama keluarga",
  "sosial-2":
    "merawat diri, berbagi, dan membantu orang lain",
  "sosial-3":
    "bermain bergiliran, mengikuti aturan sederhana, dan memperhatikan teman",
  "seni-1": "bernyanyi dan membuat irama dengan suara atau benda di sekitar",
  "seni-2":
    "bermain peran, menggambar benda di sekitar, dan membuat karya dengan beragam bahan",
};
const recommendationTagsBySemanticGroup: Record<string, string[]> = {
  "agama-dan-moral": ["agama"],
  "motorik-kasar": ["motorik-kasar"],
  "koordinasi-objek": ["motorik-kasar"],
  "motorik-halus": ["motorik-halus"],
  "kesehatan-dan-keselamatan": ["kesehatan", "keselamatan"],
  "kognitif-1": ["kognitif"],
  "kognitif-2": ["kognitif"],
  "kognitif-3": ["kognitif"],
  "bahasa-1": ["bahasa"],
  "bahasa-2": ["bahasa"],
  "bahasa-3": ["bahasa"],
  "sosial-1": ["sosial"],
  "sosial-2": ["sosial"],
  "sosial-3": ["sosial"],
  "seni-1": ["seni"],
  "seni-2": ["seni"],
};
const lowerFirst = (value: string) =>
  value[0] && value[1]?.toLowerCase() === value[1]
    ? `${value[0].toLowerCase()}${value.slice(1)}`
    : value;
const joinNaturally = (items: string[]) =>
  items.length < 2
    ? (items[0] ?? "")
    : items.length === 2
      ? `${items[0]} serta ${items[1]}`
      : `${items.slice(0, -1).join(", ")}, serta ${items.at(-1)}`;
const displayName = (name: string, nickname?: string | null) =>
  nickname?.trim() || name.trim().split(/\s+/)[0] || name;
const groupContext: Record<string, string> = {
  "agama-dan-moral": "pembiasaan nilai agama dan moral",
  "motorik-kasar": "kegiatan bermain gerak",
  "koordinasi-objek": "permainan dengan berbagai benda",
  "motorik-halus": "kegiatan menggunakan beragam media",
  "kesehatan-dan-keselamatan": "pembiasaan kesehatan dan keselamatan",
  "kognitif-1": "kegiatan mencari tahu dan menyelesaikan masalah sederhana",
  "kognitif-2": "permainan mengamati dan mengelompokkan benda",
  "kognitif-3": "kegiatan mengenal angka dan huruf",
  "bahasa-1": "kegiatan mendengarkan cerita dan percakapan",
  "bahasa-2": "percakapan sehari-hari",
  "bahasa-3": "permainan bunyi dan huruf",
  "sosial-1": "kegiatan mengenali diri dan perasaan",
  "sosial-2": "kegiatan merawat diri dan membantu orang lain",
  "sosial-3": "kegiatan bermain bersama",
  "seni-1": "kegiatan menikmati bunyi dan irama",
  "seni-2": "kegiatan berekspresi melalui seni",
};

function labels(items: NarrativeAssessment[], limit = 2) {
  return joinNaturally(
    items
      .slice(0, limit)
      .map((item) => lowerFirst(item.narrativeLabel || item.description)),
  );
}

type NarrativeGroup = {
  key: string;
  items: NarrativeAssessment[];
};

function groupBySemanticGroup(items: NarrativeAssessment[]): NarrativeGroup[] {
  const groups = new Map<string, NarrativeAssessment[]>();
  for (const item of items) {
    const key = item.semanticGroup?.trim() || item.indicatorId;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return Array.from(groups, ([key, groupItems]) => ({
    key,
    items: groupItems,
  }));
}

function contextFor(items: NarrativeAssessment[]) {
  const group = items[0]?.semanticGroup;
  if (group && groupContext[group]) return groupContext[group];
  const concept = items[0]?.competencyConcept?.trim();
  return concept && concept !== "kemampuan perkembangan"
    ? concept
    : "kegiatan pada aspek ini";
}

function recommendationFor(group: NarrativeGroup) {
  const tags = [
    ...new Set(group.items.flatMap((item) => item.recommendationTags ?? [])),
  ];
  if (!tags.length) return null;
  const specific = recommendationBySemanticGroup[group.key];
  if (specific) {
    const allowedTags = recommendationTagsBySemanticGroup[group.key] ?? [];
    return allowedTags.some((tag) => tags.includes(tag)) ? specific : null;
  }
  const fallback = tags.map((tag) => recommendationCopy[tag]).filter(Boolean);
  return fallback.length ? joinNaturally(fallback) : null;
}

function topicFor(items: NarrativeAssessment[]) {
  const group = items[0]?.semanticGroup ?? "";
  if (["motorik-kasar", "koordinasi-objek"].includes(group))
    return "gerak-tubuh";
  if (group.startsWith("kognitif-")) return "kognitif";
  if (group.startsWith("bahasa-")) return "bahasa";
  if (group.startsWith("sosial-")) return "sosial";
  if (group.startsWith("seni-")) return "seni";
  return group;
}

const topicLanguage: Record<
  string,
  {
    support: string;
    reinforcement: string;
  }
> = {
  "gerak-tubuh": {
    support: "melalui pengalaman bermain yang menyenangkan",
    reinforcement: "Pengalaman bermain yang serupa",
  },
  "motorik-halus": {
    support: "melalui kegiatan mencoba dengan beragam media",
    reinforcement: "Kegiatan mencoba dan berkarya yang serupa",
  },
  "agama-dan-moral": {
    support: "melalui pembiasaan dan teladan yang dilakukan secara konsisten",
    reinforcement: "Pembiasaan baik yang serupa",
  },
  bahasa: {
    support: "melalui percakapan, cerita, dan pendampingan yang hangat",
    reinforcement: "Percakapan dan kegiatan membaca yang serupa",
  },
  kognitif: {
    support: "melalui kesempatan mengamati, mencoba, dan menemukan",
    reinforcement: "Kesempatan mengamati dan mencoba yang serupa",
  },
  sosial: {
    support: "melalui kegiatan bersama dan pendampingan yang hangat",
    reinforcement: "Interaksi bersama yang serupa",
  },
  seni: {
    support: "melalui kesempatan berekspresi dengan beragam kegiatan seni",
    reinforcement: "Kegiatan berekspresi yang serupa",
  },
  "kesehatan-dan-keselamatan": {
    support: "melalui pembiasaan dan pendampingan sehari-hari",
    reinforcement: "Pembiasaan yang serupa",
  },
};

function languageFor(items: NarrativeAssessment[]) {
  return (
    topicLanguage[topicFor(items)] ?? {
      support: "melalui pendampingan yang hangat",
      reinforcement: "Pengalaman yang serupa",
    }
  );
}

function signature(input: {
  studentId: string;
  semesterId: string;
  areaId: string;
  studentName: string;
  nickname?: string | null;
  areaName: string;
  assessments: NarrativeAssessment[];
}) {
  const payload = input.assessments
    .map(
      (item) =>
        [
          item.indicatorId,
          item.rating,
          item.semanticGroup ?? "",
          item.competencyConcept ?? "",
          item.narrativeLabel ?? "",
          item.observationType ?? "",
          [...(item.recommendationTags ?? [])].sort(),
          item.metadataVersion ?? 0,
        ] as const,
    )
    .sort((left, right) => left[0].localeCompare(right[0]));
  return createHash("sha256")
    .update(
      JSON.stringify([
        SMART_NARRATIVE_ENGINE_VERSION,
        input.studentId,
        input.semesterId,
        input.areaId,
        input.studentName,
        input.nickname ?? "",
        input.areaName,
        payload,
      ]),
    )
    .digest("hex");
}

export function buildNarrativeDraft(input: {
  studentId: string;
  semesterId: string;
  areaId: string;
  studentName: string;
  nickname?: string | null;
  areaName: string;
  assessments: NarrativeAssessment[];
}): NarrativeDraft {
  const warnings: string[] = [];
  const measurementAssessments = input.assessments.filter(
    (item) => item.observationType === "MEASUREMENT",
  );
  const usable = input.assessments.filter(
    (item) => item.observationType !== "MEASUREMENT",
  );
  if (measurementAssessments.length)
    warnings.push(
      "Informasi pengukuran pertumbuhan tidak dimasukkan ke dalam narasi otomatis. Berat badan, tinggi badan, dan lingkar kepala dapat dicatat terpisah pada bagian Data Akhir Semester.",
    );
  const missingMetadata = usable.filter(
    (item) => !item.semanticGroup || !item.narrativeLabel,
  );
  if (missingMetadata.length)
    warnings.push(
      "Sebagian kemampuan dirangkum menggunakan nama butir penilaian. Periksa kembali kecocokan narasinya.",
    );
  const name = displayName(input.studentName, input.nickname);
  const byRating = (rating: NarrativeRating) =>
    usable.filter((item) => item.rating === rating);
  const veryStrong = byRating("BSB");
  const strong = byRating("BSH");
  const emerging = byRating("MB");
  const support = byRating("BB");
  const lines: string[] = [];
  const coveredIds = new Set<string>();
  const previousAssessments: NarrativeAssessment[] = [];

  const appendGroups = (
    rating: NarrativeRating,
    assessments: NarrativeAssessment[],
  ) => {
    const groups = groupBySemanticGroup(assessments);
    groups.forEach((group, index) => {
      const hasPrevious = lines.length > 0;
      const transition =
        hasPrevious && index === 0
          ? rating === "BB"
            ? "Sementara itu, "
            : "Selain itu, "
          : "";
      const subject = `Ananda ${name}`;
      const addition = index > 0 ? " juga" : "";
      const groupLabels = labels(group.items);
      const context = contextFor(group.items);
      let sentence: string;

      switch (rating) {
        case "BSB":
          sentence = `${transition}${subject}${addition} menunjukkan perkembangan yang sangat baik dalam ${context}, seperti ${groupLabels}.`;
          break;
        case "BSH":
          sentence = `${transition}${subject}${addition} menunjukkan perkembangan sesuai harapan dalam ${context}, seperti ${groupLabels}.`;
          break;
        case "MB":
          sentence = `${transition}${subject}${addition} mulai menunjukkan kemampuan ${groupLabels} dalam ${context}.`;
          break;
        case "BB": {
          const followsPreviousTopic = previousAssessments.some(
            (item) => topicFor([item]) === topicFor(group.items),
          );
          if (followsPreviousTopic) {
            sentence = `Adapun kemampuan Ananda ${name} dalam ${groupLabels} masih membutuhkan dukungan dan pendampingan ${languageFor(group.items).support}.`;
          } else if (
            hasPrevious &&
            group.key === "motorik-halus"
          ) {
            sentence = `${transition}keterampilan motorik halus Ananda ${name} masih membutuhkan dukungan untuk ${groupLabels}.`;
          } else {
            sentence = `${transition}${subject}${addition} masih membutuhkan dukungan dan pendampingan ${languageFor(group.items).support} untuk ${groupLabels}.`;
          }
          break;
        }
      }

      lines.push(sentence);
      group.items.slice(0, 2).forEach((item) => coveredIds.add(item.indicatorId));
    });
    previousAssessments.push(...assessments);
  };

  appendGroups("BSB", veryStrong);
  appendGroups("BSH", strong);
  appendGroups("MB", emerging);
  appendGroups("BB", support);

  const recommendations = groupBySemanticGroup(support)
    .map(recommendationFor)
    .filter((recommendation): recommendation is string => Boolean(recommendation))
    .slice(0, 2);
  if (recommendations.length)
    lines.push(
      `Untuk mendukung kemampuan tersebut, keluarga dapat mengajak Ananda ${name} ${joinNaturally(recommendations)}.`,
    );
  if (
    !emerging.length &&
    !support.length &&
    (veryStrong.length || strong.length)
  )
    lines.push(
    `${languageFor(veryStrong.length ? veryStrong : strong).reinforcement} dapat terus diberikan agar perkembangan Ananda ${name} semakin mantap.`,
    );
  if (!usable.length)
    warnings.push(
      "Belum ada kemampuan perkembangan yang dapat dirangkum pada aspek ini.",
    );
  const unrepresented = usable.filter(
    (item) => !coveredIds.has(item.indicatorId),
  );
  if (unrepresented.length)
    warnings.push(
      "Sebagian kemampuan tidak tercantum satu per satu dalam narasi otomatis. Periksa kembali butir penilaiannya sebelum menggunakan draf.",
    );
  if (/(Pada kegiatan [^.]+\. Pada kegiatan)/.test(lines.join(" ")))
    warnings.push("Konteks kegiatan terulang; tinjau draf sebelum digunakan.");
  if (lines.some((line) => line.length > 330))
    warnings.push(
      "Salah satu kalimat cukup panjang; pertimbangkan menyederhanakan draf.",
    );
  return {
    content: lines.join(" "),
    signature: signature(input),
    coveredIndicatorIds: usable
      .filter((item) => coveredIds.has(item.indicatorId))
      .map((item) => item.indicatorId),
    omittedIndicatorIds: [
      ...measurementAssessments.map((item) => item.indicatorId),
      ...unrepresented.map((item) => item.indicatorId),
    ],
    validationWarnings: warnings,
  };
}
