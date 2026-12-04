"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { LoadingState } from "@/components/shared/loading-state";
import { PublishedReportPage } from "./published-report-page";
import { getReportReturnTarget } from "./utils/report-navigation";

export function PublishedReportRoute({ id }: { id: string }) {
	return (
		<Suspense fallback={<LoadingState label="Memuat raport terbit..." />}>
			<PublishedReportContent id={id} />
		</Suspense>
	);
}

function PublishedReportContent({ id }: { id: string }) {
	const search = useSearchParams();
	const from = search.get("from");
	const returnTarget = from
		? getReportReturnTarget({
				reportId: id,
				from,
				returnTo: search.get("returnTo"),
				studentId: search.get("studentId"),
			})
		: undefined;
	return <PublishedReportPage id={id} returnTarget={returnTarget} />;
}
