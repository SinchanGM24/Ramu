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
	showEndorsement = true,
	customDate,
}: {
	report: ReportDocumentData;
	logoUrl?: string;
	photoUrl?: string;
	showEndorsement?: boolean;
	customDate?: string;
}) {
	const container = useRef<HTMLDivElement>(null);
	const html = renderReportDocument(report, logoUrl, photoUrl, undefined, { showEndorsement });

	useEffect(() => {
		const updateDate = () => {
			const date = container.current?.querySelector("[data-endorsement-date]");
			if (date) {
				date.textContent = new Intl.DateTimeFormat("id-ID", {
					dateStyle: "long",
					timeZone: customDate ? "UTC" : report.school?.time_zone || undefined,
				}).format(customDate ? new Date(`${customDate}T00:00:00Z`) : new Date());
			}
		};
		updateDate();
		window.addEventListener("beforeprint", updateDate);
		return () => window.removeEventListener("beforeprint", updateDate);
	}, [customDate, html, report.school?.time_zone]);

	return (
		<>
			<style>{REPORT_DOCUMENT_CSS}</style>
			<div ref={container} dangerouslySetInnerHTML={{ __html: html }} />
		</>
	);
}
