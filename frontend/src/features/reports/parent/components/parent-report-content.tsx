import {
	REPORT_DOCUMENT_CSS,
	renderReportDocument,
} from "../../../../../../backend/src/reports/report-document";
import { ParentReportToolbar } from "./parent-report-toolbar";
import type { ParentReport } from "../types";

export function ParentReportContent({
	error,
	report,
	onDownload,
	showToolbar = true,
	logoUrl,
	photoUrl,
}: {
	error: string;
	report: ParentReport;
	onDownload: () => void;
	showToolbar?: boolean;
	logoUrl?: string;
	photoUrl?: string;
}) {
	return (
		<main className="min-h-screen bg-[#f8f5ed] print:bg-white">
			{showToolbar ? (
				<ParentReportToolbar studentName={report.student?.name} onDownload={onDownload} />
			) : null}
			{error ? (
				<p
					role="alert"
					className="mx-auto max-w-5xl rounded-xl bg-red-50 p-3 text-sm text-red-700 print:hidden"
				>
					{error}
				</p>
			) : null}
			<style>{REPORT_DOCUMENT_CSS}</style>
			<div dangerouslySetInnerHTML={{ __html: renderReportDocument(report, logoUrl, photoUrl) }} />
		</main>
	);
}
