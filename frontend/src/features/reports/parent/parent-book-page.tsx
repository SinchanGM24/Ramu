"use client";

import { FormEvent, useEffect, useState } from "react";
import { api, ApiError, API_URL } from "@/lib/api";
import { notifyActionError } from "@/lib/action-notifications";
import { Button } from "@/components/ui/button";
import { ParentBookAccessForm } from "./components/parent-book-access-form";
import { ParentBookReportList } from "./components/parent-book-report-list";
import { ParentReportContent } from "./components/parent-report-content";
import { ParentResponseForm } from "./components/parent-response-form";
import { downloadReportPdf } from "./utils/download-report-pdf";
import type { ParentBook, ParentReport } from "./types";

export function ParentBookPage() {
	const [book, setBook] = useState<ParentBook>();
	const [report, setReport] = useState<ParentReport>();
	const [selectedId, setSelectedId] = useState("");
	const [error, setError] = useState("");
	const [pending, setPending] = useState(false);
	const [restoring, setRestoring] = useState(true);
	useEffect(() => {
		void api<ParentBook>("/parent/book")
			.then(setBook)
			.catch((reason) => {
				if (!(reason instanceof ApiError && reason.status === 401)) {
					setError("Buku raport belum dapat dimuat. Periksa koneksi lalu coba lagi.");
				}
			})
			.finally(() => setRestoring(false));
	}, []);

	async function handleReportError(message: string) {
		try {
			setBook(await api<ParentBook>("/parent/book"));
			setReport(undefined);
			setSelectedId("");
			setError(message);
		} catch (reason) {
			if (reason instanceof ApiError && reason.status === 401) {
				setBook(undefined);
				setReport(undefined);
				setSelectedId("");
				setError("Sesi buku raport telah berakhir. Masukkan kembali nomor induk dan token.");
			} else {
				setError(message);
			}
		}
	}

	async function signIn(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		setPending(true);
		setError("");
		try {
			await api("/parent/book/verify", {
				method: "POST",
				body: JSON.stringify({
					studentNumber: data.get("studentNumber"),
					token: data.get("token"),
				}),
			});
			setBook(await api<ParentBook>("/parent/book"));
		} catch (reason) {
			if (reason instanceof ApiError && reason.status === 429) setError(reason.message);
			else if (reason instanceof ApiError && (reason.status === 400 || reason.status === 401))
				setError("Nomor induk atau token tidak valid. Periksa kembali dan coba lagi.");
			else setError("Akses buku belum dapat diperiksa. Periksa koneksi lalu coba lagi.");
		} finally {
			setPending(false);
		}
	}

	async function openReport(id: string) {
		setError("");
		try {
			const result = await api<{ report: ParentReport }>(`/parent/book/versions/${id}`);
			setSelectedId(id);
			setReport(result.report);
		} catch {
			await handleReportError("Raport tidak dapat dibuka. Silakan coba lagi.");
			notifyActionError("Raport tidak dapat dibuka. Silakan coba lagi.");
		}
	}

	async function download() {
		try {
			await downloadReportPdf(`/parent/book/versions/${selectedId}/pdf`);
		} catch {
			await handleReportError("PDF raport belum dapat diunduh. Silakan coba lagi.");
			notifyActionError("PDF raport belum dapat diunduh. Silakan coba lagi.");
		}
	}

	async function returnToBook() {
		setReport(undefined);
		setSelectedId("");
		try {
			setBook(await api<ParentBook>("/parent/book"));
			setError("");
		} catch {
			await handleReportError("Buku raport belum dapat dimuat. Silakan coba lagi.");
		}
	}

	function returnToAccessForm() {
		setBook(undefined);
		setReport(undefined);
		setSelectedId("");
		setError("");
	}

	if (report)
		return (
			<>
				<div className="mx-auto max-w-5xl p-4 print:hidden">
					<Button variant="secondary" onClick={() => void returnToBook()}>
						Kembali ke buku raport
					</Button>
				</div>
				<ParentReportContent
					report={report}
					error={error}
					onDownload={() => void download()}
					photoUrl={
						report.student?.photo_storage_key
							? `${API_URL}/api/parent/book/versions/${selectedId}/photo`
							: undefined
					}
					logoUrl={
						report.school?.logo_storage_key
							? `${API_URL}/api/parent/book/versions/${selectedId}/logo`
							: undefined
					}
				/>
				<ParentResponseForm key={selectedId} versionId={selectedId} />
			</>
		);
	return (
		<main className="min-h-screen bg-[#f8f5ed] p-5 sm:p-8">
			<div className="mx-auto max-w-2xl pt-8">
				<p className="text-sm font-semibold text-brand-700">RAMU · Akses wali</p>
				<h1 className="mt-2 text-2xl font-bold text-[#17251b]">Buku raport murid</h1>
				{error ? (
					<p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
						{error}
					</p>
				) : null}
				{restoring ? (
					<p role="status" className="mt-6 text-sm text-[#637065]">
						Memuat buku raport…
					</p>
				) : book ? (
					<ParentBookReportList
						book={book}
						onOpen={(id) => void openReport(id)}
						onBack={returnToAccessForm}
					/>
				) : (
					<ParentBookAccessForm pending={pending} onSubmit={signIn} />
				)}
			</div>
		</main>
	);
}
