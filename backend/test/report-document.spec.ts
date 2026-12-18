import { describe, expect, it } from "vitest";
import { renderReportDocument } from "../src/reports/report-document";

describe("shared report document", () => {
  it("always renders a single photo frame and only includes an image when supplied", () => {
    const empty = renderReportDocument({});
    expect(empty.match(/class="student-photo-frame"/g)).toHaveLength(1);
    expect(empty).toContain('aria-label="Tempat foto murid ukuran 3 kali 4 sentimeter"');
    expect(empty).not.toContain('alt="Foto murid"');
    const html = renderReportDocument({ student: { name: "Murid Uji" } }, undefined, "data:image/jpeg;base64,dGVzdA==");
    expect(html.match(/class="student-photo-frame"/g)).toHaveLength(1);
    expect(html).toContain('src="data:image/jpeg;base64,dGVzdA==" alt="Foto murid"');
    expect(renderReportDocument({}, undefined, 'x" onerror="alert(1)')).not.toContain('onerror="alert(1)"');
  });
  it("shows the optional group age range saved in the report snapshot", () => {
    const html = renderReportDocument({ student: { class_name: "Kelas Mawar", age_min: 4, age_max: 5 } });
    expect(html).toContain("<dt>Kelompok/Usia</dt><dd>Kelas Mawar / 4–5 tahun</dd>");
    expect(html).not.toContain("Rentang usia");
    expect(renderReportDocument({ school: { group_terminology: "KELAS" }, student: { class_name: "Mawar", age_min: 4, age_max: 5 } })).toContain("<dt>Kelas/Usia</dt><dd>Mawar / 4–5 tahun</dd>");
    expect(renderReportDocument({ student: { class_name: "Mawar" } })).toContain("<dt>Kelompok</dt><dd>Mawar</dd>");
  });
  it("provides handwritten signature spaces even when teacher names are unavailable", () => {
    for (const teachers of [undefined, [], [{ name: "  " }], [{ phone: "08123456789" }]]) {
      const html = renderReportDocument({ teachers });
      expect(html).not.toContain("Guru yang Bertanggung Jawab");
      expect(html).not.toContain("Tanda tangan");
      expect(html).toContain("Kepala PAUD");
      expect(html).toContain("Guru kelas");
    }
    const html = renderReportDocument({ teachers: [{ name: "  Ibu Sari  " }, { name: " " }] });
    expect(html).toContain("Guru yang Bertanggung Jawab");
    expect(html).toContain("Ibu Sari");
    expect(html).not.toContain("Tanda tangan");
  });
  it("extracts the village and district for the endorsement without inventing missing data", () => {
    const address = "Gg. Al Amin Bagek Polak Labuapi, Bagik Polak, Kec. Labuapi, Kabupaten Lombok Barat, Nusa Tenggara Bar. 83361";
    expect(renderReportDocument({ school: { address } })).toContain("Bagik Polak Labuapi, <span data-endorsement-date>..........");
    expect(renderReportDocument({ school: { address: "Jalan Melati" } })).toContain("................................, <span data-endorsement-date>..........");
    expect(renderReportDocument({ school: { address: "Desa Suka, Kecamatan Suka" } })).toContain("Suka, <span data-endorsement-date>..........");
  });
  it("renders a supplied Indonesian endorsement date", () => {
    expect(renderReportDocument({}, undefined, undefined, "18 Desember 2026")).toContain("<span data-endorsement-date>18 Desember 2026</span>");
  });
  it("omits the wet signature and endorsement date from the digital guardian document", () => {
    const html = renderReportDocument({ student: { name: "Murid Uji" } }, undefined, undefined, "18 Desember 2026", { showEndorsement: false });
    expect(html).toContain("Murid Uji");
    expect(html).not.toContain('class="endorsement"');
    expect(html).not.toContain("18 Desember 2026");
    expect(html).not.toContain("Kepala PAUD");
    expect(html).not.toContain("Guru kelas");
  });
  it("shows portfolio only when the report contains included items", () => {
    expect(renderReportDocument({ portfolio: [] })).not.toContain("Portofolio Perkembangan");
    expect(renderReportDocument({})).not.toContain("Portofolio Perkembangan");
    const html = renderReportDocument({ portfolio: [{ original_filename: "karya.jpg", caption: "Karya murid" }] });
    expect(html).toContain("Portofolio Perkembangan");
    expect(html).toContain("karya.jpg");
    expect(html).toContain("Karya murid");
  });
  it("renders the same ordered assessment, narrative and semester data for view and PDF", () => {
    const html = renderReportDocument({
      student: { name: "Murid Uji" },
      assessments: [{ area_name: "Bahasa", sub_area_name: "Menyimak", description: "Mengikuti cerita", code: "BSH" }],
      narratives: [{ name: "Bahasa", content: "Ananda berkembang." }],
      extracurricular: [{ activity_name: "Menari", grade: "A" }],
      growth: { head_circumference_cm: 50 },
      attendance: { sick_days: 0, permission_days: 1, unexcused_days: 0 },
    });
    expect(html).toContain("Murid Uji");
    expect(html).toContain("Mengikuti cerita");
    expect(html).toContain('<td class="scale">✓</td>');
    expect(html.indexOf("Ananda berkembang.")).toBeGreaterThan(html.indexOf("Mengikuti cerita"));
    expect(html).toContain("Menari");
    expect(html).toContain("50 cm");
  });

  it("groups consecutive indicators by subarea while preserving their order and scores", () => {
    const html = renderReportDocument({ assessments: [
      { area_name: "Fisik Motorik", sub_area_name: "Motorik Kasar", description: "Berjalan", code: "BB" },
      { area_name: "Fisik Motorik", sub_area_name: "Motorik Kasar", description: "Berlari", code: "BSH" },
      { area_name: "Fisik Motorik", sub_area_name: "Motorik Halus", description: "Menggambar", code: "BSB" },
      { area_name: "Fisik Motorik", description: "Indikator tanpa subarea", code: "MB" },
    ] });
    expect(html.match(/scope="rowgroup"[^>]*>Motorik Kasar/g)).toHaveLength(1);
    expect(html.match(/scope="rowgroup"[^>]*>Motorik Halus/g)).toHaveLength(1);
    expect(html).toContain('colspan="4" scope="colgroup">Hasil penilaian');
    expect(html.indexOf("Berjalan")).toBeLessThan(html.indexOf("Berlari"));
    expect(html.indexOf("Berlari")).toBeLessThan(html.indexOf("Motorik Halus"));
    expect(html.indexOf("Motorik Halus")).toBeLessThan(html.indexOf("Menggambar"));
    expect(html.match(/<td class="scale">✓<\/td>/g)).toHaveLength(4);
    expect(html).not.toContain("<small>");
    expect(html).not.toContain('scope="rowgroup" colspan="6">Indikator');
  });

  it("escapes all report content before inserting it into HTML", () => {
    const html = renderReportDocument({ student: { name: '<img src=x onerror="alert(1)">' }, narratives: [{ name: "Bahasa", content: "<script>alert(1)</script>" }], assessments: [{ area_name: "Bahasa", description: "<b>Uji</b>" }] });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;b&gt;Uji&lt;/b&gt;");
  });
  it("removes outer blank lines while preserving paragraphs in narratives", () => {
    const html = renderReportDocument({ assessments: [{ area_name: "Bahasa" }], narratives: [{ name: "Bahasa", content: "\n  Paragraf pertama.\n\nParagraf kedua.\n\n" }] });
    expect(html).toContain("<p>Paragraf pertama.\n\nParagraf kedua.</p>");
  });
  it("shows each recorded guardian name in the shared view and PDF document", () => {
    const html = renderReportDocument({ guardians: [{ name: "Ibu Sari", relationship: "Ibu" }, { name: "Pak Budi", relationship: "Ayah" }, { name: " " }] });
    expect(html).toContain("Nama orang tua/wali (Ibu)");
    expect(html).toContain("Ibu Sari");
    expect(html).toContain("Nama orang tua/wali (Ayah)");
    expect(html).toContain("Pak Budi");
    expect(html.match(/Nama orang tua\/wali/g)).toHaveLength(2);
  });
  it("uses the student parent identity instead of delivery contacts in new snapshots", () => {
    const html = renderReportDocument({ student: { parent_identity: { parentName: "Budi dan Sari", fatherOccupation: "Guru", streetAddress: "Jalan Melati", village: "Suka", district: "Barat", city: "Bandung", province: "Jawa Barat", phone: "08123456789" } }, guardians: [{ name: "Kontak pengiriman" }] });
    for (const value of ["Budi", "Guru", "Sari", "Jalan Melati", "Suka", "Bandung", "Jawa Barat", "08123456789"]) expect(html).toContain(value);
    expect(html).not.toContain("Kontak pengiriman");
    expect(html).toContain("Nama orang tua/wali");
    expect(html).toContain('<div class="parent-start"><dt>Nama orang tua/wali</dt>');
    expect(renderReportDocument({ student: { parent_identity: { fatherName: "Budi", motherName: "Sari" } } })).toContain("Budi, Sari");
    expect(renderReportDocument({ student: { parent_identity: {} }, guardians: [{ name: "Kontak pengiriman" }] })).not.toContain("Kontak pengiriman");
  });
});
