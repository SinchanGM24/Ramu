"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { ResponseFilters } from "./components/response-filters";
import { ResponseListView } from "./components/response-list";
import type { Option, ResponseList } from "./types";

export function ResponsesPage() {
	const [filters, setFilters] = useState({
		search: "",
		yearId: "",
		semesterId: "",
		classGroupId: "",
	});
	const [page, setPage] = useState(1);
	const params = new URLSearchParams({ page: String(page) });
	Object.entries(filters).forEach(([key, value]) => {
		if (value) params.set(key, value);
	});
	const responses = useQuery({
		queryKey: ["report-responses", filters, page],
		queryFn: () => api<ResponseList>(`/report-responses?${params}`),
	});
	const options = useQuery({
		queryKey: ["report-response-options"],
		queryFn: () =>
			api<{ years: Option[]; semesters: Option[]; classes: Option[] }>("/report-responses/options"),
	});
	function change(name: keyof typeof filters, value: string) {
		setFilters((old) => ({
			...old,
			[name]: value,
			...(name === "yearId" ? { semesterId: "" } : {}),
		}));
		setPage(1);
	}
	return (
		<>
			<PageHeader
				eyebrow="Raport"
				title="Tanggapan wali"
				description="Baca tanggapan wali untuk raport semester murid."
			/>
			<Card>
				<ResponseFilters
					{...filters}
					years={options.data?.years ?? []}
					semesters={options.data?.semesters ?? []}
					classes={options.data?.classes ?? []}
					onChange={change}
				/>
				{options.isError ? (
					<p role="alert" className="mt-3 text-sm text-red-700">
						Pilihan filter belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.
					</p>
				) : null}
				<ResponseListView
					data={responses.data}
					loading={responses.isLoading}
					error={responses.isError}
					page={page}
					onPageChange={setPage}
					onRetry={() => void responses.refetch()}
				/>
			</Card>
		</>
	);
}
