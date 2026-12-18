import { ReportDocumentContent } from "../../presentation/report-document-content";
import { ParentReportToolbar } from "./parent-report-toolbar";
import type { ParentReport } from "../types";

export function ParentReportContent({
	error,
	report,
	showToolbar = true,
	logoUrl,
	photoUrl,
}: {
	error: string;
	report: ParentReport;
	showToolbar?: boolean;
	logoUrl?: string;
	photoUrl?: string;
}) {
	return (
		<main className="min-h-screen bg-[#f8f5ed] print:bg-white">
			{showToolbar ? <ParentReportToolbar studentName={report.student?.name} /> : null}
			{error ? (
				<p
					role="alert"
					className="mx-auto max-w-5xl rounded-xl bg-red-50 p-3 text-sm text-red-700 print:hidden"
				>
					{error}
				</p>
			) : null}
			<ReportDocumentContent
				report={report}
				logoUrl={logoUrl}
				photoUrl={photoUrl}
				showEndorsement={false}
			/>
		</main>
	);
}
