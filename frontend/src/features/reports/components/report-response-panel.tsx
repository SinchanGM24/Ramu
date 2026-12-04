"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function ReportResponsePanel({ reportId }: { reportId: string }) {
	const response = useQuery({
		queryKey: ["report-response", reportId],
		queryFn: () =>
			api<{ content: string | null; updated_at: string | null }>(`/report-responses/${reportId}`),
	});
	return (
		<section className="mx-auto mt-5 max-w-5xl rounded-2xl border border-[#e5e7dc] bg-white p-5 print:hidden">
			<h2 className="font-bold">Tanggapan wali</h2>
			{response.isLoading ? (
				<p className="mt-2 text-sm">Memuat tanggapan…</p>
			) : response.isError ? (
				<p role="alert" className="mt-2 text-sm text-red-700">
					Tanggapan tidak dapat dimuat.{" "}
					<button className="underline" onClick={() => void response.refetch()}>
						Coba lagi
					</button>
				</p>
			) : (
				<p className="mt-2 whitespace-pre-wrap text-sm">
					{response.data?.content || "Belum ada tanggapan wali untuk raport semester ini."}
				</p>
			)}
		</section>
	);
}
