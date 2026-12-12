import { useAcademicTerminology } from "@/features/academic/terminology";
import { CalendarDays, Plus, School } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AcademicYear } from "../types";

export function ActiveYearCard({
	canManage,
	activeYear,
	activeSemesterName,
	onCreate,
	onChange,
}: {
	canManage: boolean;
	activeYear?: AcademicYear;
	activeSemesterName?: string;
	onCreate: () => void;
	onChange: () => void;
}) {
	const { term } = useAcademicTerminology();
	if (!activeYear)
		return (
			<Card className="border-dashed border-brand-200 bg-brand-50/40 text-center">
				<School className="mx-auto text-brand-600" />
				<h2 className="mt-3 font-bold text-brand-950">
					{canManage ? "Mulai dengan tahun ajaran pertama" : "Tahun ajaran belum tersedia"}
				</h2>
				<p className="mt-1 text-sm text-[#637065]">
					{term(
						"\n\t\t\t\t\tKelas dan penempatan murid dibuat dalam konteks tahun ajaran.\n\t\t\t\t",
					)}
				</p>
				{canManage ? (
					<Button className="mt-4" onClick={onCreate}>
						<Plus size={16} />
						Buat tahun ajaran pertama
					</Button>
				) : null}
			</Card>
		);
	return (
		<Card className="relative overflow-hidden border-brand-100 bg-brand-50/50">
			<div
				aria-hidden="true"
				className="pointer-events-none absolute -right-10 -top-12 z-0 size-36 rounded-full border-[12px] border-brand-200/45"
			/>
			<div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
				<div className="flex items-center gap-3">
					<span className="relative grid size-11 place-items-center rounded-2xl bg-white text-brand-700 shadow-sm">
						<CalendarDays size={20} />
					</span>
					<div>
						<p className="text-sm text-[#637065]">Tahun ajaran aktif</p>
						<h2 className="font-bold text-brand-950">{activeYear.name}</h2>
						<p className="text-xs text-[#637065]">
							{activeSemesterName ? `${activeSemesterName} sedang aktif` : "Pilih semester aktif"}
						</p>
					</div>
				</div>
				{canManage ? (
					<Button variant="secondary" onClick={onChange}>
						Ganti konteks akademik
					</Button>
				) : null}
			</div>
		</Card>
	);
}
