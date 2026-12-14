import { createHash } from "crypto";

export const SMART_NARRATIVE_ENGINE_VERSION = "1.5.4";
export type NarrativeRating = "BB" | "MB" | "BSH" | "BSB";
export type NarrativeMode = "DEVELOPMENTAL" | "INTEREST";
export type NarrativeAssessment = {
  indicatorId: string;
  rating: NarrativeRating;
  description: string;
  semanticGroup?: string | null;
  narrativeLabel?: string | null;
  observationType?: "SKILL" | "SAFETY" | "MEASUREMENT" | null;
  narrativeMode?: NarrativeMode | null;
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
  "motorik-kasar":
    "Berbagai permainan gerak seperti melompat, berlari, dan bermain bola",
  "motorik-halus":
    "Kegiatan menggambar, menjiplak, dan berkarya dengan beragam media",
  bahasa: "Kegiatan bercerita, bercakap-cakap, dan membaca bersama",
  kognitif:
    "Permainan mengelompokkan benda, menyusun pola, dan mencari cara sederhana",
  sosial:
    "Kegiatan bermain bersama yang menumbuhkan kemandirian, empati, dan kerja sama",
  seni: "Kegiatan bernyanyi, bergerak mengikuti irama, dan berkarya seni",
  agama:
    "Pembiasaan baik dan kegiatan ibadah yang sesuai tahap perkembangan anak",
  kesehatan: "Pembiasaan menjaga kebersihan dan kemandirian diri",
  keselamatan:
    "Percakapan dan permainan sederhana mengenai keselamatan di lingkungan sekitar",
};
const lowerFirst = (value: string) =>
  value[0] && value[1]?.toLowerCase() === value[1]
    ? `${value[0].toLowerCase()}${value.slice(1)}`
    : value;
const joinNaturally = (items: string[]) => {
  if (items.length < 2) return items[0] ?? "";
  const hasInternalConjunction = items[0].includes(" dan ");
  return items.length === 2
    ? `${items[0]}${hasInternalConjunction ? ", dan " : " dan "}${items[1]}`
    : `${items.slice(0, -1).join(", ")}, dan ${items.at(-1)}`;
};
const displayName = (name: string, nickname?: string | null) =>
  nickname?.trim() || name.trim().split(/\s+/)[0] || name;
const groupContext: Record<string, string> = {
  "agama-dan-moral": "pembiasaan nilai agama dan moral",
  "motorik-kasar": "kegiatan gerak tubuh",
  "koordinasi-objek": "kegiatan yang melibatkan koordinasi dengan benda",
  "motorik-halus": "kegiatan motorik halus",
  "kesehatan-dan-keselamatan": "pembiasaan kesehatan dan keselamatan",
  "kognitif-1": "kegiatan menemukan dan memecahkan masalah sederhana",
  "kognitif-2": "kegiatan berpikir logis",
  "kognitif-3": "kegiatan mengenal simbol dan bilangan",
  "bahasa-1": "kegiatan menyimak dan memahami bahasa",
  "bahasa-2": "kegiatan berbahasa dan bercakap-cakap",
  "bahasa-3": "kegiatan keaksaraan awal",
  "sosial-1": "kegiatan yang menumbuhkan kesadaran diri",
  "sosial-2": "kegiatan bersama yang menumbuhkan tanggung jawab",
  "sosial-3": "kegiatan bermain bersama",
  "seni-1": "kegiatan menikmati bunyi dan irama",
  "seni-2": "kegiatan berekspresi melalui seni",
};

function selectedItems(items: NarrativeAssessment[], limit = 2) {
  const selected: NarrativeAssessment[] = [];
  const seenGroups = new Set<string>();
  for (const item of items)
    if (
      selected.length < limit &&
      !seenGroups.has(item.semanticGroup ?? item.indicatorId)
    ) {
      selected.push(item);
      seenGroups.add(item.semanticGroup ?? item.indicatorId);
    }
  for (const item of items)
    if (selected.length < limit && !selected.includes(item))
      selected.push(item);
  return selected;
}

function labelFor(item: NarrativeAssessment) {
  return lowerFirst(item.narrativeLabel || item.description);
}

function labels(items: NarrativeAssessment[], limit = 2) {
  return joinNaturally(
    selectedItems(items, limit).map((item) => labelFor(item)),
  );
}

function pairedSupportLabels(items: NarrativeAssessment[]) {
  const selected = selectedItems(items);
  const first = selected[0];
  const second = selected[1];
  if (
    selected.length !== 2 ||
    !first ||
    !second ||
    !labelFor(first).includes(" dan ")
  )
    return null;
  return `baik saat ${labelFor(first)} maupun saat ${labelFor(second)}`;
}

