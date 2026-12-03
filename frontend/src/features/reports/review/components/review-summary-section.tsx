import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { ReviewSummary } from "../types";

const scales = ["bb", "mb", "bsh", "bsb"] as const;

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
	const { areas, attendance, extracurricular, growth } = summary.data;
	return (
		<div className="mt-6 space-y-6">
			<section aria-labelledby="review-values-title">
				<h3 id="review-values-title" className="font-bold text-brand-950">
					Ringkasan nilai
				</h3>
				<p className="mt-1 text-sm text-slate-600">Jumlah indikator pada setiap skala penilaian.</p>
				{areas.length === 0 ? (
					<p className="mt-3 text-sm text-slate-600">Nilai belum tersedia.</p>
				) : (
					<>
						<table className="mt-3 hidden w-full table-fixed text-sm md:table">
							<colgroup>
								<col className="w-1/2" />
								{scales.map((scale) => (
									<col key={scale} className="w-[12.5%]" />
								))}
							</colgroup>
							<thead>
								<tr className="border-b border-slate-200 text-left text-slate-600">
									<th scope="col" className="py-2 pr-2 font-medium">
										Area perkembangan
									</th>
									{scales.map((scale) => (
										<th key={scale} scope="col" className="px-1 py-2 text-center font-medium">
											{scale.toUpperCase()}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{areas.map((area) => (
									<tr key={area.name} className="border-b border-slate-100">
										<th scope="row" className="py-2 pr-2 text-left font-medium">
											{area.name}
											{area.unfilled > 0 && (
												<span className="block text-xs font-normal text-slate-600">
													{area.unfilled} belum dinilai
												</span>
											)}
										</th>
										{scales.map((scale) => (
											<td key={scale} className="px-1 py-2 text-center tabular-nums">
												{area[scale]}
											</td>
										))}
									</tr>
								))}
							</tbody>
						</table>
						<div className="mt-3 space-y-2 md:hidden">
							{areas.map((area) => (
								<div key={area.name} className="rounded-xl bg-slate-50 p-3">
									<p className="text-sm font-semibold">{area.name}</p>
									<dl className="mt-2 grid grid-cols-4 gap-2">
										{scales.map((scale) => (
											<div key={scale}>
												<dt className="text-xs text-slate-600">{scale.toUpperCase()}</dt>
												<dd className="text-sm font-semibold tabular-nums">{area[scale]}</dd>
											</div>
										))}
									</dl>
									{area.unfilled > 0 && (
										<p className="mt-2 text-xs text-slate-600">{area.unfilled} belum dinilai</p>
									)}
								</div>
							))}
						</div>
					</>
				)}
			</section>
			<section aria-labelledby="review-semester-title" className="border-t border-slate-200 pt-5">
				<h3 id="review-semester-title" className="font-bold text-brand-950">
					Informasi semester
				</h3>
				<dl className="mt-3 space-y-3 text-sm">
					<div>
						<dt className="font-semibold">Kehadiran</dt>
						<dd className="mt-1 text-slate-600">
							{attendance
								? `Sakit ${attendance.sick_days} hari · Izin ${attendance.permission_days} hari · Tanpa keterangan ${attendance.unexcused_days} hari`
								: "Belum diisi"}
						</dd>
					</div>
					<div>
						<dt className="font-semibold">Ekstrakurikuler</dt>
						<dd className="mt-1 text-slate-600">
							{extracurricular.length
								? extracurricular.map((item) => (
										<p key={item.activity_name}>
											{item.activity_name} — {item.grade}
										</p>
									))
								: "Belum diisi"}
						</dd>
					</div>
					<div>
						<dt className="font-semibold">Pertumbuhan</dt>
						<dd className="mt-1 text-slate-600">
							Berat {measurement(growth?.weight_kg, "kg")} · Tinggi{" "}
							{measurement(growth?.height_cm, "cm")} · Lingkar kepala{" "}
							{measurement(growth?.head_circumference_cm, "cm")}
						</dd>
					</div>
				</dl>
			</section>
		</div>
	);
}

function measurement(value: number | string | null | undefined, unit: string) {
	return value == null ? "belum diisi" : `${value} ${unit}`;
}
