"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Completeness = {
	complete: boolean;
	missingAssessments: string[];
	missingNarratives: string[];
	missingSemesterData: boolean;
};

type ReportCompletenessPanelProps = {
	assessmentsPending?: boolean;
	compact?: boolean;
	feedback?: { message: string; tone: "error" | "success" };
	onSubmitFailed?: (message: string) => void;
	onSubmitted?: () => void;
	reportStatus: string;
	reportId: string;
	beforeSubmit: () => Promise<void>;
	submitting: boolean;
	onSubmittingChange: (pending: boolean) => void;
};

export function ReportCompletenessPanel({
	assessmentsPending = false,
	compact = false,
	feedback,
	onSubmitFailed,
	onSubmitted,
	reportStatus,
	reportId,
	beforeSubmit,
	submitting,
	onSubmittingChange,
}: ReportCompletenessPanelProps) {
	const queryClient = useQueryClient();
	const completeness = useQuery({
		queryKey: ["report-completeness", reportId],
		queryFn: () => api<Completeness>(`/reports/${reportId}/completeness`),
	});
	const submit = useMutation({
		onMutate: () => onSubmittingChange(true),
		mutationFn: async () => {
			await beforeSubmit();
			await queryClient.cancelQueries({ queryKey: ["report-completeness", reportId], exact: true });
			const latest = await queryClient.fetchQuery({
				queryKey: ["report-completeness", reportId],
				queryFn: () => api<Completeness>(`/reports/${reportId}/completeness`),
				staleTime: 0,
			});
			if (!latest.complete)
				throw new Error(
					"Raport belum lengkap. Periksa kembali penilaian, narasi, dan data kehadiran.",
				);
			if (reportStatus === "REVISION_REQUIRED") {
				await api(`/reports/${reportId}/resume-revision`, { method: "POST" });
			}

			return api(`/reports/${reportId}/workspace/submit`, { method: "POST" });
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["report-completeness", reportId] });
			queryClient.invalidateQueries({ queryKey: ["report-workspace", reportId] });
			onSubmitted?.();
		},
		onError: (error) => {
			onSubmitFailed?.(
				error instanceof Error ? error.message : "Raport tidak dapat dikirim. Coba lagi.",
			);
		},
		onSettled: () => onSubmittingChange(false),
	});
	if (completeness.isLoading) {
		return compact ? null : (
			<Card className="mb-4 text-sm text-slate-500">Memeriksa kelengkapan raport…</Card>
		);
	}
	if (completeness.isError || !completeness.data) return null;
	const data = completeness.data;
	const missing = [
		...data.missingAssessments.map((item) => `Penilaian: ${item}`),
		...data.missingNarratives.map((item) => `Narasi: ${item}`),
		...(data.missingSemesterData ? ["Data kehadiran (disimpan saat pengiriman)"] : []),
	];
	const submitted = reportStatus === "SUBMITTED";
	const canSubmit = ["DRAFT", "REVISION_REQUIRED"].includes(reportStatus);

	function goToFirstMissingField() {
		const selector = data.missingAssessments.length
			? "[data-report-missing-assessment='true']"
			: data.missingNarratives.length
				? "[data-report-missing-narrative='true']"
				: "[data-report-attendance='true'] input";
		const target = document.querySelector<HTMLElement>(selector);

		if (!target) return;
		target.closest("details")?.setAttribute("open", "");
		target.scrollIntoView({ behavior: "smooth", block: "center" });
		window.setTimeout(() => target.focus({ preventScroll: true }), 300);
	}

	function handleSubmit() {
		if (data.missingAssessments.length || data.missingNarratives.length) {
			goToFirstMissingField();
			return;
		}
		submit.mutate();
	}

	if (compact) {
		if (!canSubmit) return null;
		return (
			<div className="mt-6 flex justify-end border-t border-[#e7e9df] pt-5">
				<Button
					disabled={assessmentsPending || submitting || submit.isPending}
					onClick={handleSubmit}
				>
					{submitting || submit.isPending ? "Mengirim…" : "Kirim untuk ditinjau"}
				</Button>
			</div>
		);
	}

	return (
		<Card
			id="report-submission-status"
			className={`mb-5 ${data.complete && !assessmentsPending ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}
		>
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex gap-3">
					<span
						className={data.complete && !assessmentsPending ? "text-emerald-700" : "text-amber-700"}
					>
						{data.complete && !assessmentsPending ? <CheckCircle2 /> : <CircleAlert />}
					</span>
					<div>
						<h2 className="font-bold text-[#17251b]">
							{submitted
								? "Raport telah dikirim untuk ditinjau"
								: assessmentsPending
									? "Penilaian belum tersimpan"
									: data.complete
										? "Raport siap dikirim untuk ditinjau"
										: data.missingSemesterData &&
											  !data.missingAssessments.length &&
											  !data.missingNarratives.length
											? "Data kehadiran belum tersimpan"
											: "Raport belum lengkap"}
						</h2>
						<p className="mt-1 text-sm leading-6 text-[#526156]">
							{submitted
								? "Raport menunggu tinjauan Kepala Sekolah."
								: assessmentsPending
									? "Lengkapi setiap aspek dan tunggu sampai penilaiannya tersimpan sebelum mengirim."
									: data.complete
										? "Semua indikator, narasi, dan data kehadiran sudah tersedia. Data pertumbuhan bersifat opsional."
										: data.missingSemesterData &&
											  !data.missingAssessments.length &&
											  !data.missingNarratives.length
											? "Data kehadiran akan disimpan saat raport dikirim. Data pertumbuhan bersifat opsional."
											: "Lengkapi data berikut sebelum mengirim raport."}
						</p>
						{!data.complete && (
							<ul className="mt-2 list-disc pl-5 text-xs text-slate-600">
								{missing.slice(0, 5).map((item) => (
									<li key={item}>{item}</li>
								))}
								{missing.length > 5 && <li>dan {missing.length - 5} data lainnya</li>}
							</ul>
						)}
					</div>
				</div>
				{canSubmit ? (
					<Button
						disabled={assessmentsPending || submitting || submit.isPending}
						onClick={handleSubmit}
					>
						{submitting || submit.isPending ? "Mengirim…" : "Kirim untuk ditinjau"}
					</Button>
				) : null}
			</div>
			{feedback ? (
				<p
					role={feedback.tone === "error" ? "alert" : "status"}
					className={`mt-3 text-sm font-medium ${feedback.tone === "error" ? "text-red-700" : "text-emerald-700"}`}
				>
					{feedback.message}
				</p>
			) : null}
		</Card>
	);
}
