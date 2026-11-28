"use client";

import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { ClassProgressList } from "./components/class-progress-list";
import { AreaSummary } from "./components/area-summary";
import type { Analytics } from "./types";

export function AnalyticsPage() {
	const query = useQuery({
		queryKey: ["dashboard", "analytics"],
		queryFn: () => api<Analytics>("/dashboard/analytics"),
	});
	return (
		<>
			<PageHeader
				eyebrow="Ringkasan sekolah"
				title="Analitik"
				description="Pantau progres raport dan ringkasan perkembangan pada semester aktif."
			/>
			{query.isLoading ? (
				<LoadingState label="Memuat analitik…" />
			) : query.isError ? (
				<Card>
					<p role="alert">Analitik belum dapat dimuat.</p>
					<Button variant="secondary" className="mt-3" onClick={() => void query.refetch()}>
						Coba lagi
					</Button>
				</Card>
			) : !query.data?.semester ? (
				<Card>Semester aktif belum dipilih.</Card>
			) : (
				<>
					<p className="mb-4 text-sm text-[#637065]">
						{query.data.semester.name} · Tahun ajaran {query.data.semester.year}
					</p>
					<div className="space-y-5">
						<ClassProgressList classes={query.data.classes} />
						<AreaSummary areas={query.data.areas} />
					</div>
				</>
			)}
		</>
	);
}
