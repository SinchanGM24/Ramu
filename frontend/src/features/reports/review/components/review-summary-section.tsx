import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ReviewValues } from "./review-values";
import { ReviewSemesterInformation } from "./review-semester-information";
import type { ReviewSummary } from "../types";

export function ReviewSummarySection({ reportId }: { reportId: string }) {
	const summary = useQuery({
		queryKey: ["reports", reportId, "review-summary"],
		queryFn: () => api<ReviewSummary>(`/reports/${reportId}/review-summary`),
	});
	if (summary.isLoading)
		return <p className="mt-5 text-sm text-slate-600">Memuat ringkasan raport...</p>;
	if (summary.isError || !summary.data)
		return (
			<div className="mt-5" role="alert">
				<p className="text-sm text-red-700">Ringkasan raport tidak dapat dimuat.</p>
				<Button className="mt-2" variant="secondary" onClick={() => void summary.refetch()}>
					Coba lagi
				</Button>
			</div>
		);
	return (
		<div className="mt-7 space-y-7">
			<ReviewValues areas={summary.data.areas} />
			<ReviewSemesterInformation
				attendance={summary.data.attendance}
				extracurricular={summary.data.extracurricular}
				growth={summary.data.growth}
			/>
		</div>
	);
}
