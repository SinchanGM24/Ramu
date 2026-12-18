/** Shared, self-contained report document used by the guardian view and PDF renderer. */
export type ReportDocumentData = {
  school?: { name?: string | null; address?: string | null; time_zone?: string | null; group_terminology?: "KELAS" | "KELOMPOK" };
  student?: { name?: string | null; nickname?: string | null; student_number?: string | null; class_name?: string | null; age_min?: number | null; age_max?: number | null; birth_date?: string | null; birth_place?: string | null; gender?: string | null; religion?: string | null; child_order?: number | null; address?: string | null; parent_identity?: Record<string, string | undefined> };
  semester?: { name?: string | null; academic_year_name?: string | null };
  assessments?: { area_name?: string; sub_area_name?: string; description?: string; code?: string | null }[];
  narratives?: { name?: string; content?: string | null }[];
  guardians?: { name?: string | null; relationship?: string | null; phone?: string | null; occupation?: string | null }[];
  growth?: { weight_kg?: number | string | null; height_cm?: number | string | null; head_circumference_cm?: number | string | null } | null;
  attendance?: { sick_days?: number | null; permission_days?: number | null; unexcused_days?: number | null } | null;
  extracurricular?: { activity_name?: string; grade?: string }[];
  portfolio?: { original_filename?: string; caption?: string | null }[];
  teachers?: { name?: string; phone?: string | null }[];
};

export const REPORT_DOCUMENT_CSS = `
.report-document{box-sizing:border-box;max-width:1024px;margin:auto;padding:24px;font-family:Arial,sans-serif;color:#17251b;font-size:14px;line-height:1.45}
.report-document *{box-sizing:border-box}.report-document h1,.report-document h2,.report-document p,.report-document dl,.report-document dd{margin:0}
.report-document section{margin-bottom:20px}.report-document .hero{background:#2c704d;color:white;border-radius:28px;padding:32px}.report-document .hero h1{font-size:24px;margin:8px 0}.report-document .hero p+p{margin-top:8px}
.report-document .hero-logo{float:right;max-width:80px;max-height:80px;object-fit:contain;margin-left:16px}.report-document .card{background:#fffdf8;border:1px solid #e5e7dc;border-radius:16px;padding:20px}.report-document h2{font-size:15px;font-weight:700}.report-document .identity{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}.report-document .parent-start{grid-column:1}.report-document dt{color:#526156}.report-document dd{font-weight:600;margin-top:4px;overflow-wrap:anywhere}
.report-document .student-photo-frame{float:right;width:30mm;height:40mm;margin:0 0 12px 16px;background:#fff;overflow:hidden}.report-document .student-photo-frame:empty{border:1px solid #000}.report-document .student-photo-frame img{display:block;width:100%;height:100%;object-fit:cover}.report-document .legend{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;border:1px solid #94a3b8;margin-top:16px;padding:12px;font-size:12px}.report-document .area-title{text-transform:uppercase}
.report-document table{width:100%;table-layout:fixed;border-collapse:collapse;margin-top:16px;font-size:12px}.report-document th,.report-document td{border:1px solid #94a3b8;padding:8px;vertical-align:top;overflow-wrap:anywhere}.report-document thead{background:#e2e8f0}.report-document th{text-align:center}.report-document th.aspect{text-align:left}.report-document .number{width:36px;text-align:center}.report-document .scale{width:44px;text-align:center}.report-document .subarea-heading{text-align:left;background:#f4f6f0;font-weight:600;break-after:avoid}.report-document .narrative{background:#f4f6f0;border-radius:12px;margin-top:16px;padding:16px}.report-document .narrative p{margin-top:8px;white-space:pre-wrap;overflow-wrap:anywhere}
.report-document .semester-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:12px 0 20px}.report-document .semester-grid section{margin:0}.report-document .summary-row{display:flex;justify-content:space-between;gap:16px;margin-top:8px;color:#526156}.report-document .summary-row b{text-align:right;overflow-wrap:anywhere}
.report-document .endorsement{break-inside:avoid;margin-top:32px;color:#000}.report-document .endorsement-date{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;margin-bottom:24px}.report-document .endorsement-date-text{grid-column:2;justify-self:center;width:150px;display:flex;justify-content:flex-end;white-space:nowrap}.report-document .signatures{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;text-align:center}.report-document .signature-space{height:80px}.report-document .signature-name{display:inline-block;min-width:150px;border-bottom:1px solid #000}
@media(max-width:640px){.report-document{padding:16px}.report-document .hero{padding:24px}.report-document .identity,.report-document .semester-grid{grid-template-columns:1fr}.report-document .legend{grid-template-columns:repeat(2,minmax(0,1fr))}.report-document th,.report-document td{padding:4px;font-size:11px}.report-document .number{width:25px}.report-document .scale{width:34px}}
@media print{@page{size:A4;margin:14mm}.report-document{max-width:none;padding:0;font-size:11px}.report-document .hero{background:white;color:#000;border:1px solid #777;border-radius:0;padding:20px}.report-document .card{box-shadow:none;break-inside:auto}.report-document .legend,.report-document tr,.report-document .summary-card{break-inside:avoid}.report-document .assessment-area-first{break-before:page}.report-document .area-title{break-after:avoid}.report-document thead{display:table-header-group}.report-document .identity,.report-document .semester-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.report-document .legend{grid-template-columns:repeat(4,minmax(0,1fr))}.report-document th,.report-document td{font-size:10px}.report-document .narrative{break-inside:auto;padding:12px}.report-document .narrative b{display:block;break-after:avoid}.report-document .narrative p{orphans:2;widows:2}}
`;

