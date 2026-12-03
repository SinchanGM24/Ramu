import { describe, expect, it } from "vitest";
import { renderReportDocument } from "../src/reports/report-document";

describe("shared report document", () => {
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

  it("escapes all report content before inserting it into HTML", () => {
    const html = renderReportDocument({ student: { name: '<img src=x onerror="alert(1)">' }, narratives: [{ name: "Bahasa", content: "<script>alert(1)</script>" }], assessments: [{ area_name: "Bahasa", description: "<b>Uji</b>" }] });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;b&gt;Uji&lt;/b&gt;");
  });
});
