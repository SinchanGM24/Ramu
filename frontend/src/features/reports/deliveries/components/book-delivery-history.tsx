"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { PeriodFilters } from "@/components/shared/period-filters";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { useSchoolTimeZone } from "@/features/settings/school-time-zone";
import type { DeliveryList } from "../types";

export function BookDeliveryHistory({ reportId }: { reportId: string }) {
	const timeZone = useSchoolTimeZone();
	const [page, setPage] = useState(1);
	const [month, setMonth] = useState("");
	const [year, setYear] = useState("");
	const history = useQuery({
		queryKey: ["reports", reportId, "deliveries", page, month, year],
		queryFn: ({ signal }) =>
			api<DeliveryList>(
				`/reports/${reportId}/deliveries?page=${page}${month ? `&month=${month}` : ""}${year ? `&year=${year}` : ""}`,
				{ signal },
			),
	});
	const entries = history.data?.items ?? [];
	const message = history.isLoading
		? "Memuat riwayat…"
		: history.isError
			? "Riwayat belum dapat dimuat."
			: "Belum ada riwayat pengiriman untuk periode ini.";
	const date = (value: string) =>
		new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone }).format(new Date(value));
	return (
		<Card>
			<h2 className="font-bold">Riwayat pengiriman</h2>
			<p className="mt-1 text-sm text-[#637065]">
				Catatan pembagian raport kepada wali. Zona waktu: {timeZone}.
			</p>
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
			<div className="hidden md:block">
				<table className="w-full table-fixed text-left text-sm">
					<colgroup>
						<col className="w-[22%]" />
						<col className="w-[23%]" />
						<col className="w-[25%]" />
						<col className="w-[30%]" />
					</colgroup>
					<thead className="border-b border-[#e7e9df] text-[#637065]">
						<tr>
							<th className="px-3 py-3">Tanggal</th>
							<th className="px-3 py-3">Wali</th>
							<th className="px-3 py-3">Kontak</th>
							<th className="px-3 py-3">Keterangan</th>
						</tr>
					</thead>
					<tbody>
						{history.isLoading || history.isError || !entries.length ? (
							<tr>
								<td colSpan={4} className="px-3 py-8 text-center">
									{message}
									{history.isError ? (
										<button
											type="button"
											onClick={() => void history.refetch()}
											className="ml-2 font-semibold underline"
										>
											Coba lagi
										</button>
									) : null}
								</td>
							</tr>
						) : (
							entries.map((item) => (
								<tr key={item.id} className="border-b border-[#edf0e8] hover:bg-[#f5f7f1]">
									<td className="px-3 py-3">{date(item.created_at)}</td>
									<td className="px-3 py-3">{item.guardian_name}</td>
									<td className="px-3 py-3">{item.recipient_phone}</td>
									<td className="px-3 py-3">
										{item.whatsapp_opened_at ? "Sudah dibagikan" : "Belum dibagikan"}
									</td>
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>
			<div className="space-y-2 md:hidden">
				{history.isLoading || history.isError || !entries.length ? (
					<p className="py-6 text-center text-sm">
						{message}
						{history.isError ? (
							<button
								type="button"
								onClick={() => void history.refetch()}
								className="ml-2 font-semibold underline"
							>
								Coba lagi
							</button>
						) : null}
					</p>
				) : (
					entries.map((item) => (
						<article key={item.id} className="rounded-xl border border-[#e7e9df] p-4 text-sm">
							<p className="font-semibold">{item.guardian_name}</p>
							<p className="mt-1 text-[#637065]">
								{date(item.created_at)} · {item.recipient_phone}
							</p>
							<p className="mt-2">
								{item.whatsapp_opened_at ? "Sudah dibagikan" : "Belum dibagikan"}
							</p>
						</article>
					))
				)}
			</div>
			<PaginationControls
				page={page}
				pageSize={10}
				total={history.data?.total ?? 0}
				onPageChange={setPage}
			/>
		</Card>
	);
}
