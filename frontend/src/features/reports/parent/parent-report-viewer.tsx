"use client";

import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { api, ApiError, API_URL } from "@/lib/api";
import { notifyActionError } from "@/lib/action-notifications";
import { ParentAccessForm } from "./components/parent-access-form";
import { ParentReportContent } from "./components/parent-report-content";
import { downloadReportPdf } from "./utils/download-report-pdf";
import type { ParentReport } from "./types";

export function ParentReportViewer({ token }: { token: string }) {
	const [pin, setPin] = useState("");
	const [report, setReport] = useState<ParentReport>();
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(false);
	const demo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

	async function load() {
		const result = await api<{ report: ParentReport }>("/parent/report");
		setReport(result.report);
	}

	useEffect(() => {
		if (!demo) void load().catch(() => undefined);
	}, [demo]);

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setLoading(true);
		setError("");
		try {
			await api("/parent/verify", { method: "POST", body: JSON.stringify({ token, pin }) });
			await load();
		} catch (cause) {
			setError(
				cause instanceof ApiError && (cause.status === 400 || cause.status === 401)
					? "PIN atau tautan tidak valid."
					: "Akses raport belum dapat diperiksa. Periksa koneksi lalu coba lagi.",
			);
		} finally {
			setLoading(false);
		}
	}

	if (!report)
		return (
			<ParentAccessForm
				demo={demo}
				error={error}
				loading={loading}
				pin={pin}
				onPinChange={setPin}
				onSubmit={submit}
			/>
		);
	return (
		<ParentReportContent
			report={report}
			error={error}
			photoUrl={
				!demo && report.student?.photo_storage_key
					? `${API_URL}/api/parent/report-photo`
					: undefined
			}
			logoUrl={
				!demo && report.school?.logo_storage_key ? `${API_URL}/api/parent/report-logo` : undefined
			}
			onDownload={() => {
				if (demo) return window.print();
				void downloadReportPdf("/parent/report-pdf").catch(() => {
					setError("PDF raport belum dapat diunduh. Silakan coba lagi.");
					notifyActionError("PDF raport belum dapat diunduh. Silakan coba lagi.");
				});
			}}
		/>
	);
}
