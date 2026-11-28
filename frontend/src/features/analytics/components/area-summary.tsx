import { Card } from "@/components/ui/card";
import type { Analytics } from "../types";

export function AreaSummary({ areas }: { areas: Analytics["areas"] }) {
	const names = [...new Set(areas.map((item) => item.name))];
	return (
		<Card>
			<h2 className="font-bold">Ringkasan area perkembangan</h2>
			<p className="mt-1 text-sm text-[#637065]">
				Jumlah penilaian indikator murid aktif menurut skala, bukan jumlah atau peringkat murid.
			</p>
			{names.length ? (
				<div className="mt-4 space-y-3">
					{names.map((name) => {
						const area = areas.filter((item) => item.name === name);
						const total = area.reduce((sum, item) => sum + item.total, 0);
						return (
							<div key={name} className="rounded-xl border border-[#e7e7dc] p-4">
								<h3 className="font-semibold">{name}</h3>
								<div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
									{["BB", "MB", "BSH", "BSB"].map((code) => {
										const count = area.find((item) => item.code === code)?.total ?? 0;
										return (
											<p key={code}>
												{code}:{" "}
												<strong>
													{count} ({total ? Math.round((count / total) * 100) : 0}%)
												</strong>
											</p>
										);
									})}
								</div>
							</div>
						);
					})}
				</div>
			) : (
				<p className="mt-4 text-sm text-[#637065]">Belum ada penilaian untuk semester aktif.</p>
			)}
		</Card>
	);
}
