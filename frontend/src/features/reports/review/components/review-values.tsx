import type { ReviewSummary } from "../types";

const scales = ["bb", "mb", "bsh", "bsb"] as const;
const scaleLabels = {
	bb: "Belum Berkembang",
	mb: "Mulai Berkembang",
	bsh: "Berkembang Sesuai Harapan",
	bsb: "Berkembang Sangat Baik",
};

export function ReviewValues({ areas }: { areas: ReviewSummary["areas"] }) {
	return (
		<section aria-labelledby="review-values-title">
			<div className="flex items-start gap-3">
				<span aria-hidden="true" className="mt-1 h-9 w-1 shrink-0 rounded-full bg-[#57956f]" />
				<div>
					<h3 id="review-values-title" className="text-base font-bold text-[#183b29]">
						Ringkasan nilai
					</h3>
					<p className="mt-1 text-sm text-[#64756a]">
						Jumlah indikator pada setiap skala penilaian.
					</p>
				</div>
			</div>
			{areas.length === 0 ? (
				<p className="mt-4 rounded-xl bg-[#f5f8f3] p-4 text-sm text-[#64756a]">
					Nilai belum tersedia.
				</p>
			) : (
				<>
					<div className="mt-4 hidden overflow-hidden rounded-2xl border border-[#e3ebe3] md:block">
						<table className="w-full table-fixed text-sm">
							<colgroup>
								<col className="w-1/2" />
								{scales.map((scale) => (
									<col key={scale} className="w-[12.5%]" />
								))}
							</colgroup>
							<thead className="bg-[#edf5ee] text-[#42644d]">
								<tr>
									<th scope="col" className="px-4 py-3 text-left font-semibold">
										Area perkembangan
									</th>
									{scales.map((scale) => (
										<th
											key={scale}
											scope="col"
											title={scaleLabels[scale]}
											className="px-1 py-3 text-center font-semibold"
										>
											{scale.toUpperCase()}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{areas.map((area) => (
									<tr
										key={area.name}
										className="border-t border-[#edf1ec] transition-colors hover:bg-[#f8faf7]"
									>
										<th scope="row" className="px-4 py-3 text-left font-medium text-[#243d2c]">
											{area.name}
											{area.unfilled > 0 && (
												<span className="mt-1 block text-xs font-normal text-[#8b6242]">
													{area.unfilled} belum dinilai
												</span>
											)}
										</th>
										{scales.map((scale) => (
											<td key={scale} className="px-1 py-3 text-center tabular-nums">
												<span
													className={
														area[scale]
															? "inline-flex min-w-9 items-center justify-center rounded-lg bg-[#eff5ef] px-2 py-1 font-semibold text-[#315d3e]"
															: "text-[#9aa99d]"
													}
												>
													{area[scale]}
												</span>
											</td>
										))}
									</tr>
								))}
							</tbody>
						</table>
					</div>
					<div className="mt-4 space-y-2 md:hidden">
						{areas.map((area) => (
							<article
								key={area.name}
								className="rounded-2xl border border-[#e3ebe3] bg-[#fbfdf9] p-4"
							>
								<h4 className="text-sm font-semibold text-[#243d2c]">{area.name}</h4>
								<dl className="mt-3 grid grid-cols-4 gap-2">
									{scales.map((scale) => (
										<div key={scale} className="rounded-lg bg-[#eff5ef] px-2 py-2 text-center">
											<dt title={scaleLabels[scale]} className="text-xs font-medium text-[#617a68]">
												{scale.toUpperCase()}
											</dt>
											<dd className="mt-1 text-base font-semibold tabular-nums text-[#315d3e]">
												{area[scale]}
											</dd>
										</div>
									))}
								</dl>
								{area.unfilled > 0 && (
									<p className="mt-2 text-xs text-[#8b6242]">{area.unfilled} belum dinilai</p>
								)}
							</article>
						))}
					</div>
				</>
			)}
		</section>
	);
}