function contextFor(items: NarrativeAssessment[]) {
  const group = items[0]?.semanticGroup;
  return group && groupContext[group]
    ? groupContext[group]
    : "kegiatan pada aspek ini";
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
    growth: string;
    support: string;
    reinforcement: string;
    recommendation: (activities: string, name: string) => string;
  }
> = {
  "gerak-tubuh": {
    growth: "melalui berbagai pengalaman bermain",
    support: "melalui pengalaman bermain yang menyenangkan",
    reinforcement: "Pengalaman bermain yang serupa",
    recommendation: (activities, name) =>
      `${activities} dapat menjadi pilihan kegiatan yang menyenangkan bagi Ananda ${name}`,
  },
  "motorik-halus": {
    growth: "melalui kegiatan mencoba dan berkarya",
    support: "melalui kegiatan mencoba dengan beragam media",
    reinforcement: "Kegiatan mencoba dan berkarya yang serupa",
    recommendation: (activities, name) =>
      `${activities} dapat memberi Ananda ${name} kesempatan untuk mencoba dan berkarya`,
  },
  "agama-dan-moral": {
    growth: "melalui pembiasaan dan teladan sehari-hari",
    support: "melalui pembiasaan dan teladan yang dilakukan secara konsisten",
    reinforcement: "Pembiasaan baik yang serupa",
    recommendation: (activities, name) =>
      `${activities} dapat menjadi pembiasaan yang dilakukan bersama Ananda ${name}`,
  },
  bahasa: {
    growth: "melalui percakapan, cerita, dan kegiatan membaca",
    support: "melalui percakapan, cerita, dan pendampingan yang hangat",
    reinforcement: "Percakapan dan kegiatan membaca yang serupa",
    recommendation: (activities, name) =>
      `${activities} dapat menjadi kesempatan untuk mendampingi Ananda ${name}`,
  },
  kognitif: {
    growth: "melalui kesempatan mengamati, mencoba, dan menemukan",
    support: "melalui kesempatan mengamati, mencoba, dan menemukan",
    reinforcement: "Kesempatan mengamati dan mencoba yang serupa",
    recommendation: (activities, name) =>
      `${activities} dapat menjadi kegiatan yang dapat dilakukan bersama Ananda ${name}`,
  },
  sosial: {
    growth: "melalui interaksi bersama dan pendampingan yang hangat",
    support: "melalui kegiatan bersama dan pendampingan yang hangat",
    reinforcement: "Interaksi bersama yang serupa",
    recommendation: (activities, name) =>
      `${activities} dapat menjadi kesempatan untuk menemani Ananda ${name}`,
  },
  seni: {
    growth: "melalui pengalaman berekspresi dan berkarya",
    support: "melalui kesempatan berekspresi dengan beragam kegiatan seni",
    reinforcement: "Kegiatan berekspresi yang serupa",
    recommendation: (activities, name) =>
      `${activities} dapat menjadi kegiatan yang menyenangkan bagi Ananda ${name}`,
  },
  "kesehatan-dan-keselamatan": {
    growth: "melalui pembiasaan sehari-hari",
    support: "melalui pembiasaan dan pendampingan sehari-hari",
    reinforcement: "Pembiasaan yang serupa",
    recommendation: (activities, name) =>
      `${activities} dapat menjadi bagian dari pendampingan Ananda ${name}`,
  },
};

function languageFor(items: NarrativeAssessment[]) {
  return (
    topicLanguage[topicFor(items)] ?? {
      growth: "melalui berbagai pengalaman sehari-hari",
      support: "melalui pendampingan yang hangat",
      reinforcement: "Pengalaman yang serupa",
      recommendation: (activities: string, name: string) =>
        `${activities} dapat menjadi kesempatan yang baik bagi Ananda ${name}`,
    }
  );
}