function escape(value: unknown): string {
  return String(value ?? "-").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}
const val = (value: unknown) => value === null || value === undefined || value === "" ? "-" : String(value);
const scales = [["BB", "Belum Berkembang"], ["MB", "Mulai Berkembang"], ["BSH", "Berkembang Sesuai Harapan"], ["BSB", "Berkembang Sangat Baik"]];
function summary(title: string, rows: [string, string][]) {
  return `<section class="card summary-card"><h2>${escape(title)}</h2>${rows.map(([name, value]) => `<p class="summary-row"><span>${escape(name)}</span><b>${escape(value)}</b></p>`).join("")}</section>`;
}

function assessmentRows(items: NonNullable<ReportDocumentData["assessments"]>): string {
  let previousSubarea: string | undefined;
  return items.map((item, index) => {
    const subarea = item.sub_area_name?.trim() || "";
    const startsGroup = index === 0 || subarea !== previousSubarea;
    previousSubarea = subarea;
    const groupStart = startsGroup ? `${index ? "</tbody>" : ""}<tbody>${subarea ? `<tr><th class="subarea-heading" scope="rowgroup" colspan="6">${escape(subarea)}</th></tr>` : ""}` : "";
    return `${groupStart}<tr><td class="number">${index + 1}</td><td>${escape(item.description || "-")}</td>${scales.map(([code]) => `<td class="scale">${item.code === code ? "✓" : ""}</td>`).join("")}</tr>`;
  }).join("") + (items.length ? "</tbody>" : "");
}

function schoolPlace(address?: string | null): string {
  const parts = (address ?? "").split(",").map(part => part.trim()).filter(Boolean);
  const districtIndex = parts.findIndex(part => /^(?:kec(?:amatan)?\.?\s+)/i.test(part));
  if (districtIndex < 1) return "";
  const village = parts[districtIndex - 1].replace(/^(?:desa|kel(?:urahan)?\.?)\s+/i, "").trim();
  const district = parts[districtIndex].replace(/^kec(?:amatan)?\.?\s+/i, "").trim();
  if (!village || !district) return "";
  return village.toLocaleLowerCase("id-ID") === district.toLocaleLowerCase("id-ID") ? village : `${village} ${district}`;
}

