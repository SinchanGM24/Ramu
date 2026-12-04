import { Card } from "@/components/ui/card";
import { PaginationControls } from "@/components/shared/pagination-controls";
import type { ActivityResult } from "../types";
import { activityDate, activityLabel } from "../utils";
import { useAcademicTerminology } from "@/features/academic/terminology";
import { useSchoolTimeZone } from "@/features/settings/school-time-zone";

export function ActivityList({
	data,
	loading,
	error,
	filtered,
	page,
	onPageChange,
	onRetry,
}: {
	data?: ActivityResult;
	loading: boolean;
	error: boolean;
	filtered: boolean;
	page: number;
	onPageChange: (page: number) => void;
	onRetry: () => void;
}) {
	const { term } = useAcademicTerminology();
	const timeZone = useSchoolTimeZone();
	const message = loading
		? "Memuat aktivitas…"
		: error
			? "Aktivitas belum dapat dimuat."
			: filtered
				? "Tidak ada aktivitas yang sesuai dengan filter."
				: "Belum ada aktivitas yang tercatat.";
	return (
		<Card>
			<h2 className="font-bold">Aktivitas sekolah</h2>
			<p className="mt-1 text-sm text-[#637065]">
				Perubahan administrasi dan penerbitan raport di sekolah Anda. Zona waktu: {timeZone}.
			</p>
			<div className="mt-4 hidden md:block">
				<table className="w-full table-fixed text-left text-sm">
					<colgroup>
						<col className="w-[22%]" />
						<col className="w-[38%]" />
						<col className="w-[20%]" />
						<col className="w-[20%]" />
					</colgroup>
					<thead className="border-b border-[#e7e7dc] text-[#637065]">
						<tr>
							<th className="px-3 py-3">Waktu</th>
							<th className="px-3 py-3">Aktivitas</th>
							<th className="px-3 py-3">Petugas</th>
							<th className="px-3 py-3">Murid</th>
						</tr>
					</thead>
					<tbody>
						{loading || error || !data?.items.length ? (
							<tr>
								<td colSpan={4} className="px-3 py-10 text-center">
									{message}{" "}
									{error ? (
										<button type="button" className="font-semibold underline" onClick={onRetry}>
											Coba lagi
										</button>
									) : null}
								</td>
							</tr>
						) : (
							data.items.map((item) => (
								<tr
									key={`${item.action}-${item.id}`}
									className="border-b border-[#e7e7dc] hover:bg-brand-50/35"
								>
									<td className="px-3 py-4">{activityDate(item.created_at, timeZone)}</td>
									<td className="px-3 py-4">
										{term(activityLabel(item.action))}
										{item.reason ? (
											<p className="mt-1 whitespace-pre-wrap break-words text-xs text-[#637065]">
												Alasan: {item.reason}
											</p>
										) : null}
									</td>
									<td className="px-3 py-4">{item.actor_name || "Tidak tersedia"}</td>
									<td className="px-3 py-4">{item.student_name || "—"}</td>
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>
			<div className="mt-4 space-y-3 md:hidden">
				{loading || error || !data?.items.length ? (
					<p className="py-6 text-center text-sm">
						{message}{" "}
						{error ? (
							<button type="button" className="font-semibold underline" onClick={onRetry}>
								Coba lagi
							</button>
						) : null}
					</p>
				) : (
					data.items.map((item) => (
						<article
							key={`${item.action}-${item.id}`}
							className="rounded-xl border border-[#e7e7dc] p-4 text-sm"
						>
							<h3 className="font-semibold">{term(activityLabel(item.action))}</h3>
							<p className="mt-1 text-[#637065]">{activityDate(item.created_at, timeZone)}</p>
							<p className="mt-1">Petugas: {item.actor_name || "Tidak tersedia"}</p>
							{item.student_name ? <p className="mt-2">Murid: {item.student_name}</p> : null}
							{item.reason ? <p className="mt-1">Alasan: {item.reason}</p> : null}
						</article>
					))
				)}
			</div>
			<PaginationControls
				page={page}
				pageSize={10}
				total={data?.total ?? 0}
				onPageChange={onPageChange}
			/>
		</Card>
	);
}
