"use client";

import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { api, ApiError, API_URL } from "@/lib/api";
import { ParentAccessForm } from "./components/parent-access-form";
import { ParentReportContent } from "./components/parent-report-content";
import type { ParentReport, ParentReportMedia } from "./types";

export function ParentReportViewer({ token }: { token: string }) {
	const [pin, setPin] = useState("");
	const [report, setReport] = useState<ParentReport>();
	const [media, setMedia] = useState<ParentReportMedia>();
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(false);
	const demo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

	async function load() {
		const result = await api<{ report: ParentReport; media: ParentReportMedia }>("/parent/report");
		setMedia(result.media);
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
			photoUrl={!demo && media?.hasPhoto ? `${API_URL}/api/parent/report-photo` : undefined}
			logoUrl={!demo && media?.hasLogo ? `${API_URL}/api/parent/report-logo` : undefined}
		/>
	);
}