export function renderReportDocument(report: ReportDocumentData, logoSrc?: string, photoSrc?: string, endorsementDate?: string, options?: { showEndorsement?: boolean }): string {
  const student = report.student ?? {};
  const groupLabel = report.school?.group_terminology === "KELAS" ? "Kelas" : "Kelompok";
  let birthDate = "-";
  if (student.birth_date && !Number.isNaN(new Date(student.birth_date).getTime())) birthDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" }).format(new Date(student.birth_date));
  const hasAgeRange = student.age_min != null && student.age_max != null;
  const groupValue = hasAgeRange ? `${val(student.class_name)} / ${student.age_min}–${student.age_max} tahun` : val(student.class_name);
  const parentFields = [["Nama orang tua/wali", "parentName"], ["Pekerjaan ayah", "fatherOccupation"], ["Pekerjaan ibu", "motherOccupation"], ["Alamat rumah", "streetAddress"], ["Telepon orang tua/wali", "phone"], ["Desa/kelurahan", "village"], ["Kecamatan", "district"], ["Kabupaten/kota", "city"], ["Provinsi", "province"]];
  const savedParentIdentity = student.parent_identity;
  const legacyName = [savedParentIdentity?.fatherName, savedParentIdentity?.motherName, savedParentIdentity?.guardianName].filter(name => name?.trim()).join(", ");
  const displayParentIdentity: Record<string, string | undefined> | undefined = savedParentIdentity && { ...savedParentIdentity, parentName: savedParentIdentity.parentName ?? legacyName };
  const parentIdentity: [string, string][] = student.parent_identity !== undefined
    ? parentFields.filter(([, key]) => displayParentIdentity?.[key]?.trim()).map(([label, key]) => [label, displayParentIdentity![key]!.trim()])
    : (report.guardians ?? []).filter(g => g.name?.trim()).map((g): [string, string] => [`Nama orang tua/wali${g.relationship?.trim() ? ` (${g.relationship.trim()})` : ""}`, [g.name!.trim(), g.occupation, g.phone].filter(Boolean).join(", ")]);
  const identity: [string, string][] = [["Nama anak didik", val(student.name)], ["Nama panggilan", val(student.nickname)], ["Nomor induk", val(student.student_number)], [hasAgeRange ? `${groupLabel}/Usia` : groupLabel, groupValue], ["Jenis kelamin", student.gender === "MALE" ? "Laki-laki" : student.gender === "FEMALE" ? "Perempuan" : "-"], ["Tempat, tanggal lahir", student.birth_place ? `${student.birth_place}, ${birthDate}` : birthDate], ["Agama", val(student.religion)], ["Anak ke", val(student.child_order)], ["Alamat", val(student.address)]];
  const groups = new Map<string, NonNullable<ReportDocumentData["assessments"]>>();
  for (const item of report.assessments ?? []) { const name = item.area_name || "Perkembangan Anak Didik"; groups.set(name, [...(groups.get(name) ?? []), item]); }
  const narratives = new Map((report.narratives ?? []).map(item => [item.name, item.content?.trim()]));
  const areas = [...groups].map(([name, items], index) => `<section class="card assessment-area${index === 0 ? " assessment-area-first" : ""}"><h2 class="area-title">${["I", "II", "III", "IV", "V", "VI"][index] ?? index + 1}. ${escape(name)}</h2><table><colgroup><col class="number"><col>${scales.map(() => '<col class="scale">').join("")}</colgroup><thead><tr><th class="number" rowspan="2" scope="col">No</th><th class="aspect" rowspan="2" scope="col">Aspek perkembangan</th><th colspan="4" scope="colgroup">Hasil penilaian</th></tr><tr>${scales.map(([code]) => `<th class="scale" scope="col">${code}</th>`).join("")}</tr></thead>${assessmentRows(items)}</table><div class="narrative"><b>Narasi perkembangan</b><p>${escape(narratives.get(name) || "-")}</p></div></section>`).join("");
  const measure = (value: number | string | null | undefined, unit: string) => value == null ? "-" : `${value} ${unit}`;
  const growth = summary("Pertumbuhan", [["Berat badan", measure(report.growth?.weight_kg, "kg")], ["Tinggi badan", measure(report.growth?.height_cm, "cm")], ["Lingkar kepala", measure(report.growth?.head_circumference_cm, "cm")]]);
  const attendance = summary("Kehadiran", [["Sakit", `${val(report.attendance?.sick_days)} hari`], ["Izin", `${val(report.attendance?.permission_days)} hari`], ["Tanpa keterangan", `${val(report.attendance?.unexcused_days)} hari`]]);
  const extra = report.extracurricular ? summary("Ekstrakurikuler", report.extracurricular.length ? report.extracurricular.map(item => [val(item.activity_name), val(item.grade)]) : [["Tidak ada kegiatan tercatat.", ""]]) : "";
  const portfolio = report.portfolio?.length ? summary("Portofolio Perkembangan", report.portfolio.map(item => [item.original_filename || "Foto kegiatan", item.caption || ""])) : "";
  const namedTeachers = (report.teachers ?? []).filter(item => item.name?.trim());
  const teachers = namedTeachers.length ? summary("Guru yang Bertanggung Jawab", namedTeachers.map(item => [item.name!.trim(), item.phone || ""])) : "";
  const photoFrame = `<div class="student-photo-frame"${photoSrc ? "" : ' role="img" aria-label="Tempat foto murid ukuran 3 kali 4 sentimeter"'}>${photoSrc ? `<img src="${escape(photoSrc)}" alt="Foto murid">` : ""}</div>`;
  const place = schoolPlace(report.school?.address);
  const endorsement = options?.showEndorsement === false ? "" : `<section class="endorsement"><p class="endorsement-date"><span class="endorsement-date-text"><span>${escape(place || "................................")}, <span data-endorsement-date>${escape(endorsementDate || ".......... ........................ ........")}</span></span></span></p><div class="signatures"><div><p>Kepala PAUD</p><div class="signature-space"></div><span class="signature-name">&nbsp;</span></div><div><p>Guru kelas</p><div class="signature-space"></div><span class="signature-name">&nbsp;</span></div></div></section>`;
  return `<article class="report-document"><section class="hero">${logoSrc ? `<img class="hero-logo" src="${escape(logoSrc)}" alt="Logo sekolah">` : ""}<p>Laporan Perkembangan Anak Didik</p><h1>${escape(val(student.name))}</h1><p>${escape(val(student.class_name))} · ${escape(val(report.semester?.name))} · ${escape(val(report.semester?.academic_year_name))}</p>${report.school?.name ? `<p>${escape(report.school.name)}</p>` : ""}</section><section class="card">${photoFrame}<h2>Keterangan Anak Didik</h2><dl class="identity">${identity.map(([name, value]) => `<div><dt>${escape(name)}</dt><dd>${escape(value)}</dd></div>`).join("")}${parentIdentity.map(([name, value], index) => `<div${index === 0 ? ' class="parent-start"' : ""}><dt>${escape(name)}</dt><dd>${escape(value)}</dd></div>`).join("")}</dl></section><section class="card"><h2>Keterangan skala penilaian</h2><div class="legend">${scales.map(([code, label]) => `<span><b>${code}</b> — ${label}</span>`).join("")}</div></section>${areas}<h2>Data Akhir Semester</h2><div class="semester-grid">${growth}${attendance}</div>${extra}${portfolio}${teachers}${endorsement}</article>`;
}