function interestSentence(
  items: NarrativeAssessment[],
  rating: NarrativeRating,
  name: string,
  opening: "context" | "additional" | "subject-also",
) {
  const includesMusic = items.some((item) => item.semanticGroup === "seni-1");
  const includesSongChoice = items.some(
    (item) => item.semanticGroup === "seni-2",
  );
  const includesFavoriteRequest = items.some(
    (item) => item.semanticGroup === "seni-lagu-favorit",
  );
  const includesReading = items.some(
    (item) => item.semanticGroup === "minat-bacaan",
  );
  if (
    !includesMusic &&
    !includesSongChoice &&
    !includesFavoriteRequest &&
    !includesReading
  )
    throw new Error(
      "Interest narrative metadata must use a supported music semantic group.",
    );

  const musicAction = includesMusic
    ? rating === "BSB"
      ? "sangat menikmati beragam musik"
      : rating === "MB"
        ? "mulai menikmati beragam musik"
        : rating === "BB"
          ? "masih dapat diajak menikmati beragam musik"
          : "menikmati beragam musik"
    : "";
  const songChoiceAction = includesSongChoice
    ? rating === "BSB"
      ? "memilih lagu yang disukainya dengan antusias"
      : rating === "MB"
        ? includesMusic
          ? "memilih lagu yang disukainya"
          : "mulai memilih lagu yang disukainya"
        : rating === "BB"
          ? includesMusic
            ? "memilih lagu yang disukainya"
            : "masih dapat diajak memilih lagu yang disukainya"
          : "memilih lagu yang disukainya"
    : "";
  const favoriteRequestAction = includesFavoriteRequest
    ? rating === "MB"
      ? "mulai meminta lagu yang disukainya untuk diperdengarkan kembali"
      : rating === "BB"
        ? "masih dapat diajak meminta lagu yang disukainya untuk diperdengarkan kembali"
        : "meminta lagu yang disukainya untuk diperdengarkan kembali"
    : "";
  const readingAction = includesReading
    ? rating === "MB"
      ? "mulai menunjukkan minat dan penghargaan terhadap bacaan"
      : rating === "BB"
        ? "masih dapat diajak menikmati dan menghargai bacaan"
        : "menikmati dan menghargai bacaan"
    : "";
  const activity =
    opening === "context"
      ? includesReading
        ? "Dalam kegiatan membaca, "
        : "Dalam kegiatan bermusik, "
      : opening === "additional"
        ? "Selain itu, "
        : "";
  const subject = `Ananda ${name}${opening === "subject-also" ? " juga" : ""}`;
  return `${activity}${subject} ${joinNaturally(
    [
      musicAction,
      songChoiceAction,
      favoriteRequestAction,
      readingAction,
    ].filter(Boolean),
  )}.`;
}

function signature(input: {
  studentId: string;
  semesterId: string;
  areaId: string;
  engineVersion?: string;
  assessments: NarrativeAssessment[];
}) {
  const payload = input.assessments
    .map(
      (item) =>
        [
          item.indicatorId,
          item.rating,
          item.semanticGroup ?? "",
          item.narrativeLabel ?? "",
          item.observationType ?? "",
          item.narrativeMode ?? "",
          [...(item.recommendationTags ?? [])].sort(),
          item.metadataVersion ?? 0,
        ] as const,
    )
    .sort((left, right) => left[0].localeCompare(right[0]));
  return createHash("sha256")
    .update(
      JSON.stringify([
        input.engineVersion ?? SMART_NARRATIVE_ENGINE_VERSION,
        input.studentId,
        input.semesterId,
        input.areaId,
        payload,
      ]),
    )
    .digest("hex");
}

