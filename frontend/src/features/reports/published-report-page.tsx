"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FileWarning } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api, API_URL } from "@/lib/api";
import { authSessionQueryOptions } from "@/features/auth/session";
import { StartReportCorrectionAction } from "./components/start-report-correction-action";
import {
	REPORT_DOCUMENT_CSS,
	renderReportDocument,
	type ReportDocumentData,
} from "../../../../backend/src/reports/report-document";
import { ReportResponsePanel } from "./components/report-response-panel";
import { useSchoolTimeZone } from "@/features/settings/school-time-zone";

type Snapshot = ReportDocumentData & {
	school?: NonNullable<ReportDocumentData["school"]> & { logo_storage_key?: string | null };
	student?: NonNullable<ReportDocumentData["student"]> & { photo_storage_key?: string | null };
};
type PublishedVersion = {
	current_status: string;
	student_lifecycle_status: "ACTIVE" | "GRADUATED";
	id: string;
	version_number: number;
	published_at: string;
	snapshot: Snapshot;
};

export function PublishedReportPage({
	id,
	returnTarget = { href: "/app/academic/students", label: "Kembali ke data murid" },
}: {
	id: string;
	returnTarget?: { href: string; label: string };
}) {
	const timeZone = useSchoolTimeZone();
	const session = useQuery(authSessionQueryOptions);
	const query = useQuery({
		queryKey: ["published-report", id],
		queryFn: () => api<PublishedVersion | null>(`/reports/${id}/published-version`),
	});
	if (query.isLoading) return <LoadingState label="Memuat raport terbit..." />;
	if (query.isError)
		return (
			<Card className="max-w-xl">
				<p role="alert">Raport terbit belum dapat dimuat.</p>
				<Button variant="secondary" className="mt-3" onClick={() => void query.refetch()}>
					Coba lagi
				</Button>
			</Card>
		);
	if (!query.data)
		return (
			<EmptyState
				className="max-w-xl"
				icon={FileWarning}
				title="Raport terbit tidak ditemukan"
				description="Raport ini belum pernah diterbitkan atau Anda tidak memiliki akses."
			/>
		);
	const { snapshot, version_number: versionNumber, published_at: publishedAt } = query.data;
	const publishedDate = new Intl.DateTimeFormat("id-ID", {
		dateStyle: "long",
		timeZone,
	}).format(new Date(publishedAt));
	const logoUrl = snapshot.school?.logo_storage_key
		? `${API_URL}/api/reports/${id}/published-logo`
		: null;
	return (
		<>
			<div className="print:hidden">
				<PageHeader
					eyebrow="Raport terbit"
					title="Laporan Perkembangan Anak Didik"
					description={`Versi ${versionNumber} diterbitkan pada ${publishedDate}. Tampilan ini memakai snapshot yang tidak dapat diubah.`}
					action={
						<div className="flex flex-wrap gap-2">
							<Link
								href={returnTarget.href}
								className="rounded-xl border px-4 py-2 text-sm font-semibold"
							>
								{returnTarget.label}
							</Link>
							{session.data?.role === "SCHOOL_ADMIN" || session.data?.role === "TEACHER" ? (
								<Link
									href={`/app/reports/${id}/deliveries`}
									className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-700"
								>
									Kirim ke wali
								</Link>
							) : null}
							{query.data.current_status === "PUBLISHED" &&
							query.data.student_lifecycle_status === "ACTIVE" ? (
								<StartReportCorrectionAction reportId={id} />
							) : null}
							<button
								onClick={() => window.print()}
								className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
							>
								Cetak
							</button>
						</div>
					}
				/>
			</div>
			<style>{REPORT_DOCUMENT_CSS}</style>
			<div
				dangerouslySetInnerHTML={{
					__html: renderReportDocument(
						snapshot,
						logoUrl ?? undefined,
						snapshot.student?.photo_storage_key
							? `${API_URL}/api/reports/${id}/published-photo`
							: undefined,
					),
				}}
			/>
			<ReportResponsePanel reportId={id} />
		</>
	);
}
