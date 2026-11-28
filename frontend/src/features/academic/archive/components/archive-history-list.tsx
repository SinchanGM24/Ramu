import type { ArchiveHistory } from "../types";

export function ArchiveHistoryList({
	entries,
	loading,
	error,
	onRetry,
}: {
	entries: ArchiveHistory[];
	loading: boolean;
	error: boolean;
	onRetry: () => void;
}) {
	const message = loading
		? "Memuat riwayat…"
		: error
			? "Riwayat belum dapat dimuat."
			: "Belum ada riwayat administrasi.";
	return (
		<>
			<div className="mt-4 hidden md:block">
				<table className="w-full table-fixed text-left text-sm">
					<colgroup>
						<col className="w-[28%]" />
						<col className="w-[26%]" />
						<col className="w-[18%]" />
						<col className="w-[28%]" />
					</colgroup>
					<thead className="border-b border-[#e7e7dc] text-[#637065]">
						<tr>
							<th className="px-4 py-3">Murid</th>
							<th className="px-4 py-3">Kegiatan</th>
							<th className="px-4 py-3">Tanggal</th>
							<th className="px-4 py-3">Alasan</th>
						</tr>
					</thead>
					<tbody>
						{loading || error || !entries.length ? (
							<tr>
								<td colSpan={4} className="px-4 py-8 text-center">
									{message}{" "}
									{error ? (
										<button type="button" className="font-semibold underline" onClick={onRetry}>
											Coba lagi
										</button>
									) : null}
								</td>
							</tr>
						) : (
							entries.map((item) => (
								<tr key={item.id} className="border-b border-[#e7e7dc] hover:bg-brand-50/35">
									<td className="px-4 py-4 font-semibold">{item.student_name}</td>
									<td className="px-4 py-4">
										{item.action === "GRADUATED" ? "Dinyatakan lulus" : "Kelulusan dibatalkan"}
									</td>
									<td className="px-4 py-4">{item.effective_on}</td>
									<td className="px-4 py-4">{item.reason || "—"}</td>
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>
			<div className="mt-4 space-y-3 md:hidden">
				{loading || error || !entries.length ? (
					<p className="p-4 text-center text-sm">
						{message}{" "}
						{error ? (
							<button type="button" className="font-semibold underline" onClick={onRetry}>
								Coba lagi
							</button>
						) : null}
					</p>
				) : (
					entries.map((item) => (
						<article
							key={item.id}
							className="rounded-2xl border border-[#e7e7dc] bg-white p-4 text-sm"
						>
							<p className="font-semibold">{item.student_name}</p>
							<p className="mt-1 text-[#637065]">
								{item.action === "GRADUATED" ? "Dinyatakan lulus" : "Kelulusan dibatalkan"} ·{" "}
								{item.effective_on}
							</p>
							{item.reason ? <p className="mt-2">{item.reason}</p> : null}
						</article>
					))
				)}
			</div>
		</>
	);
}