export function buildNarrativeDraft(input: {
  studentId: string;
  semesterId: string;
  areaId: string;
  engineVersion?: string;
  studentName: string;
  nickname?: string | null;
  areaName: string;
  assessments: NarrativeAssessment[];
}): NarrativeDraft {
  const warnings: string[] = [];
  const omitted = input.assessments.filter(
    (item) => item.observationType === "MEASUREMENT",
  );
  const usable = input.assessments.filter(
    (item) => item.observationType !== "MEASUREMENT",
  );
  const developmental = usable.filter(
    (item) => item.narrativeMode !== "INTEREST",
  );
  const interestByRating = (rating: NarrativeRating) =>
    usable.filter(
      (item) => item.narrativeMode === "INTEREST" && item.rating === rating,
    );
  if (omitted.length)
    warnings.push(
      "Informasi pengukuran pertumbuhan tidak dimasukkan ke dalam narasi otomatis. Berat badan, tinggi badan, dan lingkar kepala dapat dicatat terpisah pada bagian Data Akhir Semester.",
    );
  const missingMetadata = usable.filter(
    (item) => !item.semanticGroup || !item.narrativeLabel,
  );
  if (missingMetadata.length)
    warnings.push(
      "Sebagian indikator belum memiliki metadata narasi; draf menggunakan label indikator sebagai fallback.",
    );
  const name = displayName(input.studentName, input.nickname);
  const byRating = (rating: NarrativeRating) =>
    developmental.filter((item) => item.rating === rating);
  const veryStrong = byRating("BSB");
  const strong = byRating("BSH");
  const emerging = byRating("MB");
  const support = byRating("BB");
  const lines: string[] = [];
  let hasUsedSelainItu = false;
  let hasMentionedMusic = false;
  const addInterestSentence = (rating: NarrativeRating) => {
    const items = interestByRating(rating);
    if (!items.length) return;

    const opening = !hasMentionedMusic
      ? "context"
      : hasUsedSelainItu
        ? "subject-also"
        : "additional";
    if (opening === "additional") hasUsedSelainItu = true;
    hasMentionedMusic = true;
    lines.push(interestSentence(items, rating, name, opening));
  };
  if (veryStrong.length)
    lines.push(
      `Perkembangan Ananda ${name} dalam ${labels(veryStrong)} tampak sangat baik.`,
    );
  addInterestSentence("BSB");
  if (strong.length && veryStrong.length)
    lines.push(
      `${hasUsedSelainItu ? "Kemampuan" : "Selain itu, kemampuan"} Ananda ${name} dalam ${labels(strong)}${hasUsedSelainItu ? " juga" : ""} telah berkembang sesuai harapan.`,
    );
  else if (strong.length)
    lines.push(
      `Perkembangan Ananda ${name} dalam ${labels(strong)} telah berkembang sesuai harapan.`,
    );
  if (strong.length && veryStrong.length && !hasUsedSelainItu)
    hasUsedSelainItu = true;
  addInterestSentence("BSH");
  if (emerging.length) {
    const hasPriorAdditionalTransition = hasUsedSelainItu;
    const transition = lines.length
      ? hasUsedSelainItu
        ? "Dalam "
        : "Selain itu, dalam "
      : "";
    if (transition === "Selain itu, dalam ") hasUsedSelainItu = true;
    lines.push(
      lines.length
        ? `${transition}${contextFor(emerging)}, Ananda ${name}${hasPriorAdditionalTransition ? " juga" : ""} mulai menunjukkan kemampuan ${labels(emerging)}.`
        : `Perkembangan Ananda ${name} dalam ${labels(emerging)} mulai terlihat.`,
    );
  }
  addInterestSentence("MB");
  if (support.length) {
    const followsPreviousTopic = [...veryStrong, ...strong, ...emerging].some(
      (item) => topicFor([item]) === topicFor(support),
    );
    const parallelSupportLabels = pairedSupportLabels(support);
    if (parallelSupportLabels) {
      const opening = followsPreviousTopic
        ? `Adapun Ananda ${name}`
        : lines.length
          ? `Sementara itu, Ananda ${name}`
          : `Perkembangan Ananda ${name}`;
      lines.push(
        `${opening} masih membutuhkan dukungan dan pendampingan, ${parallelSupportLabels}.`,
      );
    } else if (followsPreviousTopic) {
      lines.push(
        `Adapun kemampuan Ananda ${name} dalam ${labels(support)} masih membutuhkan dukungan dan pendampingan ${languageFor(support).support}.`,
      );
    } else if (lines.length && support[0]?.semanticGroup === "motorik-halus") {
      lines.push(
        `Sementara itu, Ananda ${name} masih membutuhkan dukungan dalam ${labels(support)}.`,
      );
    } else if (!lines.length) {
      lines.push(
        `Perkembangan Ananda ${name} dalam ${labels(support)} masih membutuhkan dukungan dan pendampingan ${languageFor(support).support}.`,
      );
    } else {
      lines.push(
        `Sementara itu, Ananda ${name} masih membutuhkan dukungan dan pendampingan ${languageFor(support).support} untuk ${labels(support)}.`,
      );
    }
    const recommendations = support
      .flatMap((item) => item.recommendationTags ?? [])
      .filter((tag, index, all) => all.indexOf(tag) === index)
      .slice(0, 2)
      .map((tag, index) => {
        const activity = recommendationCopy[tag];
        if (!activity) return null;
        const relatedItems = support.filter((item) =>
          item.recommendationTags?.includes(tag),
        );
        return {
          content: languageFor(relatedItems).recommendation(
            lowerFirst(activity),
            name,
          ),
          transition:
            index === 0
              ? "Untuk mendukung kemampuan tersebut, "
              : "Sebagai pilihan lain, ",
        };
      })
      .filter(
        (
          recommendation,
        ): recommendation is { content: string; transition: string } =>
          recommendation !== null,
      );
    for (const recommendation of recommendations)
      lines.push(`${recommendation.transition}${recommendation.content}.`);
  }
  addInterestSentence("BB");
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
      "Tidak ada indikator keterampilan yang dapat dinarasikan pada area ini.",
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
    coveredIndicatorIds: usable.map((item) => item.indicatorId),
    omittedIndicatorIds: omitted.map((item) => item.indicatorId),
    validationWarnings: warnings,
  };
}
