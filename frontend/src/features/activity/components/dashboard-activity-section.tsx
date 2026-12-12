"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { api } from "@/lib/api";
import type { ActivityResult, ReportProgress } from "../types";
import { ActivityFilters } from "./activity-filters";
import { ActivityList } from "./activity-list";
import { ClassProgressList } from "./class-progress-list";

export function DashboardActivitySection() {
	const [page, setPage] = useState(1);
	const [month, setMonth] = useState("");
	const [year, setYear] = useState("");
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebouncedValue(search.trim());
	const progress = useQuery({
		queryKey: ["dashboard", "analytics"],
		queryFn: () => api<ReportProgress>("/dashboard/analytics"),
	});
	const activity = useQuery({
		queryKey: ["dashboard", "activity", page, month, year, debouncedSearch],
		queryFn: ({ signal }) => {
			const params = new URLSearchParams({ page: String(page) });
			if (month) params.set("month", month);
			if (year) params.set("year", year);
			if (debouncedSearch) params.set("search", debouncedSearch);
			return api<ActivityResult>(`/dashboard/activity?${params}`, { signal });
		},
	});
	return (
		<section
			id="riwayat-aktivitas"
			aria-labelledby="dashboard-activity-title"
			className="mt-8 scroll-mt-24"
		>
			<div className="mb-5">
				<h2
					id="dashboard-activity-title"
					className="text-xl font-bold tracking-tight text-brand-950"
				>
					Riwayat aktivitas
				</h2>
				<p className="mt-1 text-sm leading-6 text-[#526358]">
					Pantau progres raport dan aktivitas sekolah.
				</p>
			</div>
			<div id="progres-raport" className="scroll-mt-24">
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
						<p className="mb-3 text-sm text-[#637065]">
							{progress.data.semester.name} · Tahun ajaran {progress.data.semester.year}
						</p>
						<ClassProgressList classes={progress.data.classes} />
					</>
				)}
			</div>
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
				data={activity.data}
				loading={activity.isLoading}
				error={activity.isError}
				filtered={Boolean(month || year || debouncedSearch)}
				page={page}
				onPageChange={setPage}
				onRetry={() => void activity.refetch()}
			/>
		</section>
	);
}
