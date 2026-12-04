import { useAcademicTerminology } from "@/features/academic/terminology";
import { Card } from "@/components/ui/card";
import type { Analytics } from "../types";

export function ClassProgressList({ classes }: { classes: Analytics["classes"] }) {
	const { term } = useAcademicTerminology();
	return (
		<Card>
			<h2 className="font-bold">{term("Progres raport per kelas")}</h2>
			<p className="mt-1 text-sm text-[#637065]">
				Jumlah murid aktif dan raport pada setiap tahap.
			</p>
			<div className="mt-4 hidden md:block">
				<table className="w-full table-fixed text-left text-sm">
					<colgroup>
						<col className="w-[22%]" />
						<col className="w-[13%]" />
						<col className="w-[13%]" />
						<col className="w-[13%]" />
						<col className="w-[13%]" />
						<col className="w-[13%]" />
						<col className="w-[13%]" />
					</colgroup>
					<thead className="border-b border-[#e7e7dc] text-[#637065]">
						<tr>
							<th className="px-3 py-3">{term("Kelas")}</th>
							<th className="px-3 py-3">Murid</th>
							<th className="px-3 py-3">Belum dibuat</th>
							<th className="px-3 py-3">Draf</th>
							<th className="px-3 py-3">Tinjauan</th>
							<th className="px-3 py-3">Disetujui</th>
							<th className="px-3 py-3">Terbit</th>
						</tr>
					</thead>
					<tbody>
						{classes.length ? (
							classes.map((item) => (
								<tr key={item.id} className="border-b border-[#e7e7dc] hover:bg-brand-50/35">
									<td className="px-3 py-4 font-semibold">{item.name}</td>
									<td className="px-3 py-4">{item.students}</td>
									<td className="px-3 py-4">{item.not_created}</td>
									<td className="px-3 py-4">{item.draft}</td>
									<td className="px-3 py-4">{item.review}</td>
									<td className="px-3 py-4">{item.approved}</td>
									<td className="px-3 py-4">{item.published}</td>
								</tr>
							))
						) : (
							<tr>
								<td colSpan={7} className="px-3 py-8 text-center">
									{term(
										"\n\t\t\t\t\t\t\t\t\tBelum ada kelas pada tahun ajaran aktif.\n\t\t\t\t\t\t\t\t",
									)}
								</td>
							</tr>
						)}
					</tbody>
				</table>
			</div>
			<div className="mt-4 space-y-3 md:hidden">
				{classes.length ? (
					classes.map((item) => (
						<article key={item.id} className="rounded-xl border border-[#e7e7dc] p-4 text-sm">
							<h3 className="font-semibold">{item.name}</h3>
							<p className="mt-2">
								{item.students} murid · {item.not_created} belum dibuat · {item.draft} draf ·{" "}
								{item.review} tinjauan
							</p>
							<p className="mt-1">
								{item.approved} disetujui · {item.published} terbit
							</p>
						</article>
					))
				) : (
					<p className="py-6 text-sm text-[#637065]">
						{term("Belum ada kelas pada tahun ajaran aktif.")}
					</p>
				)}
			</div>
		</Card>
	);
}
