"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { api } from "@/lib/api";
import { authSessionQueryOptions } from "@/features/auth/session";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ClassProgressList } from "./components/class-progress-list";
import { ActivityList } from "./components/activity-list";
import { PeriodFilters } from "@/components/shared/period-filters";
import type { ActivityResult, ReportProgress } from "./types";
export function ActivityPage() {
	const [page, setPage] = useState(1);
	const [month, setMonth] = useState("");
	const [year, setYear] = useState("");
	const session = useQuery(authSessionQueryOptions);
	const isAdmin = session.data?.role === "SCHOOL_ADMIN";
	const canViewProgress = isAdmin || session.data?.role === "PRINCIPAL";
	const progress = useQuery({
		queryKey: ["dashboard", "analytics"],
		queryFn: () => api<ReportProgress>("/dashboard/analytics"),
		enabled: canViewProgress,
	});
	const query = useQuery({
		queryKey: ["dashboard", "activity", page, month, year],
		queryFn: ({ signal }) =>
			api<ActivityResult>(
				`/dashboard/activity?page=${page}${month ? `&month=${month}` : ""}${year ? `&year=${year}` : ""}`,
				{ signal },
			),
		enabled: isAdmin,
	});
	return (
		<>
			<PageHeader
				eyebrow="Administrasi sekolah"
				title="Riwayat aktivitas"
				description={
					isAdmin
						? "Pantau progres raport dan perubahan penting di sekolah."
						: "Pantau progres raport pada semester aktif."
				}
			/>
			{canViewProgress ? (
				<div className="mb-5">
					{progress.isLoading ? (
						<Card>Memuat progres raport…</Card>
					) : progress.isError ? (
						<Card>
							<p role="alert">Progres raport belum dapat dimuat.</p>
							<Button variant="secondary" className="mt-3" onClick={() => void progress.refetch()}>
								Coba lagi
							</Button>
						</Card>
					) : !progress.data?.semester ? (
						<Card>Semester aktif belum dipilih.</Card>
					) : (
						<>
							<p className="mb-4 text-sm text-[#637065]">
								{progress.data.semester.name} · Tahun ajaran {progress.data.semester.year}
							</p>
							<ClassProgressList classes={progress.data.classes} />
						</>
					)}
				</div>
			) : null}
			{isAdmin ? (
				<>
					<PeriodFilters
						month={month}
						year={year}
						onMonthChange={(value) => {
							setMonth(value);
							setPage(1);
						}}
						onYearChange={(value) => {
							setYear(value);
							setPage(1);
						}}
					/>
					<ActivityList
						data={query.data}
						loading={query.isLoading}
						error={query.isError}
						page={page}
						onPageChange={setPage}
						onRetry={() => void query.refetch()}
					/>
				</>
			) : null}
		</>
	);
}
