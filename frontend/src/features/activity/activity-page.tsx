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
import { ActivityFilters } from "./components/activity-filters";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { ActivityResult, ReportProgress } from "./types";
export function ActivityPage() {
	const [page, setPage] = useState(1);
	const [month, setMonth] = useState("");
	const [year, setYear] = useState("");
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebouncedValue(search.trim());
	const session = useQuery(authSessionQueryOptions);
	const isAdmin = session.data?.role === "SCHOOL_ADMIN";
	const canViewProgress = isAdmin || session.data?.role === "PRINCIPAL";
	const progress = useQuery({
		queryKey: ["dashboard", "analytics"],
		queryFn: () => api<ReportProgress>("/dashboard/analytics"),
		enabled: canViewProgress,
	});
	const query = useQuery({
		queryKey: ["dashboard", "activity", page, month, year, debouncedSearch],
		queryFn: ({ signal }) => {
			const params = new URLSearchParams({ page: String(page) });
			if (month) params.set("month", month);
			if (year) params.set("year", year);
			if (debouncedSearch) params.set("search", debouncedSearch);
			return api<ActivityResult>(`/dashboard/activity?${params}`, { signal });
		},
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
					<ActivityFilters
						month={month}
						year={year}
						search={search}
						onMonthChange={(value) => {
							setMonth(value);
							setPage(1);
						}}
						onYearChange={(value) => {
							setYear(value);
							setPage(1);
						}}
						onSearchChange={(value) => {
							setSearch(value);
							setPage(1);
						}}
					/>
					<ActivityList
						data={query.data}
						loading={query.isLoading}
						error={query.isError}
						filtered={Boolean(month || year || debouncedSearch)}
						page={page}
						onPageChange={setPage}
						onRetry={() => void query.refetch()}
					/>
				</>
			) : null}
		</>
	);
}
