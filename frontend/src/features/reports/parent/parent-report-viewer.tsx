"use client";

import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { api, ApiError, API_URL } from "@/lib/api";
import { notifyActionError } from "@/lib/action-notifications";
import { ParentAccessForm } from "./components/parent-access-form";
import { ParentReportContent } from "./components/parent-report-content";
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

	async function download() {
		if (demo) return window.print();
		try {
			const response = await fetch(`${API_URL}/api/parent/report-pdf`, { credentials: "include" });
			if (!response.ok) throw new Error();
			const url = URL.createObjectURL(await response.blob());
			const link = document.createElement("a");
			link.href = url;
			link.download = "raport-anak.pdf";
			link.click();
			URL.revokeObjectURL(url);
		} catch {
			setError("PDF raport belum dapat diunduh.");
			notifyActionError("PDF raport belum dapat diunduh. Silakan coba lagi.");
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
	return <ParentReportContent report={report} error={error} onDownload={() => void download()} />;
}
