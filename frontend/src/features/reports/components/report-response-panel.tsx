"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useSchoolTimeZone } from "@/features/settings/school-time-zone";

export function ReportResponsePanel({ reportId }: { reportId: string }) {
	const timeZone = useSchoolTimeZone();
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
			) : response.data?.content ? (
				<>
					<p className="mt-2 whitespace-pre-wrap break-words text-sm">{response.data.content}</p>
					{response.data.updated_at ? (
						<p className="mt-2 text-xs text-[#637065]">
							Diperbarui{" "}
							{new Intl.DateTimeFormat("id-ID", {
								dateStyle: "medium",
								timeStyle: "short",
								timeZone,
							}).format(new Date(response.data.updated_at))}
						</p>
					) : null}
				</>
			) : (
				<p className="mt-2 text-sm">Belum ada tanggapan wali untuk raport semester ini.</p>
			)}
		</section>
	);
}
