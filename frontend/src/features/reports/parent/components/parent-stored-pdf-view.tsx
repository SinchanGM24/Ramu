"use client";

import { useEffect, useRef, useState } from "react";
import { API_URL } from "@/lib/api";
import { ParentReportContent } from "./parent-report-content";
import { ParentReportToolbar } from "./parent-report-toolbar";
import type { ParentReport } from "../types";

export function ParentStoredPdfView({
	path,
	report,
	error,
}: {
	path: string;
	report: ParentReport;
	error: string;
}) {
	const [pdfUrl, setPdfUrl] = useState<string>();
	const [pdfError, setPdfError] = useState(false);
	const [attempt, setAttempt] = useState(0);
	const frame = useRef<HTMLIFrameElement>(null);
	useEffect(() => {
		const controller = new AbortController();
		let createdUrl: string | undefined;
		setPdfUrl(undefined);
		setPdfError(false);
		void fetch(`${API_URL}/api${path}`, { credentials: "include", signal: controller.signal })
			.then((response) => {
				if (!response.ok) throw new Error();
				return response.blob();
			})
			.then((blob) => {
				if (!controller.signal.aborted) {
					createdUrl = URL.createObjectURL(blob);
					setPdfUrl(createdUrl);
				}
			})
			.catch(() => {
				if (!controller.signal.aborted) setPdfError(true);
			});
		return () => {
			controller.abort();
			if (createdUrl) URL.revokeObjectURL(createdUrl);
		};
	}, [path, attempt]);
	function download() {
		if (!pdfUrl) return;
		const link = document.createElement("a");
		link.href = pdfUrl;
		link.download = "raport-anak.pdf";
		link.click();
	}
	function print() {
		if (!pdfUrl) return;
		try {
			const target = frame.current?.contentWindow;
			if (!target) throw new Error();
			target.focus();
			target.print();
		} catch {
			window.open(pdfUrl, "_blank", "noopener,noreferrer");
		}
	}
	return (
		<main className="min-h-screen bg-[#f8f5ed]">
			<ParentReportToolbar
				studentName={report.student?.name}
				onDownload={download}
				onPrint={print}
				disabled={!pdfUrl}
			/>
			<div className="mx-auto max-w-5xl p-4 sm:p-6">
				{error ? (
					<p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
						{error}
					</p>
				) : null}
				{pdfError ? (
					<div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
						<p>
							PDF raport belum dapat dimuat. Periksa koneksi atau masuk kembali, lalu coba lagi.
						</p>
						<button
							type="button"
							onClick={() => setAttempt((value) => value + 1)}
							className="mt-3 font-semibold underline"
						>
							Coba lagi
						</button>
					</div>
				) : !pdfUrl ? (
					<p role="status" className="p-4 text-sm text-slate-600">
						Memuat raport...
					</p>
				) : (
					<>
						<iframe
							ref={frame}
							title="Pratinjau PDF raport"
							src={pdfUrl}
							className="h-[75vh] min-h-[32rem] w-full rounded-xl border border-[#dfe4da] bg-white"
						/>
						<p className="mt-3 text-sm text-[#526156]">
							Jika pratinjau tidak muncul,{" "}
							<a
								href={pdfUrl}
								target="_blank"
								rel="noreferrer"
								className="font-semibold text-brand-700 underline"
							>
								buka PDF di tab baru
							</a>{" "}
							atau unduh raport.
						</p>
					</>
				)}
				<details className="mt-4 rounded-xl bg-white p-4">
					<summary className="cursor-pointer text-sm font-semibold text-brand-700">
						Lihat isi raport sebagai teks
					</summary>
					<ParentReportContent report={report} error="" onDownload={download} showToolbar={false} />
				</details>
			</div>
		</main>
	);
}
