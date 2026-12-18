"use client";

import { useState } from "react";
import type { ReportDocumentData } from "../../../../../backend/src/reports/report-document";
import { ReportDocumentContent } from "./report-document-content";

export function SchoolReportDocument({
	report,
	logoUrl,
	photoUrl,
}: {
	report: ReportDocumentData;
	logoUrl?: string;
	photoUrl?: string;
}) {
	const [date, setDate] = useState("");

	return (
		<>
			<div className="mx-auto mb-4 max-w-5xl rounded-xl border border-[#e5e7dc] bg-white p-4 print:hidden">
				<label
					htmlFor="report-endorsement-date"
					className="block text-sm font-semibold text-[#17251b]"
				>
					Tanggal pengesahan
				</label>
				<input
					id="report-endorsement-date"
					type="date"
					value={date}
					onChange={(event) => setDate(event.target.value)}
					className="mt-2 rounded-lg border border-[#cbd4ca] px-3 py-2 text-sm"
					aria-describedby="report-date-help"
				/>
				<p id="report-date-help" className="mt-2 text-sm text-[#526156]">
					Pilih tanggal yang akan tercantum pada raport. Jika dikosongkan, tanggal mengikuti hari
					cetak.
				</p>
			</div>
			<ReportDocumentContent
				report={report}
				logoUrl={logoUrl}
				photoUrl={photoUrl}
				customDate={date}
			/>
		</>
	);
}
