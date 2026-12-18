"use client";

import { useEffect, useRef } from "react";
import {
	REPORT_DOCUMENT_CSS,
	renderReportDocument,
	type ReportDocumentData,
} from "../../../../../backend/src/reports/report-document";

export function ReportDocumentContent({
	report,
	logoUrl,
	photoUrl,
}: {
	report: ReportDocumentData;
	logoUrl?: string;
	photoUrl?: string;
}) {
	const container = useRef<HTMLDivElement>(null);
	const html = renderReportDocument(report, logoUrl, photoUrl);

	useEffect(() => {
		const updateDate = () => {
			const date = container.current?.querySelector("[data-endorsement-date]");
			if (date) {
				date.textContent = new Intl.DateTimeFormat("id-ID", {
					dateStyle: "long",
					timeZone: report.school?.time_zone || undefined,
				}).format(new Date());
			}
		};
		updateDate();
		window.addEventListener("beforeprint", updateDate);
		return () => window.removeEventListener("beforeprint", updateDate);
	}, [html, report.school?.time_zone]);

	return (
		<>
			<style>{REPORT_DOCUMENT_CSS}</style>
			<div ref={container} dangerouslySetInnerHTML={{ __html: html }} />
		</>
	);
}
