"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { api } from "@/lib/api";
import { ActivityList } from "./components/activity-list";
import { PeriodFilters } from "@/components/shared/period-filters";
import type { ActivityResult } from "./types";
export function ActivityPage() {
	const [page, setPage] = useState(1);
	const [month, setMonth] = useState("");
	const [year, setYear] = useState("");
	const query = useQuery({
		queryKey: ["dashboard", "activity", page, month, year],
		queryFn: ({ signal }) =>
			api<ActivityResult>(
				`/dashboard/activity?page=${page}${month ? `&month=${month}` : ""}${year ? `&year=${year}` : ""}`,
				{ signal },
			),
	});
	return (
		<>
			<PageHeader
				eyebrow="Administrasi sekolah"
				title="Riwayat aktivitas"
				description="Telusuri perubahan penting yang terjadi di sekolah."
			/>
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
	);
}
