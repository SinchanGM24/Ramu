import { describe, expect, it } from "vitest";
import { getReportReturnTarget, publishedReportHref, reportPreviewHref } from "../../frontend/src/features/reports/utils/report-navigation";

describe("published report navigation", () => {
  it("opens the published view from student history and response lists", () => {
    expect(publishedReportHref("report-1", "student", "student-1")).toBe("/app/reports/report-1/published?from=student&studentId=student-1");
    expect(publishedReportHref("report-1", "responses")).toBe("/app/reports/report-1/published?from=responses");
    expect(getReportReturnTarget({ from: "student", studentId: "student-1", reportId: "report-1" })).toEqual({ href: "/app/academic/students/student-1", label: "Kembali ke profil murid" });
    expect(getReportReturnTarget({ from: "responses", reportId: "report-1" })).toEqual({ href: "/app/reports/responses", label: "Kembali ke tanggapan wali" });
    expect(reportPreviewHref("report-1", "editor")).toBe("/app/reports/report-1/preview?from=editor");
  });
});
