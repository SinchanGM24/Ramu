import Link from "next/link";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { useAcademicTerminology } from "@/features/academic/terminology";
import { useSchoolTimeZone } from "@/features/settings/school-time-zone";
import { publishedReportHref } from "@/features/reports/utils/report-navigation";
import type { ResponseList } from "../types";

export function ResponseListView({
	data,
	loading,
	error,
	page,
	onPageChange,
	onRetry,
}: {
	data?: ResponseList;
	loading: boolean;
	error: boolean;
	page: number;
	onPageChange: (page: number) => void;
	onRetry: () => void;
}) {
	const { term } = useAcademicTerminology();
	const timeZone = useSchoolTimeZone();
	const state = loading
		? "Memuat tanggapan…"
		: error
			? "Tanggapan tidak dapat dimuat."
			: "Belum ada tanggapan yang sesuai.";
	const date = (value: string) =>
		new Intl.DateTimeFormat("id-ID", {
			dateStyle: "medium",
			timeStyle: "short",
			timeZone,
		}).format(new Date(value));
	return (
		<>
			<div className="mt-4 hidden md:block">
				<table className="w-full table-fixed text-left text-sm">
					<colgroup>
						<col className="w-[18%]" />
						<col className="w-[14%]" />
						<col className="w-[17%]" />
						<col className="w-[29%]" />
						<col className="w-[14%]" />
						<col className="w-[8%]" />
					</colgroup>
					<thead className="border-b text-xs text-slate-500">
						<tr>
							<th className="px-4 py-3">Murid</th>
							<th className="px-4 py-3">{term("Kelas")}</th>
							<th className="px-4 py-3">Tahun ajaran / semester</th>
							<th className="px-4 py-3">Tanggapan</th>
							<th className="px-4 py-3">Diperbarui</th>
							<th className="px-4 py-3">Aksi</th>
						</tr>
					</thead>
					<tbody>
						{loading || error || !data?.items.length ? (
							<tr>
								<td colSpan={6} className="px-4 py-10 text-center">
									{state}{" "}
									{error ? (
										<button className="underline" onClick={onRetry}>
											Coba lagi
										</button>
									) : null}
								</td>
							</tr>
						) : (
							data.items.map((item) => (
								<tr key={item.report_id} className="border-b hover:bg-brand-50/35">
									<td className="px-4 py-4 font-semibold">{item.student_name}</td>
									<td className="px-4 py-4">{item.class_name || "—"}</td>
									<td className="px-4 py-4">
										{item.academic_year}
										<br />
										{item.semester}
									</td>
									<td className="whitespace-pre-wrap break-words px-4 py-4">{item.content}</td>
									<td className="px-4 py-4">{date(item.updated_at)}</td>
									<td className="px-4 py-4">
										<Link
											className="font-semibold text-brand-700"
											href={publishedReportHref(item.report_id, "responses")}
										>
											Lihat raport
										</Link>
									</td>
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>
			<div className="mt-4 space-y-3 md:hidden">
				{loading || error || !data?.items.length ? (
					<p className="py-8 text-center text-sm">
						{state}{" "}
						{error ? (
							<button className="underline" onClick={onRetry}>
								Coba lagi
							</button>
						) : null}
					</p>
				) : (
					data.items.map((item) => (
						<article key={item.report_id} className="rounded-xl border p-4">
							<h2 className="font-semibold">{item.student_name}</h2>
							<p className="mt-1 text-sm text-slate-600">
								{item.class_name || "—"} · {item.academic_year} · {item.semester}
							</p>
							<p className="mt-3 whitespace-pre-wrap break-words text-sm">{item.content}</p>
							<p className="mt-3 text-xs text-slate-500">Diperbarui {date(item.updated_at)}</p>
							<Link
								className="mt-3 inline-block text-sm font-semibold text-brand-700"
								href={publishedReportHref(item.report_id, "responses")}
							>
								Lihat raport
							</Link>
						</article>
					))
				)}
			</div>
			<PaginationControls
				page={page}
				pageSize={20}
				total={data?.total ?? 0}
				onPageChange={onPageChange}
			/>
		</>
	);
}
